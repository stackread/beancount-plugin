"""File modes: only the user who runs the plugin can read its folders and files.

Each test starts with the umask 022, the default of many systems: without the plugin's own
modes, folders get 0755 and files 0644. The plugin makes each folder 0700 and each file 0600
(filemodes.py). At the start, the server also repairs the modes of earlier versions.

The modes of POSIX do not apply on Windows.
"""
from __future__ import annotations

import os
import stat
from pathlib import Path

import pytest

from beancount_mcp import filemodes, receipts
from beancount_mcp.ledger import LedgerError

pytestmark = pytest.mark.skipif(os.name == "nt", reason="POSIX file modes")


@pytest.fixture(autouse=True)
def umask_022():
    old = os.umask(0o022)
    yield
    os.umask(old)


def mode(path: Path) -> int:
    return stat.S_IMODE(os.lstat(path).st_mode)


def assert_private_tree(root: Path) -> None:
    """Each folder is 0700. No file gives a right to the group or to the others.

    A symbolic link has no mode of its own: the test leaves it out.
    """
    assert mode(root) == 0o700, root
    for folder, folders, files in os.walk(root):
        for name in folders + files:
            path = Path(folder) / name
            if path.is_symlink():
                continue
            if path.is_dir():
                assert mode(path) == 0o700, path
            else:
                assert mode(path) & 0o077 == 0, f"{path}: {oct(mode(path))}"


def test_a_new_book_and_its_git_history_are_private(server, isolated_home):
    server.create_book("Test", "EUR")
    book = isolated_home / ".beancount" / "main"
    assert mode(isolated_home / ".beancount") == 0o700
    assert mode(book / "main.beancount") == 0o600
    assert (book / ".git").is_dir()
    assert_private_tree(book)


def test_a_book_in_an_existing_folder_is_private(server, isolated_home):
    target = isolated_home / "books"
    target.mkdir(mode=0o755)
    server.create_book("Test", "EUR", path=str(target))
    assert_private_tree(target)


def test_a_write_to_the_book_is_private(book, isolated_home):
    result = book.open_accounts("2024-01-01 open Assets:Bank EUR")
    assert result.startswith("Committed"), result
    assert_private_tree(isolated_home / ".beancount" / "main")


def test_an_undo_keeps_the_book_private(book, isolated_home):
    root = isolated_home / ".beancount" / "main"
    result = book.open_accounts("2024-01-01 open Assets:Bank EUR")
    assert result.startswith("Committed"), result
    book._book().revert("HEAD")
    assert "Assets:Bank" not in (root / "main.beancount").read_text(encoding="utf-8")
    assert_private_tree(root)


def test_a_failed_undo_keeps_the_book_private(book, isolated_home, monkeypatch):
    root = isolated_home / ".beancount" / "main"
    result = book.open_accounts("2024-01-01 open Assets:Bank EUR")
    assert result.startswith("Committed"), result
    ledger = book._book()

    def refuse():
        raise LedgerError("not valid")

    monkeypatch.setattr(ledger, "validate", refuse)
    with pytest.raises(LedgerError, match="not valid"):
        ledger.revert("HEAD")
    assert_private_tree(root)


def test_the_settings_are_private(server, isolated_home):
    server.set_user_name("Ana")
    assert mode(isolated_home / ".beancount") == 0o700
    assert mode(isolated_home / ".beancount" / "config.json") == 0o600


def test_a_receipt_is_private(isolated_home):
    stored = receipts.store(None, b"%PDF-1.4 receipt", "application/pdf")
    assert mode(isolated_home / ".beancount" / "receipts") == 0o700
    assert mode(Path(stored["key"])) == 0o600


def test_the_working_state_is_private(server, isolated_home):
    target = isolated_home / "testbuch"
    server._create_demo_book(str(target))
    server.request_claude_task(kind="plan", text="Ich will in 2 Jahren schuldenfrei sein.")
    assert (target / ".plugin").is_dir()
    assert_private_tree(target)


def test_the_start_repairs_the_modes_of_earlier_versions(server, isolated_home, tmp_path):
    os.umask(0o077)  # the book of the test itself
    book = isolated_home / "elsewhere" / "book"
    server.create_book("Test", "EUR", path=str(book))
    os.umask(0o022)
    # The modes of an earlier version.
    for folder, folders, files in os.walk(book):
        os.chmod(folder, 0o755)
        for name in files:
            os.chmod(Path(folder) / name, 0o644)
    settings = isolated_home / ".beancount"
    os.chmod(settings, 0o755)
    os.chmod(settings / "config.json", 0o644)
    (settings / "receipts").mkdir(mode=0o755)
    (settings / "receipts" / "abc").write_bytes(b"receipt")
    os.chmod(settings / "receipts" / "abc", 0o644)
    # A link to a file outside: the repair does not follow it.
    outside = tmp_path / "outside.txt"
    outside.write_text("not of the plugin", encoding="utf-8")
    os.chmod(outside, 0o644)
    (book / "link").symlink_to(outside)

    server._make_files_private()

    assert_private_tree(settings)
    assert_private_tree(book)
    assert mode(settings / "config.json") == 0o600
    assert mode(book / "main.beancount") == 0o600
    assert mode(outside) == 0o644


def test_the_start_changes_no_folder_without_a_book(server, isolated_home):
    folder = isolated_home / "documents"
    folder.mkdir(mode=0o755)
    (folder / "letter.txt").write_text("text", encoding="utf-8")
    server.set_book_location(str(folder))
    server._make_files_private()
    assert mode(folder) == 0o755
    assert mode(folder / "letter.txt") == 0o644


def test_the_umask_only_takes_rights_away():
    os.umask(0o027)
    filemodes.private_umask()
    assert os.umask(0o022) == 0o077
    os.umask(0o277)
    filemodes.private_umask()
    assert os.umask(0o022) == 0o277
