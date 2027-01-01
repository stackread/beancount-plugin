"""The own skills of this repository: two writing skills and review-spec (specs #598 and #680, ADR 0585).

These tests fail when .claude/skills/ holds an own skill that this file does not name, when a copied
skill is missing, when an agent cannot start a writing skill by itself or cannot see its reader in the
description, when an agent can start review-spec by itself, when a page template has no link, when a
file that agents must read does not name both writing skills, when a section whose rules moved holds
rules again, or when the notice of a source is missing.

tests/test_docs.py checks each relative link and each anchor of the three skills (LINKED_DOCS).
"""

from __future__ import annotations

import json
import re
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
SKILLS = ROOT / ".claude" / "skills"
# Name of the skill → the first words of its description, which name its reader.
WRITING_SKILLS = {"write-user-docs": "End users:", "write-dev-docs": "Developers and agents:"}
# Only the developer starts this skill: the review of a spec is optional. The one exception is a spec in a
# roadmap: its session reads the file of the skill through its path (spec #680, Q6).
REVIEW_SKILL = "review-spec"
OWN_SKILLS = {*WRITING_SKILLS, REVIEW_SKILL}
USER_TEMPLATES = SKILLS / "write-user-docs" / "templates"
LANGUAGE = ROOT / "dev" / "language-standard.md"
DOCS_MODULE = ROOT / "dev" / "language-standard" / "docs.md"
DEV_README = ROOT / "dev" / "README.md"


def _text(path: Path) -> str:
    return path.read_text(encoding="utf-8")


def _section(path: Path, heading: str) -> str:
    """The text between a heading and the next heading of any level."""
    match = re.search(rf"^#+ {re.escape(heading)}\n(.*?)(?=^#+ |\Z)", _text(path), re.M | re.S)
    assert match, f"{path.name} lost the heading \"{heading}\". Old links point to it."
    return match.group(1)


def test_the_folder_holds_the_copied_skills_and_the_own_skills() -> None:
    copied = set(json.loads(_text(ROOT / "skills-lock.json"))["skills"])
    present = {path.parent.name for path in SKILLS.glob("*/SKILL.md")}
    assert present - copied == OWN_SKILLS, (
        "The own skills are the skills that skills-lock.json does not name. ADR 0585 allows only "
        f"{sorted(OWN_SKILLS)}, the folder has {sorted(present - copied)}.")
    assert copied <= present, f"Copied skills without a folder: {sorted(copied - present)}"


@pytest.mark.parametrize(("name", "reader"), WRITING_SKILLS.items())
def test_an_agent_can_start_the_skill_and_sees_its_reader(name: str, reader: str) -> None:
    match = re.match(r"---\n(.*?)\n---\n", _text(SKILLS / name / "SKILL.md"), re.S)
    assert match, f"{name}/SKILL.md needs a front matter."
    front = match.group(1)
    assert re.search(rf"^name: {name}$", front, re.M), f"{name}/SKILL.md: wrong name."
    assert re.search(rf'^description: "?{re.escape(reader)}', front, re.M), (
        f"{name}/SKILL.md: the description must start with its reader, \"{reader}\".")
    assert "disable-model-invocation" not in front, f"An agent must be able to start {name}."


def test_only_the_developer_starts_the_review_of_a_spec() -> None:
    front = _text(SKILLS / REVIEW_SKILL / "SKILL.md").split("---\n")[1]
    assert re.search(rf"^name: {REVIEW_SKILL}$", front, re.M), "review-spec/SKILL.md: wrong name."
    assert re.search(r"^disable-model-invocation: true$", front, re.M), (
        "The review is optional: only the developer starts review-spec. The one exception is a spec in a "
        "roadmap. Its session reads the file through its path, so the front matter keeps this line.")
    assert f".claude/skills/{REVIEW_SKILL}/SKILL.md" in _text(ROOT / "AGENTS.md"), (
        "AGENTS.md must name the path of review-spec, for an agent that does not load skills.")


def test_each_page_template_has_a_link() -> None:
    linked = set(re.findall(r"\]\(templates/([\w-]+\.md)", _text(SKILLS / "write-user-docs" / "SKILL.md")))
    present = {path.name for path in USER_TEMPLATES.glob("*.md")}
    assert "feature-page.md" in present
    assert linked == present, f"Only linked: {linked - present}; only on disk: {present - linked}."


@pytest.mark.parametrize("path", ["AGENTS.md", "dev/language-standard.md", "dev/README.md",
                                  ".sandcastle/CODING_STANDARDS.md", ".sandcastle/implement-prompt.md"])
@pytest.mark.parametrize("name", WRITING_SKILLS)
def test_the_files_that_agents_read_name_the_path_of_each_skill(path: str, name: str) -> None:
    assert f".claude/skills/{name}/SKILL.md" in _text(ROOT / path), (
        f"{path} must name .claude/skills/{name}/SKILL.md. An agent without Claude Code finds the "
        "skill only by its path.")


@pytest.mark.parametrize(("path", "heading", "skill"), [
    (DEV_README, "Rules for the developer docs", "write-dev-docs"),
    (DEV_README, "Rules of this repository for `docs/`", "write-user-docs"),
    (DOCS_MODULE, "Structure of the end-user docs folder", "write-user-docs"),
    (DOCS_MODULE, "Command description", ""),
])
def test_a_moved_section_holds_only_a_link(path: Path, heading: str, skill: str) -> None:
    body = _section(path, heading).strip()
    target = f".claude/skills/{skill}/SKILL.md" if skill else "](text.md#"
    assert target in body, f"{path.name}, \"{heading}\": link to the new home of the rules."
    assert "\n\n" not in body and "\n- " not in body and len(body) < 400, (
        f"{path.name}, \"{heading}\" holds rules again. Write them into their new home.")


def test_the_table_of_audiences_selects_the_skill() -> None:
    rows = {row.split("|")[1].split(":")[0].strip(): row for row in
            _text(LANGUAGE).split("## Audiences", 1)[1].splitlines() if row.startswith("| ")}
    users, developers = rows["Documentation for end users"], rows["Documentation for developers"]
    assert "write-user-docs/SKILL.md" in users and "#developer-text" not in users
    assert "write-dev-docs/SKILL.md" in developers


@pytest.mark.parametrize("name", WRITING_SKILLS)
def test_each_skill_names_the_style_file_of_the_diagrams(name: str) -> None:
    body = " ".join(_section(SKILLS / name / "SKILL.md", "Diagrams").split())
    for needle in ("](../../../dev/diagram-style.md)", "effective style guide", "Skip the first-time setup",
                   "search for a profile"):
        assert needle in body, f"{name}/SKILL.md, \"Diagrams\", lost {needle!r} (spec #598, P1)."


def test_the_third_party_list_has_the_notices_of_the_sources() -> None:
    text = _text(ROOT / "THIRD_PARTY_LICENSES.md")
    for needle in ("technical-writer", "Copyright (c) 2025 Erich Owens",
                   "diagram-design", "Copyright (c) 2025 Cathryn Lavery",
                   "Permission is hereby granted, free of charge", "THE SOFTWARE IS PROVIDED"):
        assert needle in text, f"THIRD_PARTY_LICENSES.md lost a part of the notice: {needle!r}."
