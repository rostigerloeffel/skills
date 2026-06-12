# Code samples

Load when the document will contain code snippets.

- Show only code that reads without extra context. If the reader needs to know the surrounding state, name it in one sentence before the block.
- Realistic identifiers. No `foo`, `bar`, `baz` in production docs. Use names from the actual domain.
- Language tag on every code block: ` ```ts `, ` ```bash `, ` ```sql `, ` ```json `.
- Comments in code only when they explain non-obvious WHY. Never explain what the next line does.
- Prefer a complete, runnable snippet over a fragment with `...`. If the snippet must be a fragment, mark the elision explicitly.
- Snippets longer than 20 lines invite skimming. Consider linking to the source file instead, or showing only the relevant part.
- Show output when it makes the snippet's behavior concrete. A response body or log line often saves a paragraph of prose.
- Match the project's existing code style (imports, quote style, semicolons). Mismatched style signals copy-paste from a different project.
