"""The commit author of a cloud session (ticket #520, spec #512, decision A7).

`tools/set_commit_author.sh` writes the commit author of `AGENTS.md` (spec #515) into the
local git config of the repository, only in a cloud session. A `SessionStart` hook of
`.claude/settings.json` runs it. Each test runs a copy of the script in a temporary git
repository, so no test changes the config of this repository.
"""
from __future__ import annotations

import json
import os
import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
SCRIPT = ROOT / "tools" / "set_commit_author.sh"
SETTINGS = ROOT / ".claude" / "settings.json"
COMMAND = 'bash "$CLAUDE_PROJECT_DIR"/tools/set_commit_author.sh'

RULES = """# Working rules for this repository

## Way of working

- Follow the standards.
- Commit author: `Test Author <test-author@users.noreply.example.org>`
  Commit only as this author.
"""
RULES_WITHOUT_AUTHOR = """# Working rules for this repository

## Way of working

- Follow the standards.
"""

pytestmark = pytest.mark.skipif(
    shutil.which("bash") is None or shutil.which("git") is None,
    reason="the script needs bash and git",
)


def environment(tmp_path: Path, remote: str | None) -> dict[str, str]:
    """An environment without the git config of the machine, as a cloud container has one."""
    global_config = tmp_path / "global.gitconfig"
    global_config.write_text(
        "[user]\n\tname = Container\n\temail = container@example.org\n[commit]\n\tgpgsign = true\n",
        encoding="utf-8",
    )
    env = {k: v for k, v in os.environ.items() if not k.startswith(("GIT_", "CLAUDE_"))}
    env["HOME"] = str(tmp_path)
    env["GIT_CONFIG_GLOBAL"] = str(global_config)
    env["GIT_CONFIG_NOSYSTEM"] = "1"
    if remote is not None:
        env["CLAUDE_CODE_REMOTE"] = remote
    return env


def repository(tmp_path: Path, rules: str | None) -> Path:
    """A temporary git repository with a copy of the script and an AGENTS.md."""
    repo = tmp_path / "repo"
    (repo / "tools").mkdir(parents=True)
    shutil.copy(SCRIPT, repo / "tools" / SCRIPT.name)
    if rules is not None:
        (repo / "AGENTS.md").write_text(rules, encoding="utf-8")
    subprocess.run(["git", "init", "--quiet", str(repo)], check=True, env=environment(tmp_path, None))
    return repo


def run(repo: Path, tmp_path: Path, remote: str | None, cwd: Path | None = None):
    return subprocess.run(
        ["bash", str(repo / "tools" / SCRIPT.name)],
        cwd=cwd or repo, env=environment(tmp_path, remote), capture_output=True, text=True, timeout=30,
    )


def local(repo: Path, tmp_path: Path) -> dict[str, str]:
    """The values of the local git config that the script can set."""
    out = subprocess.run(
        ["git", "-C", str(repo), "config", "--local", "--get-regexp", "^(user|commit)\\."],
        env=environment(tmp_path, None), capture_output=True, text=True,
    ).stdout
    return dict(line.split(" ", 1) for line in out.splitlines())


def one_line(result) -> str:
    assert result.returncode == 0, result.stderr
    lines = result.stdout.splitlines()
    assert len(lines) == 1, result.stdout
    return lines[0]


def test_a_cloud_session_gets_the_commit_author_of_agents_md(tmp_path):
    repo = repository(tmp_path, RULES)
    line = one_line(run(repo, tmp_path, "true"))
    assert "Test Author <test-author@users.noreply.example.org>" in line
    assert local(repo, tmp_path) == {
        "user.name": "Test Author",
        "user.email": "test-author@users.noreply.example.org",
        "commit.gpgsign": "false",
    }


def test_a_commit_after_the_script_has_the_author_and_the_committer_of_agents_md(tmp_path):
    repo = repository(tmp_path, RULES)
    run(repo, tmp_path, "true")
    env = environment(tmp_path, "true")
    subprocess.run(["git", "-C", str(repo), "add", "."], check=True, env=env)
    subprocess.run(["git", "-C", str(repo), "commit", "--quiet", "-m", "Add the files"], check=True, env=env)
    shown = subprocess.run(
        ["git", "-C", str(repo), "log", "-1", "--format=%an <%ae>|%cn <%ce>|%G?"],
        check=True, env=env, capture_output=True, text=True,
    ).stdout.strip()
    author = "Test Author <test-author@users.noreply.example.org>"
    assert shown == f"{author}|{author}|N"


def test_a_second_run_changes_nothing(tmp_path):
    repo = repository(tmp_path, RULES)
    run(repo, tmp_path, "true")
    before = (repo / ".git" / "config").read_bytes()
    one_line(run(repo, tmp_path, "true"))
    assert (repo / ".git" / "config").read_bytes() == before


def test_the_script_uses_its_own_repository_from_another_working_directory(tmp_path):
    repo = repository(tmp_path, RULES)
    one_line(run(repo, tmp_path, "true", cwd=tmp_path))
    assert local(repo, tmp_path)["user.name"] == "Test Author"


@pytest.mark.parametrize("remote", [None, "", "false", "1"])
def test_outside_a_cloud_session_the_config_of_the_repository_does_not_change(tmp_path, remote):
    repo = repository(tmp_path, RULES)
    before = (repo / ".git" / "config").read_bytes()
    line = one_line(run(repo, tmp_path, remote))
    assert "no change" in line and "CLAUDE_CODE_REMOTE" in line
    assert (repo / ".git" / "config").read_bytes() == before


@pytest.mark.parametrize(
    "rules",
    [
        RULES_WITHOUT_AUTHOR,
        None,
        RULES.replace("`Test Author <test-author@users.noreply.example.org>`", "`Test Author`"),
        RULES.replace("<test-author@users.noreply.example.org>", "<no-address>"),
    ],
    ids=["no key", "no file", "no address", "address without @"],
)
def test_without_a_commit_author_in_agents_md_the_script_sets_nothing(tmp_path, rules):
    repo = repository(tmp_path, rules)
    before = (repo / ".git" / "config").read_bytes()
    line = one_line(run(repo, tmp_path, "true"))
    assert "no change" in line and "AGENTS.md" in line
    assert (repo / ".git" / "config").read_bytes() == before
    assert local(repo, tmp_path) == {}


def test_outside_a_git_repository_the_script_ends_with_exit_code_0(tmp_path):
    repo = repository(tmp_path, RULES)
    shutil.rmtree(repo / ".git")
    env = environment(tmp_path, "true")
    env["GIT_CEILING_DIRECTORIES"] = str(tmp_path)
    result = subprocess.run(
        ["bash", str(repo / "tools" / SCRIPT.name)], cwd=repo, env=env, capture_output=True, text=True, timeout=30,
    )
    assert "not a git repository" in one_line(result)


def test_the_script_reads_the_commit_author_of_this_repository(tmp_path):
    """The script finds the commit author in the real AGENTS.md, which has the line only once."""
    rules = (ROOT / "AGENTS.md").read_text(encoding="utf-8")
    assert len([line for line in rules.splitlines() if line.startswith("- Commit author: ")]) == 1
    repo = repository(tmp_path, rules)
    one_line(run(repo, tmp_path, "true"))
    assert local(repo, tmp_path) == {
        "user.name": "b0r1sp",
        "user.email": "b0r1sp@users.noreply.github.com",
        "commit.gpgsign": "false",
    }


def session_start_hooks() -> list[dict]:
    return json.loads(SETTINGS.read_text(encoding="utf-8"))["hooks"]["SessionStart"]


def test_a_session_start_hook_runs_the_script_for_each_source():
    entries = [e for e in session_start_hooks() if any(h.get("command") == COMMAND for h in e["hooks"])]
    assert len(entries) == 1
    assert entries[0]["matcher"] == "startup|resume|compact|clear"
    hook = entries[0]["hooks"][0]
    assert hook["type"] == "command" and 0 < hook["timeout"] <= 30


def test_the_hook_for_the_facts_of_the_session_does_not_change():
    assert session_start_hooks()[0] == {
        "matcher": "resume|compact",
        "hooks": [
            {
                "type": "command",
                "command": 'bash "$CLAUDE_PROJECT_DIR"/.claude/workflow/scripts/session-facts.sh',
                "timeout": 5,
            }
        ],
    }
