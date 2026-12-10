---
'@mermaid-js/diagram-class': patch
---

fix: a literal \n in a class member reads as a line break in the member text, as in v12, leaving KaTeX spans and escaped backslashes untouched
