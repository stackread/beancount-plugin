"""Each ADR that a tracked file names exists in dev/adr/ (spec #424, Q10).

The check finds the number of an ADR ("ADR 0021"), also in a list or on the next line, and the file
name of an ADR. It also fails for a part of an ADR ("ADR 0011, Q22", "layer L4"), because an ADR has
only a title and a short text.

Not checked, because these texts record the past or belong to another author:

- the released entries of `docs/changelog.md`,
- the records of the design runs in `dev/design/runs/`,
- the copied skills: the names in `skills-lock.json`.

This file is not checked, because it holds the samples. `EXCEPTIONS` has each other exception with
its reason.
"""

from __future__ import annotations

import json
import re
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
ADR_DIR = ROOT / "dev" / "adr"
THIS_FILE = "tests/test_adr_references.py"
CHANGELOG = "docs/changelog.md"
RELEASED = re.compile(r"^## \d+\.\d+\.\d+", re.M)
DESIGN_RUNS = "dev/design/runs/"

# The file, its texts that are not references to an ADR of this repository, and the reason.
EXCEPTIONS = [
    ("docs/agents/domain.md",
     ["0001-event-sourced-orders.md", "0002-postgres-for-write-model.md", "ADR-0007"],
     "examples of the author of the skills"),
    ("dev/design/references.md", ["its own ADR 0004"], "an ADR of the project diagram-design"),
    ("tests/test_design_docs.py", ["0042-a.md", "0042-b.md", "0043-c.md"],
     "samples of the test for duplicate numbers"),
    ("tests/test_no_workflow_package.py",
     ["[ADR 0408](adr/0408-switch-to-agent-dev-workflow.md)",
      "[ADR 0003](adr/0003-develop-workflow-afk.md)",
      "[ADR 0006](0006-spec-branch-and-coordinator.md)"],
     "samples of deleted ADRs that this test must find"),
]


# White space, the sign of a comment and marks of Markdown can stand between "ADR" and its number.
GAP = r"[\s#/*>|`\"\[(_-]*"
NUMBER = r"(?:(?<![\w-])|(?<=(?i:adr)-))\d{4}(?!\d|-\d)"
LINK_TARGET = r"\]\([^)\s]*\)"
# A number, the rest of a file name with its anchor, and the target of a link.
ADR = rf"{NUMBER}(?:-[\w-]+(?:\.md)?(?:#[\w-]+)?)?`?(?:{LINK_TARGET})?"
AND = r"(?:\s*(?:,|/|&|–|\b(?:and|or|to|und|oder|bis)\b))+[\s#/*]*"
PART = r"[A-Z]\d+[a-z]?\b(?!-)"
# "ADR 0011", "ADRs 0011 and 0021", "ADR 0011, ADR 0021"
MENTION = re.compile(rf"\b(?i:adrs?){GAP}{ADR}(?:{AND}(?:(?i:adrs?){GAP})?\[?{ADR})*")
FILE_NAME = re.compile(r"(?<![\w-])(\d{4}-[a-z][\w-]*)\.md\b|(?<=adr/)(\d{4}-[a-z][\w-]*)")
# After a mention: ", Q22", "), Q22", ": V2", ", decision C8". "Q22 of spec #71" is a decision of a spec.
PART_AFTER = re.compile(
    rf"[\s#/*,:;()\]]*(?:(?:decision|interface|rule|point)s?\s+)?"
    rf"({PART})(?!(?:{AND}{PART})*\s+of\s+(?:the\s+)?spec)")
PART_BEFORE = re.compile(rf"({PART})[\s#/*]+(?:of|in|from)\b[\s#/*]+(?:the\s+)?\[?(?i:adrs?){GAP}{NUMBER}")
LAYER = re.compile(r"\b(?i:layers?)[\s#/*]+(L\d)\b")


def dead_references(text: str, files: set[str]) -> list[tuple[int, str]]:
    """The line number and the text of each reference that no ADR in files answers."""
    numbers = {name[:4] for name in files}
    found: set[tuple[int, str]] = set()

    def add(position: int, message: str) -> None:
        found.add((text.count("\n", 0, position) + 1, message))

    for mention in MENTION.finditer(text):
        # A link can hold other numbers: blank its target.
        names = re.sub(LINK_TARGET, lambda m: " " * len(m.group()), mention.group())
        for number in re.finditer(NUMBER, names):
            if number.group() not in numbers:
                add(mention.start() + number.start(), f"ADR {number.group()}")
        if part := PART_AFTER.match(text, mention.end()):
            add(part.start(1), f"part {part.group(1)}")
    for match in FILE_NAME.finditer(text):
        name = f"{match.group(1) or match.group(2)}.md"
        if name not in files:
            add(match.start(), name)
    for pattern in (PART_BEFORE, LAYER):
        for match in pattern.finditer(text):
            add(match.start(1), f"part {match.group(1)}")
    return sorted(found)


def checked_files() -> dict[str, str]:
    """The text of each tracked file that the check reads, without the released changelog."""
    out = subprocess.run(["git", "ls-files", "-z"], cwd=ROOT, check=True, capture_output=True)
    copied = json.loads((ROOT / "skills-lock.json").read_text(encoding="utf-8"))["skills"]
    skipped = (THIS_FILE, DESIGN_RUNS, *(f".claude/skills/{name}/" for name in copied))
    texts = {}
    for name in out.stdout.decode("utf-8").split("\0"):
        if not name or name.startswith(skipped) or not (ROOT / name).is_file():
            continue
        data = (ROOT / name).read_bytes()
        if b"\0" not in data:  # a picture or an archive has a NUL byte
            texts[name] = data.decode("utf-8", "replace")
    if released := RELEASED.search(texts[CHANGELOG]):
        texts[CHANGELOG] = texts[CHANGELOG][:released.start()]
    return texts


def test_each_adr_that_a_file_names_exists() -> None:
    texts = checked_files()
    for name, samples, _reason in EXCEPTIONS:
        for sample in samples:
            assert sample in texts[name], f"{name} has no \"{sample}\" now. Delete the exception."
            texts[name] = texts[name].replace(sample, " " * len(sample))
    files = {path.name for path in ADR_DIR.glob("*.md")}
    found = [f"{name}:{line}: {message}" for name, text in texts.items()
             for line, message in dead_references(text, files)]
    assert not found, (
        "These files name an ADR that is not in dev/adr/, or a part of an ADR. Write the reason in "
        "its place, or name an ADR that exists, only with its number:\n" + "\n".join(found))


# The ADRs of the samples.
SAMPLE_FILES = {"0011-browser-ui.md", "0014-budget.md"}


@pytest.mark.parametrize(("text", "expected"), [
    # A number without a file
    ("ok\nThe reason is in ADR 0021.", [(2, "ADR 0021")]),
    ("see ADR-0021", [(1, "ADR 0021")]),
    ("see adr 0021", [(1, "ADR 0021")]),
    ("the folder dev/adr/0021", [(1, "ADR 0021")]),
    # A file name without a file
    ("see `0021-faster-tests.md`", [(1, "0021-faster-tests.md")]),
    ("[the reason](../adr/0011-old-name.md#context)", [(1, "0011-old-name.md")]),
    ("dev/adr/0011-old-name", [(1, "0011-old-name.md")]),
    ("[ADR 0021](adr/0021-faster-tests.md)", [(1, "0021-faster-tests.md"), (1, "ADR 0021")]),
    # A plural or a list
    ("ADRs 0011 and 0021", [(1, "ADR 0021")]),
    ("ADRs 0021, 0022 and 0011", [(1, "ADR 0021"), (1, "ADR 0022")]),
    ("ADR 0011, ADR 0021", [(1, "ADR 0021")]),
    ("the ADRs [0011](adr/0011-browser-ui.md),\n[0021](https://example.org/a) and [0014](b)",
     [(2, "ADR 0021")]),
    # A line break, also with the sign of a comment
    ("the reason is in ADR\n0021", [(2, "ADR 0021")]),
    ("(spec #1, ADR\n[0021](x))", [(2, "ADR 0021")]),
    ("# the reason is in ADR\n    # 0021", [(2, "ADR 0021")]),
    (" * the reason is in ADR\n * 0021", [(2, "ADR 0021")]),
    ("// the reason is in ADR\n// 0021", [(2, "ADR 0021")]),
    # A part of an ADR
    ("ADR 0011, Q22", [(1, "part Q22")]),
    ("ADR 0014: V2, V10", [(1, "part V2")]),
    ("(ADR 0011), Q3b", [(1, "part Q3b")]),
    ("[ADR 0011](adr/0011-browser-ui.md), Q22", [(1, "part Q22")]),
    ("ADR [0011](0011-browser-ui.md), decision C8", [(1, "part C8")]),
    ("(dev/adr/0011-browser-ui.md, Q22)", [(1, "part Q22")]),
    ("ADR 0011,\n# Q22", [(2, "part Q22")]),
    ("Q11 of ADR 0014", [(1, "part Q11")]),
    ("Q12 and Q19 of\n// [ADR 0014](x)", [(1, "part Q19")]),
    ("the layer L4", [(1, "part L4")]),
    ("ADR 0011,\nlayer L2", [(2, "part L2")]),
    ("layers L4 to L6", [(1, "part L4")]),
])
def test_a_dead_reference_is_found(text: str, expected: list[tuple[int, str]]) -> None:
    assert dead_references(text, SAMPLE_FILES) == expected


@pytest.mark.parametrize("text", [
    # An ADR that exists
    "ADR 0011, ADRs 0011 and 0014, [ADR 0011](../dev/adr/0011-browser-ui.md)",
    # A decision of a spec
    "ADR 0011, spec #71, Q24",
    "(spec #133, Q11 and Q18; ADR 0014)",
    "ADR 0011 (Q2 and Q12 of spec #134)",
    # A rule of a standard
    "ADR 0011, PT-14",
    # Another number with 4 digits
    "mode 0600, spec #1234, 2026-12-30, ADR 0011, 2026-12-30",
    "GHSA-0000-aaaa-zzzz.md",
    "dev/design/runs/2026-12-13-settings/adr.md",
])
def test_other_text_passes(text: str) -> None:
    assert dead_references(text, SAMPLE_FILES) == []
