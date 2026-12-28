"""The shipped page "Haushaltsbuch": plugin/mcp/beancount_mcp/webui/ (spec #71, Q10 and Q30).

The end user has no Node.js. Git holds the built page as package data of `beancount_mcp`.
`npm run build:page` in plugin/ui writes it, with the hash of its sources in `sources.sha256`.
A build since ticket #494 holds each script only as a gzip file (`assets/<name>.js.gz`). The page
of release 0.4.0 holds plain scripts. The tests pass for both layouts.

These tests use the directory that git holds. They do not compare its hash with the sources of
this branch: only the release commits the build. `tools/check.sh --page` does that.
"""
from __future__ import annotations

import asyncio
import fnmatch
import gzip
import os
import re
import shutil
import subprocess
import tomllib
from pathlib import Path

import httpx
import pytest

from beancount_mcp import webui

ROOT = Path(__file__).resolve().parent.parent
PACKAGE = ROOT / "plugin" / "mcp" / "beancount_mcp"
SHIPPED = PACKAGE / "webui"
HASH_SCRIPT = ROOT / "plugin" / "ui" / "scripts" / "page-hash.mjs"
ASSET = re.compile(r'(?:src|href)="(/[^"]+)"')


def shipped_files() -> list[str]:
    return sorted(p.relative_to(PACKAGE).as_posix() for p in SHIPPED.rglob("*") if p.is_file())


def test_the_shipped_page_has_few_files():
    files = shipped_files()
    assert "webui/index.html" in files, "Build the page: npm run build:page in plugin/ui."
    assert "webui/sources.sha256" in files
    assert len(files) < 20, f"A build with one file for each icon? {len(files)} files."


def test_each_shipped_file_is_package_data():
    with open(ROOT / "plugin" / "pyproject.toml", "rb") as file:
        patterns = tomllib.load(file)["tool"]["setuptools"]["package-data"]["beancount_mcp"]
    # A `*` of setuptools does not match a `/`.
    regexes = [re.compile(fnmatch.translate(p).replace(".*", "[^/]*")) for p in patterns]
    # The page of a build since ticket #494 holds each script as a gzip file.
    files = [*shipped_files(), "webui/assets/index.js.gz"]
    missing = [f for f in files if not any(r.match(f) for r in regexes)]
    assert not missing, f"Add a package-data pattern to plugin/pyproject.toml for: {missing}"


def test_git_does_not_ignore_a_shipped_file():
    if not shutil.which("git") or not (ROOT / ".git").exists():
        pytest.skip("needs git and a clone")
    paths = [f"plugin/mcp/beancount_mcp/{name}" for name in shipped_files()]
    ignored = subprocess.run(
        ["git", "check-ignore", "--no-index", *paths], cwd=ROOT, capture_output=True, text=True)
    assert ignored.stdout == "", f"A .gitignore file ignores: {ignored.stdout}"


def test_open_ui_serves_the_shipped_page_without_a_build_in_the_clone(
        server, isolated_home, tmp_path, monkeypatch):
    """A clone without node_modules and without plugin/ui/dist/: the state of the end user."""
    monkeypatch.setattr(webui, "CLONE_PAGE", tmp_path / "no-dist")
    monkeypatch.setenv("BEANCOUNT_UI_NO_BROWSER", "1")
    server._create_demo_book(str(isolated_home / "testbuch"))
    assert webui.page_dir() == SHIPPED
    assert server.book_version().build

    async def main():
        try:
            result = await server.open_ui()
            async with httpx.AsyncClient(timeout=10, follow_redirects=True) as client:
                home = await client.get(result.url)
                assert home.status_code == 200 and "<title>Haushaltsbuch</title>" in home.text
                assert home.headers["cache-control"] == "no-cache"
                assets = ASSET.findall(home.text)
                assert assets, "index.html names no script and no stylesheet."
                for path in assets:
                    response = await client.get(str(home.url.join(path)))
                    assert response.status_code == 200 and response.content, path
                    # The file names have no hash: the browser must ask again.
                    assert response.headers["cache-control"] == "no-cache", path
                    # A script comes as gzip when the page holds its gzip file (ticket #494).
                    # The page of release 0.4.0 holds plain scripts.
                    packed = (SHIPPED / f"{path.lstrip('/')}.gz").is_file()
                    assert (response.headers.get("content-encoding") == "gzip") == packed, path
                    if path.endswith(".js"):
                        assert "javascript" in response.headers["content-type"], path
                        assert packed != (SHIPPED / path.lstrip("/")).is_file(), path
        finally:
            await webui.stop()
    asyncio.run(main())


def test_the_file_names_of_the_shipped_page_have_no_hash():
    names = {Path(name).name for name in shipped_files()}
    # A build since ticket #492 has no icons.js: index.js holds the icons of the page.
    # A build since ticket #494 holds each script only as a gzip file: index.js.gz.
    assert ("index.js" in names) != ("index.js.gz" in names), names
    # No hash in a file name: a new build changes the same files.
    assert not [n for n in names if re.search(r"[-.][A-Za-z0-9_-]{8}\.(js|css)(\.gz)?$", n)], names


def test_the_shipped_page_has_each_script_one_time():
    """Plain scripts (release 0.4.0) or gzip files (a build since ticket #494), not both."""
    names = [name for name in shipped_files() if name.endswith((".js", ".js.gz"))]
    plain = [name for name in names if name.endswith(".js")]
    assert plain == names or plain == [], names


# ------------------------------------------------------- the gzip files of the page build ---
GZIP_SCRIPT = ROOT / "plugin" / "ui" / "scripts" / "pageGzip.mjs"
RUN_GZIP = """\
import { pathToFileURL } from 'node:url';
const [script, folder] = process.argv.slice(2);
const { pageGzip } = await import(pathToFileURL(script).href);
pageGzip().writeBundle({ dir: folder });
"""


def gzip_step(tmp_path: Path, folder: Path) -> None:
    """Run the step of the page build that writes the gzip files, on `folder`."""
    runner = tmp_path / "run-gzip.mjs"
    runner.write_text(RUN_GZIP, encoding="utf-8")
    subprocess.run(["node", str(runner), str(GZIP_SCRIPT), str(folder)], check=True)


def built_page(folder: Path, script: bytes) -> Path:
    (folder / "assets" / "more").mkdir(parents=True)
    (folder / "index.html").write_text(
        '<!doctype html><script type="module" src="/assets/index.js"></script>', encoding="utf-8")
    (folder / "LICENSES.txt").write_text("MIT\n", encoding="utf-8")
    (folder / "assets" / "index.js").write_bytes(script)
    (folder / "assets" / "more" / "part.js").write_bytes(b"export {};\n")
    (folder / "assets" / "index.css").write_text("a{}", encoding="utf-8")
    return folder


def test_the_page_build_writes_each_script_as_a_gzip_file_and_removes_the_plain_file(tmp_path):
    if not shutil.which("node"):
        pytest.skip("needs Node.js")
    script = "console.log('Jänner');\n".encode() * 500
    page = built_page(tmp_path / "page", script)
    gzip_step(tmp_path, page)
    files = sorted(p.relative_to(page).as_posix() for p in page.rglob("*") if p.is_file())
    # Only the scripts change. index.html still names the plain file.
    assert files == ["LICENSES.txt", "assets/index.css", "assets/index.js.gz",
                     "assets/more/part.js.gz", "index.html"]
    assert 'src="/assets/index.js"' in (page / "index.html").read_text(encoding="utf-8")
    packed = (page / "assets" / "index.js.gz").read_bytes()
    assert gzip.decompress(packed) == script and len(packed) < len(script) // 10
    # The header (RFC 1952): gzip, deflate, no flag (no file name), no time stamp, and the
    # operating system "unknown". So the file does not depend on the computer of the build.
    assert packed[:4] == b"\x1f\x8b\x08\x00" and packed[4:8] == b"\0\0\0\0" and packed[9] == 255


def test_two_page_builds_of_the_same_scripts_give_the_same_gzip_files(tmp_path):
    if not shutil.which("node"):
        pytest.skip("needs Node.js")
    script = b"export const a = 1;\n" * 200
    first = built_page(tmp_path / "first", script)
    second = built_page(tmp_path / "second-with-another-name", script)
    # Another change time of the script must not change the gzip file.
    os.utime(second / "assets" / "index.js", (1_000_000_000, 1_000_000_000))
    gzip_step(tmp_path, first)
    gzip_step(tmp_path, second)
    for name in ("assets/index.js.gz", "assets/more/part.js.gz"):
        assert (first / name).read_bytes() == (second / name).read_bytes(), name
    assert compare_pages(first, second).returncode == 0


# ------------------------------------------------------------------- the hash script ---
@pytest.fixture
def ui_copy(tmp_path) -> Path:
    """A small plugin/ui with the hash script, a built page and a git repository."""
    if not shutil.which("node") or not shutil.which("git"):
        pytest.skip("needs Node.js and git")
    ui = tmp_path / "plugin" / "ui"
    (ui / "scripts").mkdir(parents=True)
    (ui / "src").mkdir()
    shutil.copy(HASH_SCRIPT, ui / "scripts")
    (ui / "src" / "main.tsx").write_text("export {};\n", encoding="utf-8")
    (ui / "index.html").write_text("<!doctype html>", encoding="utf-8")
    (ui / ".gitignore").write_text("src/data/local.json\n", encoding="utf-8")
    page = tmp_path / "plugin" / "mcp" / "beancount_mcp" / "webui"
    page.mkdir(parents=True)
    (page / "index.html").write_text("<!doctype html>", encoding="utf-8")
    subprocess.run(["git", "init", "-q"], cwd=tmp_path, check=True)
    return ui


def page_hash(ui: Path, mode: str) -> subprocess.CompletedProcess:
    return subprocess.run(
        ["node", str(ui / "scripts" / "page-hash.mjs"), mode], capture_output=True, text=True)


def test_the_check_fails_after_a_change_of_a_source_without_a_new_build(ui_copy):
    missing = page_hash(ui_copy, "--check")
    assert missing.returncode == 1  # no hash file
    assert page_hash(ui_copy, "--write").returncode == 0
    assert page_hash(ui_copy, "--check").returncode == 0

    (ui_copy / "src" / "main.tsx").write_text("export const a = 1;\n", encoding="utf-8")
    changed = page_hash(ui_copy, "--check")
    assert changed.returncode == 1
    assert "npm run build:page" in changed.stderr  # the message tells the command

    assert page_hash(ui_copy, "--write").returncode == 0
    (ui_copy / "src" / "new.ts").write_text("export {};\n", encoding="utf-8")
    assert page_hash(ui_copy, "--check").returncode == 1  # a new file is a change


def test_the_hash_ignores_a_local_book_and_the_line_endings(ui_copy):
    assert page_hash(ui_copy, "--write").returncode == 0
    (ui_copy / "src" / "data").mkdir()
    # Git ignores the local book. It holds real book data and is not a source of the build.
    (ui_copy / "src" / "data" / "local.json").write_text("{}", encoding="utf-8")
    (ui_copy / "src" / "main.tsx").write_bytes(b"export {};\r\n")  # a checkout on Windows
    assert page_hash(ui_copy, "--check").returncode == 0


def test_the_hash_script_without_a_built_page_tells_the_build_command(ui_copy):
    (ui_copy.parent / "mcp" / "beancount_mcp" / "webui" / "index.html").unlink()
    result = page_hash(ui_copy, "--write")
    assert result.returncode == 1 and "npm run build:page" in result.stderr
    assert page_hash(ui_copy, "--help").returncode == 2


def test_the_ci_checks_the_page_only_for_a_pull_request_from_a_release_branch():
    # Only the release builds and commits webui/ (spec #408, Q3; R3-Q6 of spec #336). So the job
    # ui runs --page only for a pull request from release/*, not for each pull request to main.
    workflow = (ROOT / ".github" / "workflows" / "tests.yml").read_text(encoding="utf-8")
    runs = [line.strip() for line in workflow.splitlines() if "tools/check.sh --part ui" in line]
    assert len(runs) == 1, runs
    run = runs[0]
    assert "--page" in run
    assert "startsWith(github.head_ref, 'release/')" in run
    assert "base_ref" not in run


# ------------------------------------------------------ the comparison with a fresh build ---
BUILD_SCRIPT = ROOT / "tools" / "check_page_build.mjs"


@pytest.fixture
def two_pages(tmp_path) -> tuple[Path, Path]:
    """A shipped page and a fresh build with the same files."""
    if not shutil.which("node"):
        pytest.skip("needs Node.js")
    shipped, built = tmp_path / "webui", tmp_path / "build"
    for page in (shipped, built):
        (page / "assets").mkdir(parents=True)
        (page / "index.html").write_text("<!doctype html>", encoding="utf-8")
        (page / "assets" / "index.js").write_bytes(b"export {};\n")
    # page-hash.mjs writes sources.sha256, not the build: the comparison leaves it out.
    (shipped / "sources.sha256").write_text("abc\n", encoding="utf-8")
    return shipped, built


def compare_pages(shipped: Path, built: Path) -> subprocess.CompletedProcess:
    return subprocess.run(
        ["node", str(BUILD_SCRIPT), "--compare", str(shipped), str(built)],
        capture_output=True, text=True)


def test_the_build_check_passes_when_the_shipped_page_is_the_build(two_pages):
    result = compare_pages(*two_pages)
    assert result.returncode == 0, result.stderr


def test_the_build_check_fails_on_one_changed_byte_and_names_the_file(two_pages):
    shipped, built = two_pages
    before = {p: p.read_bytes() for p in shipped.rglob("*") if p.is_file()}
    (built / "assets" / "index.js").write_bytes(b"export {}:\n")
    result = compare_pages(shipped, built)
    assert result.returncode == 1
    assert "assets/index.js (other bytes)" in result.stderr
    assert "npm --prefix plugin/ui run build:page" in result.stderr  # the message tells the repair
    # The comparison writes nothing into the shipped page.
    assert {p: p.read_bytes() for p in shipped.rglob("*") if p.is_file()} == before


def test_the_build_check_names_a_missing_and_an_extra_file(two_pages):
    shipped, built = two_pages
    (built / "LICENSES.txt").write_text("MIT\n", encoding="utf-8")
    (shipped / "assets" / "old.js").write_text("", encoding="utf-8")
    result = compare_pages(shipped, built)
    assert result.returncode == 1
    assert "LICENSES.txt (missing in webui/)" in result.stderr
    assert "assets/old.js (not in the fresh build)" in result.stderr


@pytest.fixture
def two_gzip_pages(two_pages) -> tuple[Path, Path]:
    """A shipped page and a fresh build with the same gzip file of the script (ticket #494)."""
    for page in two_pages:
        (page / "assets" / "index.js").unlink()
        (page / "assets" / "index.js.gz").write_bytes(gzip.compress(b"export {};\n" * 50, mtime=0))
    return two_pages


def test_the_build_check_passes_for_a_page_with_gzip_files(two_gzip_pages):
    result = compare_pages(*two_gzip_pages)
    assert result.returncode == 0, result.stderr


def test_the_build_check_fails_on_one_changed_byte_in_a_gzip_file_and_names_the_file(two_gzip_pages):
    shipped, built = two_gzip_pages
    packed = bytearray((shipped / "assets" / "index.js.gz").read_bytes())
    packed[len(packed) // 2] ^= 1  # one bit in the compressed data
    (shipped / "assets" / "index.js.gz").write_bytes(bytes(packed))
    result = compare_pages(shipped, built)
    assert result.returncode == 1
    assert "assets/index.js.gz (other bytes)" in result.stderr
    assert "npm --prefix plugin/ui run build:page" in result.stderr


def test_the_build_check_fails_on_a_gzip_file_of_another_computer(two_gzip_pages):
    """The same script with other gzip bytes fails too. The message tells the cause."""
    shipped, built = two_gzip_pages
    packed = bytearray((shipped / "assets" / "index.js.gz").read_bytes())
    packed[9] = 3 if packed[9] != 3 else 7  # the byte of the operating system in the header
    (shipped / "assets" / "index.js.gz").write_bytes(bytes(packed))
    result = compare_pages(shipped, built)
    assert result.returncode == 1
    assert "assets/index.js.gz (other bytes, the same content after unpacking" in result.stderr


def test_the_build_check_fails_for_plain_scripts_against_a_build_with_gzip_files(two_pages):
    """The page of release 0.4.0 against a build of this branch: the release must build again."""
    shipped, built = two_pages
    (built / "assets" / "index.js").unlink()
    (built / "assets" / "index.js.gz").write_bytes(gzip.compress(b"export {};\n", mtime=0))
    result = compare_pages(shipped, built)
    assert result.returncode == 1
    assert "assets/index.js (not in the fresh build)" in result.stderr
    assert "assets/index.js.gz (missing in webui/)" in result.stderr


def test_the_build_check_tells_its_usage():
    if not shutil.which("node"):
        pytest.skip("needs Node.js")
    result = subprocess.run(["node", str(BUILD_SCRIPT), "--help"], capture_output=True, text=True)
    assert result.returncode == 2 and "Usage" in result.stderr


def test_check_page_runs_the_build_check_after_the_hash_check():
    script = (ROOT / "tools" / "check.sh").read_text(encoding="utf-8")
    body = script.split("shipped_page() {", 1)[1].split("\n}\n", 1)[0]
    assert body.index("page-hash.mjs --check") < body.index("tools/check_page_build.mjs")
