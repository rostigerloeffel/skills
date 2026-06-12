# Confluence-specific rules

Load when the target is a Confluence page.

- No `---` separator lines. Confluence renders them inconsistently. Use a heading instead.
- No GitHub-flavored tables with nested lists. Confluence breaks the layout. Use Confluence-native tables or structured prose.
- Anchor links and `[[Link]]` syntax do not work. Use full URLs.
- Headings start at H2. H1 is reserved for the page title.
- Page title follows the same rules as headings: descriptive, no question marks, no rhetorical phrasing.
- Code blocks render best with an explicit language. Wide snippets force horizontal scroll, so break long lines.
- Attachments and images get captions. A naked image without context confuses Confluence's search.
