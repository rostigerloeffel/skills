# Markdown-specific rules

Load when the target is a Markdown file in a repository (README, docs/, ADR).

- One H1 per file, at the top, matching the file's purpose.
- Relative paths for in-repo links. Absolute URLs only for external resources.
- Language tag on every code block: ` ```ts `, ` ```bash `, ` ```sql `.
- No HTML tags when Markdown suffices. Drop `<br>`, `<div>`, `<span>` unless rendering forces them.
- Reference-style links only when they cut noise (repeated URLs). Inline links elsewhere.
- Tables only for actual tabular data. Two-column key/value lists are clearer as `- **Key**: value`.
- No trailing whitespace, no tabs, single trailing newline at end of file.
