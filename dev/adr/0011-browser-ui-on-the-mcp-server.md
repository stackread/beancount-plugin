# The browser page and the chat use the same MCP tools of one process

The page "Haushaltsbuch" calls the MCP tools of the plugin over HTTP on `127.0.0.1`, in the MCP process that the Claude
desktop app starts. The page gets only an allowlist of these tools, and its `revert` works only for the approval of a plan.
So each function has one contract, and the page adds no second writer. The page stops when the app stops, and we accept that.

## Considered Options

- A static export: it does not stay current and can never write.
- A JSON endpoint for each view: it is a second contract beside the tools.
- A separate server process: it needs its own start and stop, and it is a second writer of the book.
- An MCP App inside the Claude desktop app: rejected in spec #71. The reason is not recorded.
