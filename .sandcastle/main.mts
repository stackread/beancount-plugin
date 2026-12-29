// The main file: npm --prefix .sandcastle run build-spec -- <spec-n> [--dry-run]
// It connects the real adapters to the build. The logic is in src/build-spec.mts.

import { resolve } from 'node:path';
import { buildSpec } from './src/build-spec.mts';
import { readDeveloper, readRepository } from './src/config.mts';
import { GitCli } from './src/git.mts';
import { GitHubCli } from './src/github.mts';
import { runProgram } from './src/program.mts';
import { createSeatbelt } from './src/sandbox.mts';

const root = resolve(import.meta.dirname, '..');

process.exitCode = await buildSpec(process.argv.slice(2), {
  git: new GitCli(root),
  github: new GitHubCli(readRepository(root)),
  root,
  folder: import.meta.dirname,
  developer: readDeveloper(root),
  run: runProgram,
  createProvider: createSeatbelt,
  print: (line) => console.log(line),
  printError: (line) => console.error(line),
});
