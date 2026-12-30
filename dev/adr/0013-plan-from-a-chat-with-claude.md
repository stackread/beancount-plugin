# The page reaches Claude through a task inbox

The page has no model and no Claude login. It stores a task, and the end user starts it in the chat of the Claude desktop
app. The cost is one step in the app for each message.

## Considered Options

- A key of the Anthropic Console: a second secret and a second bill for the end user.
- MCP sampling: the MCP specification deprecated it, and the docs of Claude list it as not supported. We did not test it.
- The Claude Code CLI: the users of the desktop app do not have it.
