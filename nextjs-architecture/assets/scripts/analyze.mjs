#!/usr/bin/env node
/**
 * @fileoverview Static analysis orchestrator. Runs ESLint, type-coverage, knip,
 * dependency-cruiser, jscpd, and npm/pnpm audit concurrently. Every metric has
 * an aspirational guideline target; failures are only raised when a metric
 * regresses past the tracked baseline (.analyze-baseline.json). Improvements
 * auto-ratchet the baseline tighter so it never loosens over time.
 *
 * Copied into the target project by the nextjs-architecture skill
 * (scripts/setup.sh). Lives at <project>/scripts/analyze.mjs.
 */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");
const reportsDir = resolve(root, "reports");
mkdirSync(reportsDir, { recursive: true });

/**
 * Top-level source directories handed to dependency-cruiser. Auto-detected so
 * the script works for the skill's root-level layout (app/features/shared),
 * for layered layouts (modules/components/lib), and for legacy src/ projects.
 */
const SOURCE_DIRS = existsSync(resolve(root, "src"))
  ? ["src"]
  : ["app", "features", "modules", "shared", "components", "lib"].filter((d) =>
      existsSync(resolve(root, d)),
    );

/** Aspirational target values. Displayed but not enforced directly. */
const GUIDELINES = {
  eslintErrors: 0,
  eslintWarnings: 0,
  securityFindings: 0,
  tscErrors: 0,
  typeCoveragePct: 99,
  knipUnusedFiles: 0,
  knipUnusedExports: 0,
  knipUnusedDeps: 0,
  circularDeps: 0,
  depCruiserErrors: 0,
  duplicationPct: 1,
  auditHigh: 0,
  auditCritical: 0,
};

/**
 * Direction of each metric's quality axis.
 * `lower` → smaller values are better (ratchet downward).
 * `higher` → larger values are better (ratchet upward).
 */
const DIRECTION = {
  eslintErrors: "lower",
  eslintWarnings: "lower",
  securityFindings: "lower",
  tscErrors: "lower",
  typeCoveragePct: "higher",
  knipUnusedFiles: "lower",
  knipUnusedExports: "lower",
  knipUnusedDeps: "lower",
  circularDeps: "lower",
  depCruiserErrors: "lower",
  duplicationPct: "lower",
  auditHigh: "lower",
  auditCritical: "lower",
};

const BASELINE_PATH = resolve(root, ".analyze-baseline.json");
let baseline = {};
try {
  baseline = JSON.parse(readFileSync(BASELINE_PATH, "utf8"));
} catch {
  // No baseline yet — first run starts empty.
}

/**
 * Windows cannot spawn `npx` / `npx.cmd` without a shell; POSIX platforms
 * resolve the binary directly via PATH. `shell: true` covers both.
 */
const IS_WIN = process.platform === "win32";

/**
 * Streaming spawn wrapper that never throws — non-zero exits are valid for
 * tools that report findings via exit code (eslint, knip, depcruise, audit).
 */
function run(cmd, args) {
  return new Promise((resolvePromise) => {
    const child = spawn(cmd, args, { cwd: root, shell: IS_WIN });
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.once("error", () => resolvePromise({ status: 1, stdout, stderr }));
    child.once("close", (status) =>
      resolvePromise({ status: status ?? 1, stdout, stderr }),
    );
  });
}

const SECURITY_RULE_PREFIXES = ["security/", "no-unsanitized/"];
const isSecurityRule = (ruleId) =>
  typeof ruleId === "string" && SECURITY_RULE_PREFIXES.some((p) => ruleId.startsWith(p));

async function runEslint() {
  const out = await run("npx", ["--no-install", "eslint", ".", "-f", "json"]);
  let errors = 0;
  let warnings = 0;
  let securityFindings = 0;
  try {
    const report = JSON.parse(out.stdout || "[]");
    for (const f of report) {
      errors += f.errorCount ?? 0;
      warnings += f.warningCount ?? 0;
      securityFindings += (f.messages ?? []).filter((m) => isSecurityRule(m.ruleId)).length;
    }
  } catch {
    errors = Number.POSITIVE_INFINITY;
    securityFindings = Number.POSITIVE_INFINITY;
  }
  return [
    { key: "eslintErrors", name: "ESLint errors", measured: errors },
    { key: "eslintWarnings", name: "ESLint warnings", measured: warnings },
    { key: "securityFindings", name: "Security findings", measured: securityFindings },
  ];
}

async function runTsc() {
  // Prefer a stricter build config when the project has one: `next build`
  // resolves some module shapes more leniently than `tsc`, so running the
  // strict config locally catches regressions before CI does.
  const project = existsSync(resolve(root, "tsconfig.build.json"))
    ? ["-p", "tsconfig.build.json"]
    : [];
  const out = await run("npx", ["--no-install", "tsc", "--noEmit", ...project]);
  // tsc prints diagnostics like `path/file.ts(12,3): error TS2305: …` to stdout.
  // Stderr carries process-level failures (e.g. config file missing) — count
  // those as a single error so the metric reflects "something broke".
  const errors = out.status === 0
    ? 0
    : (out.stdout.match(/: error TS\d+:/g)?.length ?? 0) || 1;
  return [{ key: "tscErrors", name: "tsc errors", measured: errors }];
}

async function runTypeCoverage() {
  const out = await run("npx", ["--no-install", "type-coverage", "--cache"]);
  const match = out.stdout.match(/([\d.]+)%/);
  const pct = match ? Number.parseFloat(match[1]) : 0;
  return [
    { key: "typeCoveragePct", name: "Type coverage %", measured: Number(pct.toFixed(2)) },
  ];
}

// Categories per metric. Covers both knip JSON shapes: pre-v6 names
// (nsExports/nsTypes) and current names (namespaceMembers).
const KNIP_EXPORT_KEYS = ["exports", "types", "nsExports", "nsTypes", "namespaceMembers", "enumMembers", "classMembers"];
const KNIP_DEP_KEYS = ["dependencies", "devDependencies", "optionalPeerDependencies", "unlisted", "binaries"];
const KNIP_FILE_KEYS = ["files"];

/** Counts category sizes whether knip emits arrays (v6+) or object maps (older). */
const countKnipKeys = (entry, keys) =>
  keys.reduce((n, k) => {
    const v = entry?.[k];
    if (Array.isArray(v)) return n + v.length;
    if (v && typeof v === "object") return n + Object.keys(v).length;
    return n;
  }, 0);

async function runKnip() {
  const out = await run("npx", ["--no-install", "knip", "--reporter", "json", "--no-exit-code"]);
  let files = 0;
  let exportsCount = 0;
  let deps = 0;
  try {
    const j = JSON.parse(out.stdout || "{}");
    // Older shape: top-level `files` array of unused file paths.
    if (Array.isArray(j.files)) files += j.files.length;
    // `issues` is an array of per-file entries (v6+) or an object of
    // group → file → entry maps (older). Normalize to a flat entry list.
    const entries = Array.isArray(j.issues)
      ? j.issues
      : Object.values(j.issues ?? {}).flatMap((group) => Object.values(group ?? {}));
    for (const entry of entries) {
      files += countKnipKeys(entry, KNIP_FILE_KEYS);
      exportsCount += countKnipKeys(entry, KNIP_EXPORT_KEYS);
      deps += countKnipKeys(entry, KNIP_DEP_KEYS);
    }
  } catch {
    if (out.status !== 0) files = Number.POSITIVE_INFINITY;
  }
  return [
    { key: "knipUnusedFiles", name: "Unused files", measured: files },
    { key: "knipUnusedExports", name: "Unused exports", measured: exportsCount },
    { key: "knipUnusedDeps", name: "Unused/unlisted deps", measured: deps },
  ];
}

async function runDepCruiser() {
  const out = await run("npx", [
    "--no-install",
    "depcruise",
    "--config",
    ".dependency-cruiser.cjs",
    "--output-type",
    "json",
    ...SOURCE_DIRS,
  ]);
  let circular = 0;
  let ruleErrors = 0;
  try {
    const j = JSON.parse(out.stdout || "{}");
    for (const v of j.summary?.violations ?? []) {
      if (v.rule?.name === "no-circular") circular += 1;
      if (v.rule?.severity === "error") ruleErrors += 1;
    }
  } catch {
    ruleErrors = Number.POSITIVE_INFINITY;
  }
  return [
    { key: "circularDeps", name: "Circular deps", measured: circular },
    { key: "depCruiserErrors", name: "Dep rule errors", measured: ruleErrors },
  ];
}

async function runJscpd() {
  rmSync(resolve(reportsDir, "jscpd"), { recursive: true, force: true });
  await run("npx", ["--no-install", "jscpd", "."]);
  const jsonPath = resolve(reportsDir, "jscpd", "jscpd-report.json");
  let pct = 0;
  try {
    const j = JSON.parse(readFileSync(jsonPath, "utf8"));
    pct = Number.parseFloat(j.statistics?.total?.percentage ?? 0);
  } catch {
    pct = 0;
  }
  return [
    { key: "duplicationPct", name: "Duplicated lines %", measured: Number(pct.toFixed(2)) },
  ];
}

/**
 * Audit command per lockfile. Both npm and pnpm emit npm-compatible JSON with
 * `metadata.vulnerabilities`. Yarn/bun have incompatible formats — the audit
 * analyzer is skipped there (logged, not silently dropped).
 */
const AUDIT = existsSync(resolve(root, "pnpm-lock.yaml"))
  ? { cmd: "pnpm", args: ["audit", "--prod", "--json"] }
  : existsSync(resolve(root, "package-lock.json"))
    ? { cmd: "npm", args: ["audit", "--omit=dev", "--json"] }
    : null;

async function runAudit() {
  const out = await run(AUDIT.cmd, AUDIT.args);
  let high = 0;
  let critical = 0;
  try {
    const j = JSON.parse(out.stdout || "{}");
    high = j.metadata?.vulnerabilities?.high ?? 0;
    critical = j.metadata?.vulnerabilities?.critical ?? 0;
  } catch {
    high = Number.POSITIVE_INFINITY;
  }
  return [
    { key: "auditHigh", name: "Audit high", measured: high },
    { key: "auditCritical", name: "Audit critical", measured: critical },
  ];
}

const ANALYZERS = [
  { label: "ESLint (boundaries + complexity + security)", fn: runEslint },
  { label: "tsc --noEmit", fn: runTsc },
  { label: "Type coverage", fn: runTypeCoverage },
  { label: "Knip (dead code + unused deps)", fn: runKnip },
  { label: `Dependency-cruiser (${SOURCE_DIRS.join(", ")})`, fn: runDepCruiser },
  { label: "Duplication (jscpd)", fn: runJscpd },
];
if (AUDIT) {
  ANALYZERS.push({ label: `${AUDIT.cmd} audit (security)`, fn: runAudit });
} else {
  process.stdout.write("note: audit skipped — no npm/pnpm lockfile found.\n");
}

process.stdout.write(`\nRunning ${ANALYZERS.length} analyzers in parallel:\n`);
for (const a of ANALYZERS) process.stdout.write(`  → ${a.label}\n`);
process.stdout.write("\n");

const measurements = (
  await Promise.all(
    ANALYZERS.map(async (a) => {
      const start = Date.now();
      const out = await a.fn();
      const elapsed = ((Date.now() - start) / 1000).toFixed(1);
      process.stdout.write(`  ✓ ${a.label} (${elapsed}s)\n`);
      return out;
    }),
  )
).flat();

/** Classifies a measurement against guideline and baseline. */
function classify(key, measured) {
  const guideline = GUIDELINES[key];
  const dir = DIRECTION[key];
  const base = baseline[key];
  const meetsGuideline =
    dir === "lower" ? measured <= guideline : measured >= guideline;
  let status;
  if (meetsGuideline) {
    status = "PASS";
  } else if (base === undefined) {
    status = "WARN";
  } else if (dir === "lower" ? measured <= base : measured >= base) {
    status = "WARN";
  } else {
    status = "FAIL";
  }
  return { guideline, base, status };
}

const results = measurements.map(({ key, name, measured }) => {
  const { guideline, base, status } = classify(key, measured);
  return { key, name, measured, guideline, baseline: base, status, direction: DIRECTION[key] };
});

process.stdout.write("\n");
const nameWidth = Math.max(...results.map((r) => r.name.length), 20);
const valueWidth = Math.max(...results.map((r) => String(r.measured).length), 8);
const guideWidth = Math.max(...results.map((r) => String(r.guideline).length), 8);
const baselineWidth = Math.max(
  ...results.map((r) => (r.baseline === undefined ? 1 : String(r.baseline).length)),
  8,
);

const header =
  "METRIC".padEnd(nameWidth) +
  "  " +
  "VALUE".padEnd(valueWidth) +
  "  " +
  "TARGET".padEnd(guideWidth) +
  "  " +
  "BASELINE".padEnd(baselineWidth) +
  "  STATUS";
process.stdout.write(header + "\n");
process.stdout.write("─".repeat(header.length) + "\n");

/** Returns true when `current` is at least as good as `base` for the given direction. */
function atLeastAsGood(current, base, direction) {
  if (base === undefined) return true;
  return direction === "lower" ? current <= base : current >= base;
}

/** Returns true when `current` is strictly better than `base` for the given direction. */
function strictlyBetter(current, base, direction) {
  if (base === undefined) return false;
  return direction === "lower" ? current < base : current > base;
}

let failed = 0;
let improved = 0;
const nextBaseline = { ...baseline };
for (const r of results) {
  if (r.status === "FAIL") failed += 1;
  const base = baseline[r.key];
  if (atLeastAsGood(r.measured, base, r.direction)) {
    if (strictlyBetter(r.measured, base, r.direction)) improved += 1;
    nextBaseline[r.key] = r.measured;
  }
  const baselineStr = r.baseline === undefined ? "—" : String(r.baseline);
  process.stdout.write(
    r.name.padEnd(nameWidth) +
      "  " +
      String(r.measured).padEnd(valueWidth) +
      "  " +
      String(r.guideline).padEnd(guideWidth) +
      "  " +
      baselineStr.padEnd(baselineWidth) +
      "  " +
      r.status +
      "\n",
  );
}
process.stdout.write("\n");

writeFileSync(BASELINE_PATH, JSON.stringify(nextBaseline, null, 2) + "\n");

if (improved > 0) {
  process.stdout.write(`↑ ${improved} metric(s) improved — baseline tightened.\n`);
}
if (failed > 0) {
  process.stdout.write(`✗ ${failed} metric(s) regressed past the baseline.\n`);
  process.exit(1);
}
process.stdout.write("✓ No regressions.\n");
