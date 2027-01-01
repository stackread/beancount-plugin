"""Nothing of the old workflow package is left in the tracked files (spec #515, D1; ticket #567).

The repository plans with the skills of Matt Pocock in .claude/skills/ and builds with Sandcastle.
The names grilling and retro are not forbidden: his skills have these names too.
The workflow develop and its package agent-dev-workflow are gone (ADR 0515). These checks fail when
a file of the package comes back, when a text names a part of it, or when a text names the file of
one of the ten deleted ADRs of the workflow.

Three places keep the old names, because they record the past:

- the ADRs in dev/adr/. They can name the package, but not link to it;
- the changelog docs/changelog.md;
- the runs of old designs in dev/design/runs/.

The section "Sources and licence" of dev/language-standard/docs.md names the package one time, as
the way of its text into this repository.
"""

from __future__ import annotations

import re
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
THIS_FILE = "tests/test_no_workflow_package.py"

SKILLS = "develop|feature-design|release|review|sweep|write-docs"
PACKAGE_FILE = re.compile(rf"^\.claude/(workflow/|skills/({SKILLS})/)")
PACKAGE_NAME = re.compile(
    rf"\.claude/workflow|\.claude/skills/({SKILLS})(?![\w-])|agent-dev-workflow|session-facts\.sh"
    r"|frontier\.mjs|write-docs|feature-design|`/?develop\b|\b(skill|workflow) develop\b"
    r"|`/(release|sweep)\b|\bskill `(release|review|sweep)`")
PACKAGE_LINK = re.compile(rf"\]\([^)\s]*\.claude/(workflow|skills/({SKILLS})(?![\w-]))")
# The ten deleted ADRs of the workflow (spec #515, D9).
REPLACED_ADR = re.compile(
    r"0001-design-workflow|0003-develop-workflow-afk|0004-write-docs"
    r"|0006-spec-branch-and-coordinator|0008-coordinator-limits-idle-waits-old-specs"
    r"|0017-local-ticket-sessions-and-phase-b-in-release-turn"
    r"|0020-release-whole-spec-and-fresh-tickets"
    r"|0336-workflow-review-parallel-specs-and-releases|0378-findings-beside-main-work"
    r"|0408-switch-to-agent-dev-workflow")

HISTORY = ("dev/adr/", "docs/changelog.md", "dev/design/runs/")
LICENCE_NOTE = ("dev/language-standard/docs.md",
                "the package `stackread/agent-dev-workflow` (MIT licence)")


def tracked_files() -> list[str]:
    """The paths of the files that git tracks and that exist, with forward slashes."""
    out = subprocess.run(["git", "ls-files", "-z"], cwd=ROOT, check=True, capture_output=True)
    names = out.stdout.decode("utf-8").split("\0")
    return [name for name in names if name and (ROOT / name).is_file()]


def leftovers(name: str, text: str) -> list[str]:
    """One message for each leftover of the package in the file. An empty list: no leftover."""
    found = [f"{name}: a file of the package. Delete it."] if PACKAGE_FILE.match(name) else []
    if name == LICENCE_NOTE[0]:
        text = text.replace(LICENCE_NOTE[1], "", 1)
    patterns = [REPLACED_ADR, PACKAGE_LINK if name.startswith(HISTORY) else PACKAGE_NAME]
    for number, line in enumerate(text.splitlines(), 1):
        for pattern in patterns:
            if match := pattern.search(line):
                found.append(f"{name}:{number}: \"{match.group(0)}\"")
    return found


def test_no_tracked_file_is_or_names_a_part_of_the_package() -> None:
    names = tracked_files()
    assert "AGENTS.md" in names, "git ls-files does not list AGENTS.md. Run the test in the clone."
    found = [message for name in names if name != THIS_FILE
             for message in leftovers(name, (ROOT / name).read_bytes().decode("utf-8", "replace"))]
    assert not found, (
        "Leftovers of the workflow package. The new homes of its rules are "
        "AGENTS.md and dev/README.md, section \"Development workflow\":\n" + "\n".join(found))


@pytest.mark.parametrize("name", [
    ".claude/skills/develop/SKILL.md",
    ".claude/skills/review/templates/spec-agent.md",
    ".claude/workflow/config.md",
])
def test_a_file_of_the_package_is_found(name: str) -> None:
    assert len(leftovers(name, "")) == 1


@pytest.mark.parametrize("name", ["dev/README.md", "dev/adr/0585-copy-of-the-skills.md"])
def test_the_own_skill_review_spec_is_not_the_old_skill_review(name: str) -> None:
    assert leftovers(".claude/skills/review-spec/SKILL.md", "") == []
    assert leftovers(name, "[`review-spec`](../.claude/skills/review-spec/SKILL.md)") == []
    assert len(leftovers(name, "[`review`](../.claude/skills/review/SKILL.md)")) == 1
    assert len(leftovers(name, "[`review`](../.claude/skills/review)")) == 1


@pytest.mark.parametrize("text", [
    "Start the skill `develop` before you write code.",
    "Type `/develop <request>`.",
    "the labels of the workflow develop",
    "node .claude/workflow/scripts/check.mjs",
    "See [`rules.md`](../.claude/skills/develop/rules.md).",
    "the package stackread/agent-dev-workflow",
    "Type `/sweep` for the report.",
    "Do not follow the steps of the skill `release`.",
    "[ADR 0408](adr/0408-switch-to-agent-dev-workflow.md)",
    "[ADR 0003](adr/0003-develop-workflow-afk.md)",
])
def test_a_text_that_names_the_package_is_found(text: str) -> None:
    assert leftovers("dev/README.md", f"ok\n{text}\n")[0].startswith("dev/README.md:2: ")


@pytest.mark.parametrize(("name", "text"), [
    (".claude/settings.json", "bash tools/set_commit_author.sh"),
    (".claude/skills/my-own-skill/SKILL.md", "# A skill for another task"),
    (".claude/skills/grilling/SKILL.md", "Run the skill `grilling`."),
    ("dev/README.md", "How to develop the product. Follow [Make a release](#make-a-release)."),
    ("dev/design/references.md", "`modelcontextprotocol.io/docs/develop/connect-local-servers`"),
    ("dev/adr/0513-release-with-each-merge.md", "One spec with one ticket for each lever, through `develop`."),
    LICENCE_NOTE,
])
def test_other_text_and_the_history_pass(name: str, text: str) -> None:
    assert leftovers(name, text) == []


@pytest.mark.parametrize("text", [
    "[`spec.md`](../../.claude/skills/develop/spec.md)",
    "[ADR 0006](0006-spec-branch-and-coordinator.md)",
])
def test_a_link_from_an_adr_that_stays_is_found(text: str) -> None:
    assert len(leftovers("dev/adr/0513-release-with-each-merge.md", text)) == 1


def test_a_second_mention_in_the_licence_section_is_found() -> None:
    name, note = LICENCE_NOTE
    assert len(leftovers(name, f"{note}\n{note}\n")) == 1
