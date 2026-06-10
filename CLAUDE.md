# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Was dieses Repository ist

Eine Sammlung von Claude-Code-Skills. Jedes Top-Level-Verzeichnis ist ein eigenständiger Skill, der von Claude Code über das Skill-System geladen wird. Es gibt keinen Build-, Lint- oder Test-Prozess auf Repo-Ebene — die "Artefakte" sind die Skill-Dateien selbst.

Derzeit enthalten: `nextjs-architecture` — erzwingt eine Feature-Slice-Architektur in Next.js-Projekten (App Router, Root-Level-Layout ohne `src/`) via dependency-cruiser, eslint-plugin-boundaries, knip und strikt konfiguriertem TypeScript, plus eine ratchetende Static-Analysis-Pipeline (`analyze.mjs`: eslint, tsc, type-coverage, knip, depcruise, jscpd, npm/pnpm audit gegen `.analyze-baseline.json`).

## Aufbau eines Skills

```
<skill-name>/
├── SKILL.md          # Pflicht. YAML-Frontmatter (name, description) + Kern-Anweisungen
├── references/       # Vertiefende Doku, wird nur bei Bedarf gelesen (progressive disclosure)
├── assets/           # Dateien, die in Zielprojekte KOPIERT werden (Configs, Templates)
└── scripts/          # Bash-Skripte, die der Skill im Zielprojekt ausführt
```

Konventionen, die beim Bearbeiten oder Anlegen von Skills gelten:

- **SKILL.md schlank halten.** Sie enthält nur die Entscheidungslogik und Arbeitsabläufe; alles Detaillierte (vollständige Specs, Fehlermeldungs-Mappings, Rezepte) gehört in `references/` und wird in SKILL.md verlinkt.
- **Die `description` im Frontmatter ist der Trigger.** Sie muss konkrete Auslöse-Situationen und Stichwörter enthalten (auch deutsche Nutzerformulierungen wie "wo gehört das hin"), denn darüber entscheidet Claude Code, ob der Skill geladen wird.
- **Skripte sind Bash** (`#!/usr/bin/env bash`, `set -euo pipefail`), auch wenn dieses Repo unter Windows entwickelt wird — sie laufen über Git Bash bzw. das Bash-Tool. Inline-Node (`node - << 'NODE'`) wird für JSON-Manipulation (package.json, tsconfig) genutzt.
- **Skripte sind idempotent und nicht-destruktiv:** existierende Dateien werden übersprungen (mit Hinweis), nie überschrieben; Merges (package.json-Scripts, tsconfig-Optionen) ergänzen nur fehlende Schlüssel.
- **Platzhalter in Templates:** `__FEATURE_NAME__` (kebab-case), `__FEATURE_PASCAL__`, `__FEATURE_CAMEL__` — sowohl in Dateiinhalten als auch in Dateinamen; `new-feature.sh` ersetzt beide.
- Dateien sind UTF-8. Unter Windows PowerShell zum Lesen das Read-Tool verwenden, nicht `Get-Content` ohne Encoding (sonst Mojibake bei Umlauten/Box-Drawing-Zeichen).
- Sprache ist gemischt: SKILL.md und references/ überwiegend Englisch, `assets/CLAUDE.md.template` (landet im Zielprojekt) Deutsch. Beim Bearbeiten die jeweilige Sprache der Datei beibehalten.

## Arbeitsweise des nextjs-architecture-Skills (Big Picture)

Der Skill operiert immer auf einem *fremden* Next.js-Projekt, nie auf diesem Repo:

1. `scripts/setup.sh <project-root>` installiert die Toolchain, kopiert `assets/configs/` und `assets/scripts/analyze.mjs` ins Projekt, legt `features/_template/` aus `assets/template-feature/` an, merged `check`/`analyze`-Scripts und den `typeCoverage`-Block in dessen package.json und schreibt/ergänzt dessen CLAUDE.md aus `assets/CLAUDE.md.template`. Es verweigert `src/`-Layouts — der Skill nutzt Root-Level-Verzeichnisse.
2. `scripts/new-feature.sh <project-root> <name>` klont `_template` und ersetzt die Platzhalter.
3. `scripts/check-architecture.sh [project-root]` ist die Standalone-Variante von `pnpm check` (tsc, eslint, depcruise, knip, vitest) für CI oder Hooks.
4. `pnpm analyze` (= `node scripts/analyze.mjs` im Zielprojekt) ist der Ratchet-Gate: Metriken dürfen nicht hinter `.analyze-baseline.json` regressieren, Verbesserungen ziehen die Baseline automatisch nach. Die ESLint-Architekturregeln liegen im importierbaren Fragment `eslint.architecture.mjs`, damit bestehende Flat Configs sie per Spread einbinden können (setup.sh überschreibt nie eine vorhandene `eslint.config.mjs`).

Die Teile müssen konsistent bleiben: Ändert sich eine Regel oder Metrik, muss sie an allen betroffenen Stellen nachgezogen werden — SKILL.md (Entscheidungstabelle), `references/enforcement.md` (Regel → Fehlermeldung → Fix), die Configs in `assets/configs/` (inkl. `eslint.architecture.mjs`, `.jscpd.json`), `assets/scripts/analyze.mjs` (GUIDELINES/DIRECTION) und ggf. `assets/CLAUDE.md.template`. `references/enforcement.md` dokumentiert jede maschinell erzwungene Regel; eine Regel ohne Enforcement-Eintrag oder ein Config-Eintrag ohne Doku ist ein Bug.

## Skripte testen

Skripte lassen sich gegen ein Wegwerf-Projekt prüfen:

```bash
# in einem temporären Verzeichnis
npx create-next-app@latest testapp --ts --app --no-tailwind --no-src-dir
bash <skills-repo>/nextjs-architecture/scripts/setup.sh testapp
bash <skills-repo>/nextjs-architecture/scripts/new-feature.sh testapp invoice
bash <skills-repo>/nextjs-architecture/scripts/check-architecture.sh testapp
(cd testapp && npm run analyze)   # erster Lauf erzeugt .analyze-baseline.json
```
