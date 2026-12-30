"""Check the CI workflows in .github/workflows/ (spec #425, ticket #427).

These tests need PyYAML. The dependency group "yaml" has it. Step 1 (Tests) of tools/check.sh uses
this group. A run of pytest without the group skips this file.

Rule: in a job without a `git push` step, each actions/checkout step sets
`persist-credentials: false`. So the checkout does not keep the GitHub token in .git/config.
Only a job with a `git push` step may keep the token (the tag step of release.yml). Its checkout
step must set `persist-credentials: true`.

Rule: only what goes to main starts the workflows tests and pages, and tests also starts by hand.
The pull request to main repeats the check of each other branch. The job `deploy` of pages runs only on
a push to main.

Rule: the job of pages that runs the npm packages of the docs site has no right to write. It installs
them from the lock file, without their install scripts (spec #597).

The adversarial tests at the end run the check on made-up workflows.
"""

from __future__ import annotations

from pathlib import Path

import pytest

yaml = pytest.importorskip("yaml", reason="needs PyYAML (dependency group yaml): tools/check.sh, step Tests")

ROOT = Path(__file__).resolve().parent.parent
WORKFLOWS = ROOT / ".github" / "workflows"


def checkout_gaps(workflow: dict) -> list[str]:
    """Findings for one workflow: each checkout step that keeps the token without a git push."""
    gaps = []
    for job_name, job in (workflow.get("jobs") or {}).items():
        steps = job.get("steps") or []
        pushes = any("git push" in str(step.get("run", "")) for step in steps)
        for index, step in enumerate(steps):
            if not str(step.get("uses", "")).startswith("actions/checkout@"):
                continue
            value = (step.get("with") or {}).get("persist-credentials")
            if value is False:
                continue
            if pushes and value is True:
                continue
            want = "'persist-credentials: true' (the job runs git push)" if pushes else "'persist-credentials: false'"
            gaps.append(f"job {job_name!r}, step {index + 1}: set {want}")
    return gaps


# The only triggers of the two workflows. The value of a trigger without a filter is None.
TO_MAIN = {"push": {"branches": ["main"]}, "pull_request": {"branches": ["main"]}}
TRIGGERS = {"tests.yml": {**TO_MAIN, "workflow_dispatch": None}, "pages.yml": TO_MAIN}


def triggers(text: str) -> dict:
    """The triggers of a workflow. YAML 1.1 reads the key `on` as the value true."""
    return yaml.safe_load(text)[True]


def _workflow_files() -> list[Path]:
    return sorted([*WORKFLOWS.glob("*.yml"), *WORKFLOWS.glob("*.yaml")])


def test_the_folder_has_workflows() -> None:
    assert _workflow_files(), f"No workflow files in {WORKFLOWS}"


@pytest.mark.parametrize("path", _workflow_files(), ids=lambda p: p.name)
def test_each_checkout_step_does_not_keep_the_token(path: Path) -> None:
    gaps = checkout_gaps(yaml.safe_load(path.read_text(encoding="utf-8")))
    assert not gaps, f".github/workflows/{path.name}: {gaps}"


@pytest.mark.parametrize("name", TRIGGERS)
def test_only_what_goes_to_main_starts_the_workflow(name: str) -> None:
    assert triggers((WORKFLOWS / name).read_text(encoding="utf-8")) == TRIGGERS[name]


def test_the_docs_site_is_deployed_only_on_a_push_to_main() -> None:
    workflow = yaml.safe_load((WORKFLOWS / "pages.yml").read_text(encoding="utf-8"))
    assert (workflow["jobs"]["deploy"]["if"]
            == "github.event_name == 'push' && github.ref == 'refs/heads/main'")


def test_the_job_that_runs_the_packages_of_the_docs_site_cannot_write() -> None:
    workflow = yaml.safe_load((WORKFLOWS / "pages.yml").read_text(encoding="utf-8"))
    runs = {name: [step["run"] for step in job["steps"] if "run" in step]
            for name, job in workflow["jobs"].items()}
    assert runs == {"build": ["npm --prefix docs-site ci --ignore-scripts", "npm --prefix docs-site run build"],
                    "deploy": []}
    # A job without its own rights has the rights of the workflow.
    assert workflow["jobs"]["build"].get("permissions", workflow["permissions"]) == {"contents": "read"}


def test_the_job_python_fetches_the_base_and_passes_it_to_the_check() -> None:
    """Steps 4 and 5 of tools/check.sh need the base commit (spec #513, ticket #536). The name of
    the base branch comes through the environment: a `${{ }}` expression in the text of a
    command would put the name into the shell."""
    workflow = yaml.safe_load((WORKFLOWS / "tests.yml").read_text(encoding="utf-8"))
    steps = workflow["jobs"]["python"]["steps"]
    runs = [str(step.get("run", "")) for step in steps]
    fetch = next(i for i, run in enumerate(runs) if run.startswith("git fetch "))
    check = next(i for i, run in enumerate(runs) if run.startswith("tools/check.sh "))
    assert fetch < check
    assert "--unshallow" in runs[fetch] and "refs/remotes/origin/${BASE}" in runs[fetch]
    assert runs[check] == 'tools/check.sh --part python --base "origin/${BASE}"'
    for index in (fetch, check):
        assert steps[index]["env"] == {"BASE": "${{ github.base_ref || 'main' }}"}
    assert steps[fetch]["if"] == "github.ref != 'refs/heads/main'"
    assert not any("${{" in run for run in runs)


# --- Adversarial cases: the check must fail on a gap and pass without one -------------------------


PUSH = "  push:\n    branches: [main]\n"
PULL_REQUEST = "  pull_request:\n    branches: [main]\n"


@pytest.mark.parametrize("name, old, new", [
    ("tests.yml", PUSH, "  push:\n    branches: [main, 'spec/**']\n"),
    ("tests.yml", PUSH, "  push:\n"),
    ("tests.yml", PULL_REQUEST, "  pull_request:\n"),
    ("tests.yml", "  workflow_dispatch:\n", ""),
    ("pages.yml", PUSH, "  push:\n    branches: [main, 'spec/**']\n"),
    ("pages.yml", PULL_REQUEST, "  pull_request:\n"),
])
def test_the_check_of_the_triggers_finds_a_change(name: str, old: str, new: str) -> None:
    text = (WORKFLOWS / name).read_text(encoding="utf-8")
    assert text.count(old) == 1
    assert triggers(text.replace(old, new)) != TRIGGERS[name]


def _workflow(*steps: dict) -> dict:
    return {"jobs": {"test": {"steps": list(steps)}}}


def test_check_passes_with_persist_credentials_false() -> None:
    step = {"uses": "actions/checkout@v4", "with": {"persist-credentials": False}}
    assert checkout_gaps(_workflow(step, {"run": "pytest"})) == []


@pytest.mark.parametrize(
    "step",
    [
        {"uses": "actions/checkout@v4"},
        {"uses": "actions/checkout@v4", "with": {"fetch-depth": 0}},
        {"uses": "actions/checkout@v4", "with": {"persist-credentials": True}},
        {"uses": "actions/checkout@v4", "with": {"persist-credentials": "false"}},
    ],
)
def test_check_fails_when_the_checkout_keeps_the_token(step: dict) -> None:
    assert checkout_gaps(_workflow({"run": "echo"}, step))


def test_check_lets_a_job_with_git_push_keep_the_token_only_explicitly() -> None:
    push = {"run": 'git tag -a v1.0.0 -m x\ngit push origin "refs/tags/v1.0.0"'}
    keep = {"uses": "actions/checkout@v4", "with": {"persist-credentials": True}}
    assert checkout_gaps(_workflow(keep, push)) == []
    assert checkout_gaps(_workflow({"uses": "actions/checkout@v4"}, push))


def test_check_does_not_let_a_job_without_git_push_keep_the_token() -> None:
    keep = {"uses": "actions/checkout@v4", "with": {"persist-credentials": True}}
    assert checkout_gaps(_workflow(keep, {"run": "git ls-remote origin"}))


def test_check_ignores_other_actions() -> None:
    assert checkout_gaps(_workflow({"uses": "actions/setup-node@v4"})) == []
