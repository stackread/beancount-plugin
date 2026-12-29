import { execFileSync } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { TestContext } from 'node:test';

/** Runs git in a folder and returns its output, without the automatic maintenance of git. */
export function git(folder: string, ...args: string[]): string {
  return execFileSync('git', ['-C', folder, '-c', 'maintenance.auto=false', '-c', 'gc.auto=0', ...args], {
    encoding: 'utf8',
    stdio: 'pipe',
  }).trim();
}

/** An empty temporary folder. The end of the test deletes it. */
export function temporaryFolder(test: TestContext): string {
  const folder = realpathSync(mkdtempSync(join(tmpdir(), 'sandcastle-test-')));
  test.after(() => rmSync(folder, { recursive: true, force: true }));
  return folder;
}

/** A repository with one commit on main in a temporary folder. */
export function temporaryRepository(test: TestContext): string {
  const folder = temporaryFolder(test);
  git(folder, 'init', '-q', '-b', 'main');
  git(folder, 'config', 'user.name', 'Test');
  git(folder, 'config', 'user.email', 'test@example.com');
  git(folder, 'config', 'commit.gpgsign', 'false');
  writeFileSync(join(folder, 'README.md'), '# Test\n');
  git(folder, 'add', '.');
  git(folder, 'commit', '-q', '-m', 'First commit');
  return folder;
}
