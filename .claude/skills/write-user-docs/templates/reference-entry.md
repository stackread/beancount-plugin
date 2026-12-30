# Template: entry for an MCP tool or an environment variable

An entry is for a reader who wants a detail. It describes the item. The reason and the teaching are behind its link.
Write it by hand, not from the docstring. The heading is the exact name of the item, so that its anchor is the name.

| Item | Source of truth | Page |
| --- | --- | --- |
| MCP tool | The tools in `plugin/mcp/beancount_mcp/server.py` | `docs/reference/mcp-tools.md` |
| Environment variable `BEANCOUNT_*` | The code that reads the variable | `docs/reference/environment.md` |

Each entry links to a concept in "How it works" or to a feature page.

```markdown
## `<name>`

<What it does, in one or two sentences.>

| Parameter or value | Meaning | Default |
| --- | --- | --- |
| `<name>` | <meaning> | <default or "required"> |

<What it returns or changes. The errors or messages that it can give.>

Concept: [<concept>](../learn.md#<anchor>)
```
