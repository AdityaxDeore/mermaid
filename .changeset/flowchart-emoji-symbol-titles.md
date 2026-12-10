---
'@mermaid-js/core': patch
'@mermaid-js/diagram-flowchart': patch
'@mermaid-js/diagram-agentflow': patch
'@mermaid-js/shared': patch
---

fix: emoji and symbols in unquoted subgraph titles and node ids are read as text, as in v12, instead of reporting an unexpected character
