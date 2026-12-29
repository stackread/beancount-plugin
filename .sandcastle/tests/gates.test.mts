import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findProtectedChanges, PROTECTED, PROTECTED_NAMES, selectTests } from '../src/gates.mts';
import { FakeGit } from './fakes/fake-git.mts';

const change = (path: string, deleted = false) => ({ path, deleted });
const BASE = 'a'.repeat(40);

test('gate 2 finds each protected path, also in another case, deleted, or in place of the folder', () => {
  const hits = [
    '.claude/skills/x.md', '.claude', '.Claude/settings.json', '.mcp.json', '.sandcastle/main.mts',
    '.github/workflows/tests.yml', 'AGENTS.md', 'agents.md', 'CLAUDE.md', 'tools/check.sh', 'tools/set_commit_author.sh',
    // An agent reads these files in each folder.
    'docs/AGENTS.md', 'ui/claude.md', 'CLAUDE.local.md', 'ui/src/CLAUDE.local.md', 'ui/.claude/skills/x/SKILL.md', 'ui/.claude',
    'docs/AGENT\u017f.md', 'tools/check.\u017fh', 'docs/CLAUDE\u200b.md',
  ];
  const others = ['.claudex', 'ui/CLAUDE.mdx', 'plugin/.mcp.json', 'tools/check.shx', 'ui/.github/x', 'README.md'];
  assert.deepEqual(findProtectedChanges([...hits, ...others].map((path) => change(path, true)), ''), hits);
  assert.equal(PROTECTED.length + PROTECTED_NAMES.length, 9);
});

test('only an exact name in the section "Protected files" gives the permission', () => {
  const body = 'Text `CLAUDE.md`\n\n## Protected files\n\n- `AGENTS.md`: a reason\n- `.github/`\n\n## Docs\n\n- `tools/check.sh`\n';
  const changes = ['AGENTS.md', 'CLAUDE.md', '.github/a.yml', 'tools/check.sh'].map((path) => change(path));
  assert.deepEqual(findProtectedChanges(changes, body), ['CLAUDE.md', '.github/a.yml', 'tools/check.sh']);
});

async function select(changed: ReturnType<typeof change>[], named: string[], files: string[]) {
  const git = new FakeGit();
  git.normalFiles = files;
  return selectTests(git, { base: BASE, sha: 'b'.repeat(40), changes: changed }, named);
}

test('gate 3 selects nothing for a change of the docs, and quotes each name', async () => {
  assert.deepEqual(await select([change('docs/a.md')], [], []), { commands: [], problems: [] });
  const { commands } = await select([change('tests/test_a.py'), change('tests/test_old.py', true)], ['ui/src/x/b-c.d.test.tsx'], [
    'tests/test_a.py',
    'ui/src/x/b-c.d.test.tsx',
  ]);
  assert.deepEqual(commands, [
    "cd ui && npx --no-install vitest run --maxWorkers=2 'src/x/b-c.d.test.tsx'",
    "uv run --project plugin --group test --group docs pytest -q 'tests/test_a.py'",
  ]);
});

test('gate 3 refuses a name with "..", a shell character or another folder', async () => {
  const names = [
    'tests/../plugin/test_a.py', '/tests/test_a.py', './tests/test_a.py', 'tests/test_a.py; rm x', "tests/test_a'.py",
    'tests/test_$(x).py', 'tests/test_a.py\n', 'tests/test_ä.py', 'tests/conftest.py', '-x', 'plugin/tests/test_a.py',
    'ui/src/../a.test.ts', 'ui/src/a..test.ts', 'ui/src/a b.test.ts', 'ui/scripts/a.test.ts', 'ui/src/a.ts',
  ];
  const { commands, problems } = await select([], names, names);
  assert.equal(problems.length, names.length, problems.join('\n'));
  assert.deepEqual(commands, []);
});

test('gate 3 refuses a missing file, and a changed test file with a wrong name', async () => {
  const { problems } = await select([change('tests/test_a b.py')], ['tests/test_gone.py'], []);
  assert.deepEqual(problems, [
    '"tests/test_a b.py" is not the name of a test file in tests/ or in ui/src/.',
    'tests/test_gone.py is not a normal file in the newest commit.',
  ]);
});
