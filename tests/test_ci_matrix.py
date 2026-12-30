"""Text check of the matrix of .github/workflows/tests.yml (ticket #518, spec #512, decision A3).

The jobs `python` and `ui` run on macOS only in two cases: a pull request from a branch
`release/*`, and a run that the developer or an agent starts by hand
(dev/adr/0512-ci-macos-only-for-a-release.md). A test cannot evaluate an expression of GitHub.
So this test reads the workflow as text and compares the expression of the matrix with the exact
expression in MATRIX.
"""
from __future__ import annotations

from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
WORKFLOW = ROOT / ".github" / "workflows" / "tests.yml"

MATRIX = (
    "os: ${{ fromJSON((startsWith(github.head_ref, 'release/')"
    " || github.event_name == 'workflow_dispatch')"
    """ && '["ubuntu-latest", "macos-latest"]' || '["ubuntu-latest"]') }}"""
)
# The expression before ticket #518: macOS for a push to main and a pull request to main.
OLD_MATRIX = (
    "os: ${{ fromJSON((github.ref == 'refs/heads/main' || github.base_ref == 'main')"
    """ && '["ubuntu-latest", "macos-latest"]' || '["ubuntu-latest"]') }}"""
)
JOBS = ("python", "ui")


def block(text: str, key: str, indent: str) -> list[str]:
    """The lines of the mapping `key:` at the given indent, without comments and empty lines."""
    lines = text.splitlines()
    starts = [i for i, line in enumerate(lines) if line == f"{indent}{key}:"]
    assert len(starts) == 1, f"tests.yml must have the key {key!r} one time: {len(starts)}"
    body = []
    for line in lines[starts[0] + 1:]:
        if line.strip() and not line.startswith(indent + " "):
            break
        if line.strip() and not line.strip().startswith("#"):
            body.append(line)
    return body


def problems(text: str) -> list[str]:
    """Each difference between the workflow and the rule of ADR 0512."""
    found = []
    if "  workflow_dispatch:" not in block(text, "on", ""):
        found.append("the trigger workflow_dispatch is missing")
    for job in JOBS:
        matrix = [line.strip() for line in block(text, job, "  ") if line.strip().startswith("os:")]
        if matrix != [MATRIX]:
            found.append(f"the matrix of the job {job} is not the expression in MATRIX (ADR 0512): {matrix}")
    return found


def workflow() -> str:
    return WORKFLOW.read_text(encoding="utf-8")


def test_the_ci_runs_macos_only_for_a_release_and_for_a_run_started_by_hand():
    assert problems(workflow()) == []


def test_each_job_takes_its_runner_from_the_matrix():
    for job in JOBS:
        assert "    runs-on: ${{ matrix.os }}" in block(workflow(), job, "  "), job


@pytest.mark.parametrize("job", JOBS)
def test_the_check_fails_on_another_matrix_expression_in_one_job(job):
    text = workflow()
    head, name, body = text.partition(f"\n  {job}:\n")
    assert name and body.count(MATRIX) >= 1
    changed = head + name + body.replace(MATRIX, OLD_MATRIX, 1)
    found = problems(changed)
    assert len(found) == 1 and f"the job {job} " in found[0], found


def test_the_check_fails_on_a_matrix_with_macos_for_each_run():
    always = 'os: ["ubuntu-latest", "macos-latest"]'
    found = problems(workflow().replace(MATRIX, always))
    assert len(found) == 2, found


def test_the_check_fails_without_the_trigger_workflow_dispatch():
    text = workflow()
    assert text.count("  workflow_dispatch:\n") == 1
    found = problems(text.replace("  workflow_dispatch:\n", ""))
    assert found == ["the trigger workflow_dispatch is missing"]


def test_a_comment_that_names_the_trigger_is_not_the_trigger():
    text = workflow().replace("  workflow_dispatch:\n", "  # workflow_dispatch:\n")
    assert "the trigger workflow_dispatch is missing" in problems(text)
