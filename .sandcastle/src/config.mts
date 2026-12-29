// The facts of this repository. Their home is .claude/workflow/config.md.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const CONFIG_FILE = '.claude/workflow/config.md';

/** The key "Owner/repo" of the config, for example "owner/name". */
export function readRepository(root: string): string {
  return readKey(root, 'Owner/repo', /^- Owner\/repo: `([\w.-]+\/[\w.-]+)`/m);
}

/** The login of the developer: the name in the key "Commit author" of the config. */
export function readDeveloper(root: string): string {
  return readKey(root, 'Commit author', /^- Commit author: `([\w-]+) </m);
}

function readKey(root: string, key: string, pattern: RegExp): string {
  const value = readFileSync(join(root, CONFIG_FILE), 'utf8').match(pattern)?.[1];
  if (!value) throw new Error(`${CONFIG_FILE} has no line "- ${key}".`);
  return value;
}
