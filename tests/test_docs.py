"""Check the coverage and the links of the documentation (spec #5, Q8).

Coverage, both ways:

- each command in plugin/commands/ has a page in docs/reference/commands/, and each page names a
  command that exists;
- each command has a link from a feature page in docs/guides/ that is in the list "Features" of
  docs/README.md (spec #599);
- each command page has a link to a feature page in docs/guides/ or to "How it works" (docs/learn.md);
- each MCP tool in server.py has an entry in docs/reference/mcp-tools.md, and each entry names a
  tool that exists; no page names the number of the tools;
- each BEANCOUNT_* variable that the code reads has an entry in docs/reference/environment.md,
  and each entry names a variable that the code reads;
- each dependency of plugin/pyproject.toml has a row in THIRD_PARTY_LICENSES.md, and each row names
  a dependency; the licence of each row agrees with the installed metadata (spec #19, Q12).

Links: each relative link and each anchor in README.md, THIRD_PARTY_LICENSES.md, CONTRIBUTING.md,
SECURITY.md, CODE_OF_CONDUCT.md, AGENTS.md, docs/**/*.md, dev/README.md, dev/diagram-style.md, the core
and the module docs.md of the language standard and the three own skills in .claude/skills/
(write-user-docs, write-dev-docs and review-spec) resolves. No relative link in docs/ leaves docs/: the docs
site (docs-site/) publishes only docs/.

Each check is a function that takes paths, so that the adversarial tests at the end can run it on
made-up files. A case that must fail and does not, or a case that must pass and does not, fails
here. Each assertion message says what to repair.
"""

from __future__ import annotations

import ast
import html
import importlib.metadata
import json
import re
import tomllib
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
COMMANDS = ROOT / "plugin" / "commands"
COMMAND_PAGES = ROOT / "docs" / "reference" / "commands"
SERVER = ROOT / "plugin" / "mcp" / "beancount_mcp" / "server.py"
MCP_TOOLS_DOC = ROOT / "docs" / "reference" / "mcp-tools.md"
CODE = ROOT / "plugin"
ENVIRONMENT_DOC = ROOT / "docs" / "reference" / "environment.md"
PYPROJECT = ROOT / "plugin" / "pyproject.toml"
LICENCES_DOC = ROOT / "THIRD_PARTY_LICENSES.md"
DOCS = ROOT / "docs"
REPO_URL = "https://github.com/stackread/beancount-plugin"
COMMUNITY_DOCS = [ROOT / "CONTRIBUTING.md", ROOT / "SECURITY.md", ROOT / "CODE_OF_CONDUCT.md"]
OWN_SKILL_FILES = [path for name in ("write-user-docs", "write-dev-docs", "review-spec")
                   for path in sorted((ROOT / ".claude" / "skills" / name).rglob("*.md"))]
LINKED_DOCS = [ROOT / "README.md", LICENCES_DOC, *COMMUNITY_DOCS, ROOT / "AGENTS.md", ROOT / "dev" / "README.md",
               ROOT / "dev" / "language-standard.md", ROOT / "dev" / "language-standard" / "docs.md",
               ROOT / "dev" / "diagram-style.md", *OWN_SKILL_FILES,
               *sorted(DOCS.rglob("*.md"))]

FENCE = re.compile(r"^ {0,3}(`{3,}|~{3,}).*?^ {0,3}\1[`~]*[^\S\n]*$", re.M | re.S)
INLINE_CODE = re.compile(r"`[^`\n]*`")
LINK = re.compile(r"\]\(([^)\s]+)(?:\s+\"[^\"]*\")?\)")
REF_DEFINITION = re.compile(r"^ {0,3}\[[^\]]+\]:[ \t]*<?([^\s>]+)>?", re.M)
HEADING = re.compile(r"^ {0,3}#{1,6}[ \t]+(.+?)[ \t#]*$", re.M)
HTML_ANCHOR = re.compile(r"<a\s+(?:id|name)=\"([^\"]+)\"", re.I)
ENTRY = re.compile(r"^## `([^`]+)`[ \t]*$", re.M)
FEATURES_SECTION = re.compile(r"^## Features[ \t]*$(.*?)(?=^## |\Z)", re.M | re.S)
TOOL_NUMBER = re.compile(
    r"\b(?:\d+|(?:twen|thir|for|fif|six|seven|eigh|nine)ty(?:-\w+)?)[*_]*\s+\[?(?:MCP\s+)?tools\b", re.I)
ENV_NAME = re.compile(r"BEANCOUNT_[A-Z0-9_]+")


def _rel(path: Path) -> str:
    try:
        return path.relative_to(ROOT).as_posix()
    except ValueError:
        return path.name


def _without_code(text: str) -> str:
    """Text without fenced code blocks and code spans: a link or heading there is an example."""
    return INLINE_CODE.sub("", FENCE.sub("", text))


# --- Coverage ------------------------------------------------------------------------------------


def command_gaps(commands: Path, pages: Path) -> list[str]:
    """Each command needs a page, each page a command, and each page title names its command."""
    names = {p.stem for p in commands.glob("*.md")}
    page_names = {p.stem for p in pages.glob("*.md")}
    gaps = [f"command {n} has no page {_rel(pages)}/{n}.md" for n in sorted(names - page_names)]
    gaps += [f"page {_rel(pages)}/{n}.md names no command in {_rel(commands)}/"
              for n in sorted(page_names - names)]
    for name in sorted(names & page_names):
        first = (pages / f"{name}.md").read_text(encoding="utf-8").lstrip().splitlines()[:1]
        if first != [f"# /beancount:{name}"]:
            gaps.append(f"page {_rel(pages)}/{name}.md must start with '# /beancount:{name}'")
    return gaps


def _linked_files(path: Path, text: str) -> set[Path]:
    """The files that the relative links of the text name. The path is the file of the text."""
    return {(path.parent / target.partition("#")[0]).resolve() for target in LINK.findall(_without_code(text))}


def feature_gaps(commands: Path, index: Path, guides: Path) -> list[str]:
    """Each command needs a link from a feature page that is in the section "Features" of the index.

    A feature page is a page in guides/. The link goes to the page of the command in reference/commands/.
    """
    section = FEATURES_SECTION.search(_without_fences(index.read_text(encoding="utf-8")))
    if not section:
        return [f"{_rel(index)} has no section '## Features'"]
    listed = _linked_files(index, section.group(1)) & {page.resolve() for page in guides.glob("*.md")}
    linked = {file for page in listed for file in _linked_files(page, page.read_text(encoding="utf-8"))}
    pages = (index.parent / "reference" / "commands").resolve()
    return [f"command {name} has no link from a feature page in the list of {_rel(index)}"
            for name in sorted(p.stem for p in commands.glob("*.md")) if pages / f"{name}.md" not in linked]


def command_link_gaps(pages: Path, guides: Path, concepts: Path) -> list[str]:
    """Each command page needs a link to a feature page in guides/ or to the page "How it works" (spec #599)."""
    targets = {page.resolve() for page in guides.glob("*.md")} | {concepts.resolve()}
    return [f"{_rel(page)} has no link to a feature page or to {_rel(concepts)}"
            for page in sorted(pages.glob("*.md"))
            if not _linked_files(page, page.read_text(encoding="utf-8")) & targets]


def tool_numbers(page: Path) -> list[str]:
    """Each place of a page that names a number of tools: "51 tools", "51 MCP tools", "fifty-one tools"."""
    return [" ".join(found.split()) for found in TOOL_NUMBER.findall(page.read_text(encoding="utf-8"))]


def server_tools(server: Path) -> set[str]:
    """Names of the functions that carry an @mcp.tool(...) decorator."""
    tools = set()
    for node in ast.walk(ast.parse(server.read_text(encoding="utf-8"))):
        if not isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            continue
        for deco in node.decorator_list:
            target = deco.func if isinstance(deco, ast.Call) else deco
            if isinstance(target, ast.Attribute) and target.attr == "tool":
                names = [k.value.value for k in getattr(deco, "keywords", [])
                         if k.arg == "name" and isinstance(k.value, ast.Constant)]
                tools.add(names[0] if names else node.name)
    return tools


def doc_entries(doc: Path) -> set[str]:
    """Names of the entries of a Reference page: each heading '## `name`'."""
    return set(ENTRY.findall(_without_fences(doc.read_text(encoding="utf-8"))))


def _without_fences(text: str) -> str:
    return FENCE.sub("", text)


def _source_files(code: Path, pattern: str) -> list[Path]:
    """Files of the code: not in tests, not in a hidden directory (.venv), not in node_modules."""
    skip = {"tests", "node_modules", "site-packages"}
    return sorted(p for p in code.rglob(pattern)
                  if not any(part in skip or part.startswith(".") for part in p.relative_to(code).parts[:-1]))


def code_env_vars(code: Path) -> set[str]:
    """BEANCOUNT_* names that the code reads: string literals in Python files, env keys in .mcp.json.

    Limit: a name that the code builds (f"BEANCOUNT_{x}") is not found. Write each name as one
    literal. A variable that the plugin sets for Beancount also counts: it needs an entry too.
    """
    names: set[str] = set()
    for path in _source_files(code, "*.py"):
        tree = ast.parse(path.read_text(encoding="utf-8"))
        for node in ast.walk(tree):
            if isinstance(node, ast.Constant) and isinstance(node.value, str):
                if ENV_NAME.fullmatch(node.value):
                    names.add(node.value)
    for path in _source_files(code, ".mcp.json"):
        for server in json.loads(path.read_text(encoding="utf-8")).get("mcpServers", {}).values():
            names.update(k for k in server.get("env", {}) if ENV_NAME.fullmatch(k))
    return names


def coverage_gaps(kind: str, in_code: set[str], doc: Path) -> list[str]:
    entries = doc_entries(doc)
    gaps = [f"{kind} {n} has no entry '## `{n}`' in {_rel(doc)}" for n in sorted(in_code - entries)]
    gaps += [f"entry '## `{n}`' in {_rel(doc)} names no {kind} in the code" for n in sorted(entries - in_code)]
    return gaps


def test_each_command_has_a_page_and_each_page_a_command() -> None:
    gaps = command_gaps(COMMANDS, COMMAND_PAGES)
    assert not gaps, "Add or remove the page, or correct its title: " + "; ".join(gaps)


def test_each_command_is_on_a_feature_page_in_the_list() -> None:
    assert feature_gaps(COMMANDS, DOCS / "README.md", DOCS / "guides") == []


def test_each_mcp_tool_has_an_entry_and_each_entry_a_tool() -> None:
    tools = server_tools(SERVER)
    assert tools, f"No @mcp.tool found in {_rel(SERVER)}."
    gaps = coverage_gaps("MCP tool", tools, MCP_TOOLS_DOC)
    assert not gaps, "Add or remove the entry: " + "; ".join(gaps)


def test_no_page_names_the_number_of_the_tools() -> None:
    found = [f"{_rel(page)}: {number}" for page in sorted(DOCS.rglob("*.md")) if page.name != "changelog.md"
             for number in tool_numbers(page)]
    assert not found, ("A number of tools is wrong after the next new tool (spec #599). "
                       "Remove the number: " + "; ".join(found))


def test_each_command_page_links_to_a_feature_page_or_to_how_it_works() -> None:
    gaps = command_link_gaps(COMMAND_PAGES, DOCS / "guides", DOCS / "learn.md")
    assert not gaps, "Add the link as the last line of the page: " + "; ".join(gaps)


def test_each_environment_variable_has_an_entry_and_each_entry_a_variable() -> None:
    names = code_env_vars(CODE)
    assert names, f"No BEANCOUNT_* variable found in {_rel(CODE)}."
    gaps = coverage_gaps("variable", names, ENVIRONMENT_DOC)
    assert not gaps, "Add or remove the entry: " + "; ".join(gaps)


# --- Third-party licences -----------------------------------------------------------------------

PACKAGES_SECTION = "Runtime packages"
REQUIREMENT_NAME = re.compile(r"^\s*([A-Za-z0-9][A-Za-z0-9._-]*)")


def _normalize(name: str) -> str:
    """The PEP 503 form of a package name: mcp, Beancount and bean_query compare as on PyPI."""
    return re.sub(r"[-_.]+", "-", name).lower()


def dependencies(pyproject: Path) -> set[str]:
    """Normalized names of the entries of [project] dependencies."""
    deps = tomllib.loads(pyproject.read_text(encoding="utf-8"))["project"]["dependencies"]
    return {_normalize(REQUIREMENT_NAME.match(d).group(1)) for d in deps}


def table_rows(doc: Path, section: str) -> list[list[str]]:
    """The cells of each body row of the first table under '## <section>'."""
    text = _without_fences(doc.read_text(encoding="utf-8"))
    match = re.search(rf"^## {re.escape(section)}[ \t]*$(.*?)(?=^## |\Z)", text, re.M | re.S)
    if not match:
        return []
    rows = []
    for line in match.group(1).splitlines():
        line = line.strip()
        if not line.startswith("|"):
            if rows:
                break
            continue
        cells = [c.strip() for c in line.strip("|").split("|")]
        if all(re.fullmatch(r":?-{3,}:?", c) for c in cells):
            continue
        rows.append(cells)
    return rows[1:]  # without the header row


def package_rows(doc: Path) -> dict[str, str]:
    """Normalized package name → licence text, from the table of runtime packages."""
    return {_normalize(cells[0].strip("`")): cells[1] for cells in table_rows(doc, PACKAGES_SECTION)}


def package_gaps(deps: set[str], doc: Path) -> list[str]:
    rows = set(package_rows(doc))
    gaps = [f"dependency {n} has no row in '## {PACKAGES_SECTION}' of {_rel(doc)}" for n in sorted(deps - rows)]
    gaps += [f"row {n} in '## {PACKAGES_SECTION}' of {_rel(doc)} names no dependency of plugin/pyproject.toml"
             for n in sorted(rows - deps)]
    return gaps


def installed_licence(metadata) -> str:
    """The licence of an installed package, as the table writes it.

    The field License-Expression; else the field License, if it has one line; else the licence
    classifier without its prefix. Some packages put the full licence text into License.
    """
    if metadata.get("License-Expression"):
        return metadata["License-Expression"].strip()
    licence = (metadata.get("License") or "").strip()
    if licence and "\n" not in licence and len(licence) <= 80:
        return licence
    for classifier in metadata.get_all("Classifier") or []:
        if classifier.startswith("License ::"):
            return classifier.split("::")[-1].strip()
    return "unknown"


def licence_gaps(rows: dict[str, str], licence_of) -> list[str]:
    """Rows whose licence text differs from the installed metadata. licence_of(name) gives it."""
    gaps = []
    for name, licence in sorted(rows.items()):
        installed = licence_of(name)
        if licence != installed:
            gaps.append(f"row {name} says '{licence}', the installed metadata says '{installed}'")
    return gaps


def test_each_dependency_has_a_licence_row_and_each_row_a_dependency() -> None:
    deps = dependencies(PYPROJECT)
    assert deps, f"No dependency found in {_rel(PYPROJECT)}."
    gaps = package_gaps(deps, LICENCES_DOC)
    assert not gaps, "Add or remove the row: " + "; ".join(gaps)


def test_each_licence_row_agrees_with_the_installed_metadata() -> None:
    gaps = licence_gaps(package_rows(LICENCES_DOC),
                        lambda name: installed_licence(importlib.metadata.metadata(name)))
    assert not gaps, "Copy the licence from the installed metadata into the row: " + "; ".join(gaps)


# --- Links ---------------------------------------------------------------------------------------


def slug(heading: str) -> str:
    """The anchor that GitHub makes from a heading."""
    text = re.sub(r"!?\[([^\]]*)\]\([^)]*\)", r"\1", heading)  # link text only
    text = html.unescape(re.sub(r"<[^>]+>", "", text))
    text = re.sub(r"(\*{1,3})(\S(?:.*?\S)?)\1", r"\2", text)  # *emphasis*
    text = re.sub(r"(?<!\w)(_{1,3})(\S(?:.*?\S)?)\1(?!\w)", r"\2", text)  # _emphasis_, not snake_case
    text = text.strip().lower()
    text = re.sub(r"[^\w\- ]", "", text)
    return text.replace(" ", "-")


def anchors(path: Path) -> set[str]:
    """Each anchor of a Markdown file: headings (with -1, -2 for repeats) and <a id|name>."""
    text = _without_fences(path.read_text(encoding="utf-8"))
    found: set[str] = set(HTML_ANCHOR.findall(text))
    seen: dict[str, int] = {}
    for heading in HEADING.findall(text):
        base = slug(heading)
        n = seen.get(base, 0)
        seen[base] = n + 1
        found.add(base if n == 0 else f"{base}-{n}")
    return found


def broken_links(path: Path) -> list[str]:
    """Relative links of a Markdown file whose file or anchor does not exist."""
    broken = []
    text = _without_code(path.read_text(encoding="utf-8"))
    for target in LINK.findall(text) + REF_DEFINITION.findall(text):
        if re.match(r"[a-z][a-z0-9+.-]*:", target, re.I) or target.startswith("<"):
            continue  # external link (https:, mailto:) or a placeholder
        file_part, _, anchor = target.partition("#")
        dest = (path.parent / file_part).resolve() if file_part else path
        if not dest.exists():
            broken.append(f"{target} (no file)")
        elif anchor and dest.suffix == ".md" and anchor not in anchors(dest):
            broken.append(f"{target} (no heading #{anchor})")
    return broken


def links_out_of(path: Path, folder: Path) -> list[str]:
    """Relative links of a Markdown file whose target is outside the folder."""
    out = []
    text = _without_code(path.read_text(encoding="utf-8"))
    for target in LINK.findall(text) + REF_DEFINITION.findall(text):
        if re.match(r"[a-z][a-z0-9+.-]*:", target, re.I) or target.startswith("<"):
            continue  # external link (https:, mailto:) or a placeholder
        file_part = target.partition("#")[0]
        dest = (path.parent / file_part).resolve() if file_part else path.resolve()
        if not dest.is_relative_to(folder.resolve()):
            out.append(target)
    return out


@pytest.mark.parametrize("path", sorted(DOCS.rglob("*.md")), ids=_rel)
def test_no_relative_link_leaves_docs(path: Path) -> None:
    out = links_out_of(path, DOCS)
    assert not out, (f"{_rel(path)} links out of docs/, and the docs site does not publish the "
                     f"target. Use the GitHub URL, for example {REPO_URL}#readme: {out}")


@pytest.mark.parametrize("path", LINKED_DOCS, ids=_rel)
def test_relative_links_and_anchors_resolve(path: Path) -> None:
    broken = broken_links(path)
    assert not broken, f"{_rel(path)} has broken links; correct the path or the anchor: {broken}"


# --- Community files -----------------------------------------------------------------------------

EMAIL = re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+")


def email_addresses(path: Path) -> list[str]:
    """E-mail addresses in a file. The community files give no address (spec #19, Q11)."""
    return EMAIL.findall(path.read_text(encoding="utf-8"))


@pytest.mark.parametrize("path", COMMUNITY_DOCS, ids=_rel)
def test_community_file_has_no_email_address(path: Path) -> None:
    found = email_addresses(path)
    assert not found, (f"{_rel(path)} gives an e-mail address. Link to the private security report "
                       f"{REPO_URL}/security/advisories/new instead: {found}")


# --- Adversarial cases: each check must fail on a gap and pass without one -----------------------


def _write(path: Path, text: str) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")
    return path


@pytest.fixture
def commands(tmp_path: Path) -> tuple[Path, Path]:
    cmd, pages = tmp_path / "commands", tmp_path / "pages"
    for name in ("onboarding", "status"):
        _write(cmd / f"{name}.md", "---\ndescription: x\n---\n")
        _write(pages / f"{name}.md", f"# /beancount:{name}\n\nText.\n")
    return cmd, pages


def test_commands_pass_when_each_has_a_page(commands: tuple[Path, Path]) -> None:
    assert command_gaps(*commands) == []


def test_commands_fail_for_a_command_without_a_page(commands: tuple[Path, Path]) -> None:
    cmd, pages = commands
    _write(cmd / "undo.md", "---\ndescription: x\n---\n")
    assert any("command undo has no page" in g for g in command_gaps(cmd, pages))


def test_commands_fail_for_a_page_without_a_command(commands: tuple[Path, Path]) -> None:
    cmd, pages = commands
    _write(pages / "old.md", "# /beancount:old\n")
    assert any("old.md names no command" in g for g in command_gaps(cmd, pages))


def test_commands_fail_for_a_page_with_a_wrong_title(commands: tuple[Path, Path]) -> None:
    cmd, pages = commands
    _write(pages / "status.md", "# /beancount:onboarding\n")
    assert any("must start with '# /beancount:status'" in g for g in command_gaps(cmd, pages))


@pytest.fixture
def features(tmp_path: Path) -> tuple[Path, Path, Path]:
    """The commands status and undo, the index of the docs and the folder of the feature pages."""
    cmd, docs = tmp_path / "commands", tmp_path / "docs"
    for name in ("status", "undo"):
        _write(cmd / f"{name}.md", "---\ndescription: x\n---\n")
        _write(docs / "reference" / "commands" / f"{name}.md", f"# /beancount:{name}\n")
    _write(docs / "guides" / "ask.md", "# Ask\n\n[`/beancount:status`](../reference/commands/status.md#the-summary)\n")
    _write(docs / "guides" / "undo.md", "# Undo\n\n[`/beancount:undo`](../reference/commands/undo.md)\n")
    index = _write(docs / "README.md", "# Docs\n\n## Features\n\n- [Ask](guides/ask.md)\n- [Undo](guides/undo.md#steps)\n"
                                       "\n## Reference\n\n[`/beancount:undo`](reference/commands/undo.md)\n")
    return cmd, index, docs / "guides"


def test_features_fail_for_a_command_without_a_link_from_a_feature_page(features: tuple[Path, Path, Path]) -> None:
    _write(features[2] / "undo.md", "# Undo\n\nType `[/beancount:undo](../reference/commands/undo.md)`.\n")
    assert feature_gaps(*features) == ["command undo has no link from a feature page in the list of README.md"]


def test_features_fail_for_a_link_from_a_page_that_is_not_in_the_list(features: tuple[Path, Path, Path]) -> None:
    _, index, _ = features
    text = index.read_text(encoding="utf-8")
    # A link in a different section of the index does not put the page into the list.
    _write(index, text.replace("- [Undo](guides/undo.md#steps)\n", "") + "\n[Undo](guides/undo.md)\n")
    assert feature_gaps(*features) == ["command undo has no link from a feature page in the list of README.md"]


def test_features_pass_when_each_command_is_on_a_page_in_the_list(features: tuple[Path, Path, Path]) -> None:
    assert feature_gaps(*features) == []


def test_features_fail_for_an_index_without_the_list(features: tuple[Path, Path, Path]) -> None:
    _write(features[1], "# Docs\n\n[Undo](guides/undo.md)\n")
    assert feature_gaps(*features) == ["README.md has no section '## Features'"]


@pytest.fixture
def command_page(tmp_path: Path) -> tuple[Path, Path, Path]:
    """The folder of the command pages with one page, the folder of the feature pages and "How it works"."""
    docs = tmp_path / "docs"
    _write(docs / "guides" / "undo.md", "# Undo\n")
    _write(docs / "reference" / "commands" / "undo.md", "# /beancount:undo\n")
    return docs / "reference" / "commands", docs / "guides", _write(docs / "learn.md", "# How it works\n")


@pytest.mark.parametrize("link", [
    "Feature: [Undo](../../guides/undo.md).",
    "Feature: [Undo](../../guides/undo.md#steps).",
    "Concept: [History](../../learn.md#history).",
])
def test_a_command_page_passes_with_a_link_to_a_feature_page_or_to_how_it_works(
        command_page: tuple[Path, Path, Path], link: str) -> None:
    _write(command_page[0] / "undo.md", f"# /beancount:undo\n\n{link}\n")
    assert command_link_gaps(*command_page) == []


@pytest.mark.parametrize("text", [
    "No link.",
    "[`/beancount:status`](status.md)",
    "[MCP tools](../mcp-tools.md#revert)",
    "[Home](../../README.md#features)",
    "[Undo](../../guides/no-such-page.md)",
    "`[Undo](../../guides/undo.md)` in a code span",
    "```\n[Undo](../../guides/undo.md)\n```",
])
def test_a_command_page_fails_without_such_a_link(command_page: tuple[Path, Path, Path], text: str) -> None:
    _write(command_page[0] / "undo.md", f"# /beancount:undo\n\n{text}\n")
    assert command_link_gaps(*command_page) == ["undo.md has no link to a feature page or to learn.md"]


@pytest.mark.parametrize(("text", "found"), [
    ("The server has 51 tools.", ["51 tools"]),
    ("The server has 51 MCP tools.", ["51 MCP tools"]),
    ("The server has 51\ntools.", ["51 tools"]),
    ("The server has 51 [MCP tools](mcp-tools.md).", ["51 [MCP tools"]),
    ("The server has **51** tools.", ["51** tools"]),
    ("The server has fifty-one tools.", ["fifty-one tools"]),
    ("Fifty tools. Later: 7 tools.", ["Fifty tools", "7 tools"]),
    ("The MCP tools that Claude calls.", []),
    ("Version 0.3 has 2 new pages about tools.", []),
])
def test_a_number_of_tools_is_found(tmp_path: Path, text: str, found: list[str]) -> None:
    assert tool_numbers(_write(tmp_path / "page.md", f"# Page\n\n{text}\n")) == found


SERVER_SOURCE = '''
from mcp.server.fastmcp import FastMCP
mcp = FastMCP("x")

@mcp.tool(title="A")
def book_status() -> str:
    return ""

@mcp.tool
def history() -> str:
    return ""

@mcp.tool(name="revert")
def _revert_impl() -> str:
    return ""

@mcp.prompt()
def bookkeeping() -> str:
    return ""

def _helper() -> None:
    pass
'''

TOOLS_DOC = """# MCP tools

## Overview

## `book_status`

```markdown
## `not_an_entry`
```

## `history`

## `revert`
"""


def test_tools_pass_when_each_has_an_entry(tmp_path: Path) -> None:
    tools = server_tools(_write(tmp_path / "server.py", SERVER_SOURCE))
    assert tools == {"book_status", "history", "revert"}
    assert coverage_gaps("MCP tool", tools, _write(tmp_path / "tools.md", TOOLS_DOC)) == []


def test_tools_fail_for_a_tool_without_an_entry(tmp_path: Path) -> None:
    doc = _write(tmp_path / "tools.md", TOOLS_DOC.replace("## `history`\n", ""))
    gaps = coverage_gaps("MCP tool", {"book_status", "history", "revert"}, doc)
    assert gaps == [f"MCP tool history has no entry '## `history`' in {doc.name}"]


def test_tools_fail_for_an_entry_without_a_tool(tmp_path: Path) -> None:
    doc = _write(tmp_path / "tools.md", TOOLS_DOC + "\n## `removed_tool`\n")
    gaps = coverage_gaps("MCP tool", {"book_status", "history", "revert"}, doc)
    assert gaps == [f"entry '## `removed_tool`' in {doc.name} names no MCP tool in the code"]


def test_env_vars_found_in_code_and_mcp_json(tmp_path: Path) -> None:
    _write(tmp_path / "pkg" / "a.py", '# BEANCOUNT_COMMENT is not read\nENV = "BEANCOUNT_BOOK"\n')
    _write(tmp_path / "pkg" / "b.py", "x = {'BEANCOUNT_CACHE': '1'}\ny = 'see BEANCOUNT_TEXT'\n")
    _write(tmp_path / "tests" / "t.py", 'z = "BEANCOUNT_TEST_ONLY"\n')
    _write(tmp_path / ".venv" / "lib" / "v.py", 'z = "BEANCOUNT_VENV"\n')
    _write(tmp_path / ".mcp.json", json.dumps({"mcpServers": {"b": {"env": {"BEANCOUNT_JSON": ""}}}}))
    assert code_env_vars(tmp_path) == {"BEANCOUNT_BOOK", "BEANCOUNT_CACHE", "BEANCOUNT_JSON"}


def test_env_vars_fail_for_a_variable_without_an_entry(tmp_path: Path) -> None:
    doc = _write(tmp_path / "env.md", "# Environment variables\n\n## `BEANCOUNT_BOOK`\n")
    gaps = coverage_gaps("variable", {"BEANCOUNT_BOOK", "BEANCOUNT_NEW"}, doc)
    assert gaps == [f"variable BEANCOUNT_NEW has no entry '## `BEANCOUNT_NEW`' in {doc.name}"]


def test_env_vars_fail_for_an_entry_without_a_variable(tmp_path: Path) -> None:
    doc = _write(tmp_path / "env.md", "# Environment variables\n\n## `BEANCOUNT_BOOK`\n\n## `BEANCOUNT_OLD`\n")
    gaps = coverage_gaps("variable", {"BEANCOUNT_BOOK"}, doc)
    assert gaps == [f"entry '## `BEANCOUNT_OLD`' in {doc.name} names no variable in the code"]


PYPROJECT_SOURCE = """[project]
name = "x"
dependencies = [
  "mcp>=1.28,<2",
  # a comment
  "Bean_Query[extra]>=0.2.0,<1",
  "xlrd",
]
"""

LICENCES_SOURCE = """# Third-party licences

## Runtime packages

| Package | Licence | Project |
| --- | --- | --- |
| `mcp` | MIT | <https://example.com/mcp> |
| `bean-query` | GPL-2.0-only | <https://example.com/bq> |
| `xlrd` | BSD | <https://example.com/xlrd> |

## Adapted texts

| Files | Source | Licence notice |
| --- | --- | --- |
| `other` | x | y |
"""


@pytest.fixture
def licences(tmp_path: Path) -> tuple[set[str], Path]:
    deps = dependencies(_write(tmp_path / "pyproject.toml", PYPROJECT_SOURCE))
    return deps, _write(tmp_path / "LICENSES.md", LICENCES_SOURCE)


def test_licences_pass_when_each_dependency_has_a_row(licences: tuple[set[str], Path]) -> None:
    deps, doc = licences
    assert deps == {"mcp", "bean-query", "xlrd"}
    assert package_gaps(deps, doc) == []


def test_licences_fail_for_a_dependency_without_a_row(licences: tuple[set[str], Path]) -> None:
    deps, doc = licences
    gaps = package_gaps(deps | {"newpkg"}, doc)
    assert gaps == [f"dependency newpkg has no row in '## Runtime packages' of {doc.name}"]


def test_licences_fail_for_a_row_without_a_dependency(licences: tuple[set[str], Path]) -> None:
    deps, doc = licences
    gaps = package_gaps(deps - {"xlrd"}, doc)
    assert gaps == [f"row xlrd in '## Runtime packages' of {doc.name} names no dependency of plugin/pyproject.toml"]


def test_licences_ignore_the_rows_of_other_tables(licences: tuple[set[str], Path]) -> None:
    _, doc = licences
    assert set(package_rows(doc)) == {"mcp", "bean-query", "xlrd"}


def test_licences_fail_when_the_metadata_differs(licences: tuple[set[str], Path]) -> None:
    _, doc = licences
    installed = {"mcp": "MIT", "bean-query": "GPL-2.0-only", "xlrd": "BSD"}
    assert licence_gaps(package_rows(doc), installed.get) == []
    installed["xlrd"] = "BSD-3-Clause"
    assert licence_gaps(package_rows(doc), installed.get) == [
        "row xlrd says 'BSD', the installed metadata says 'BSD-3-Clause'"]


class _Metadata(dict):
    def __init__(self, fields: dict[str, str], classifiers: list[str]) -> None:
        super().__init__(fields)
        self.classifiers = classifiers

    def get_all(self, key: str):
        return self.classifiers if key == "Classifier" else None


@pytest.mark.parametrize(("fields", "classifiers", "expected"), [
    ({"License-Expression": "MIT", "License": "Other"}, [], "MIT"),
    ({"License": "BSD"}, ["License :: OSI Approved :: BSD License"], "BSD"),
    ({"License": "GNU GENERAL PUBLIC LICENSE\n Version 2"},
     ["License :: OSI Approved :: GNU General Public License v2 (GPLv2)"],
     "GNU General Public License v2 (GPLv2)"),
    ({}, ["Programming Language :: Python", "License :: OSI Approved :: MIT License"], "MIT License"),
    ({}, [], "unknown"),
])
def test_installed_licence(fields: dict[str, str], classifiers: list[str], expected: str) -> None:
    assert installed_licence(_Metadata(fields, classifiers)) == expected


@pytest.mark.parametrize(("heading", "expected"), [
    ("`book_location`", "book_location"),
    ("`BEANCOUNT_BOOK`", "beancount_book"),
    ("Beancount does the bookkeeping, not the LLM", "beancount-does-the-bookkeeping-not-the-llm"),
    ("Step 2: Import a file", "step-2-import-a-file"),
    ("Prompt and resource", "prompt-and-resource"),
    ("Use [Viewer](https://example.org/viewer/)", "use-viewer"),
    ("Konto für Ausgaben", "konto-für-ausgaben"),
    ("_Note_", "note"),
    ("**Bold** text", "bold-text"),
    ("Q &amp; A", "q--a"),
    ("snake_case_name", "snake_case_name"),
])
def test_slug_matches_github(heading: str, expected: str) -> None:
    assert slug(heading) == expected


@pytest.fixture
def pages(tmp_path: Path) -> Path:
    _write(tmp_path / "docs" / "learn.md",
           "# Learn\n\n## Location of your data\n\n## Notes\n\n## Notes\n\n<a id=\"custom\"></a>\n")
    _write(tmp_path / "docs" / "image.png", "")
    return tmp_path


LINKS_THAT_PASS = [
    "[a](learn.md)",
    "[a](learn.md#location-of-your-data)",
    "[a](learn.md#notes-1)",
    "[a](learn.md#custom)",
    "[a](image.png)",
    "[a](#own-heading)",
    "[a](https://example.com/missing#nothing)",
    "[a](mailto:someone@example.com)",
    "[a](<book>/reports)",
    "`[a](missing.md)` in a code span",
    "```\n[a](missing.md)\n```",
    '[a](learn.md "Title")',
    "[a][r]\n\n[r]: learn.md#custom",
    "````markdown\n```\n[a](missing.md)\n```\n````",
]

LINKS_THAT_FAIL = [
    ("[a](missing.md)", "missing.md (no file)"),
    ("[a](learn.md#no-such-heading)", "learn.md#no-such-heading (no heading #no-such-heading)"),
    ("[a](learn.md#notes-2)", "learn.md#notes-2 (no heading #notes-2)"),
    ("[a](#missing-here)", "#missing-here (no heading #missing-here)"),
    ("[a](../learn.md)", "../learn.md (no file)"),
    ("[a][r]\n\n[r]: gone.md", "gone.md (no file)"),
]


@pytest.mark.parametrize("link", LINKS_THAT_PASS)
def test_link_passes(pages: Path, link: str) -> None:
    page = _write(pages / "docs" / "page.md", f"# Page\n\n## Own heading\n\n{link}\n")
    assert broken_links(page) == []


@pytest.mark.parametrize(("link", "finding"), LINKS_THAT_FAIL)
def test_link_fails(pages: Path, link: str, finding: str) -> None:
    page = _write(pages / "docs" / "page.md", f"# Page\n\n{link}\n")
    assert broken_links(page) == [finding]


@pytest.mark.parametrize("link", [
    "[a](learn.md#notes)",
    "[a](guides/page.md)",
    f"[a]({REPO_URL}#readme)",
    "`[a](../README.md)` in a code span",
])
def test_link_stays_in_docs(pages: Path, link: str) -> None:
    page = _write(pages / "docs" / "page.md", f"# Page\n\n{link}\n")
    assert links_out_of(page, pages / "docs") == []


@pytest.mark.parametrize(("link", "finding"), [
    ("[a](../README.md)", "../README.md"),
    ("[a](../dev/README.md#tests)", "../dev/README.md#tests"),
    ("[a][r]\n\n[r]: ../LICENSE", "../LICENSE"),
])
def test_link_leaves_docs(pages: Path, link: str, finding: str) -> None:
    page = _write(pages / "docs" / "page.md", f"# Page\n\n{link}\n")
    assert links_out_of(page, pages / "docs") == [finding]


def test_email_check_finds_an_address_and_ignores_the_word(tmp_path: Path) -> None:
    found = _write(tmp_path / "A.md", "Write to report@example.org.")
    clean = _write(tmp_path / "B.md", "Using an official e-mail address is in scope.")
    assert email_addresses(found) == ["report@example.org"]
    assert email_addresses(clean) == []
