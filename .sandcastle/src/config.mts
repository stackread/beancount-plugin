// The facts of this repository. Their home is .claude/workflow/config.md.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const CONFIG_FILE = '.claude/workflow/config.md';

/** The key "Owner/repo" of the config, for example "owner/name". */
export function readRepository(root: string): string {
  const config = readFileSync(join(root, CONFIG_FILE), 'utf8');
  const repository = config.match(/^- Owner\/repo: `([\w.-]+\/[\w.-]+)`/m)?.[1];
  if (!repository) throw new Error(`${CONFIG_FILE} has no line "- Owner/repo".`);
  return repository;
}
