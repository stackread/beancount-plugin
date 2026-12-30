# The plugin sorts bank files with its own tools

The MCP tools read the folder of the end user and move the files, not Claude. So each run gives the same result, the
rows do not pass through Claude in the sort, and the end user can undo it. The folders have German names (`Umsatzlisten/<Konto>/<Jahr>/`),
and no file gets a new name.

## Considered Options

- Claude moves the files with its own file tools: a different result in each run.
- The document layout of Beancount: English account paths as folder names, and new file names that the importer and the
  end user do not expect.
