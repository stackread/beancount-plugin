"""File modes: only the user who runs the plugin can read its folders and files.

The plugin keeps money data: the book and its git history, the settings in
``~/.beancount``, receipts, reports and the working state (``.plugin/``). Other
users of the same computer must not read them.

- ``private_umask()`` makes each new folder ``0700`` and each new file ``0600``
  in this process. Each place that creates a file calls it first, and so does
  the start of the server. It never gives more rights than the umask before.
- ``repair(path)`` takes the rights of the group and of the others from a folder
  and from everything in it. The server calls it at the start for the folders of
  earlier versions, which had the default modes (often ``0755`` and ``0644``).
  A revert calls it too, because dulwich sets the mode of each file that it writes.

On Windows, the modes of POSIX do not apply. Both functions do nothing there.
"""
from __future__ import annotations

import os
import stat
from pathlib import Path

PRIVATE_UMASK = 0o077
"""The umask that takes all rights of the group and of the others."""


def private_umask() -> None:
    """Make each new folder 0700 and each new file 0600 in this process.

    The umask belongs to the process, so the setting stays. The new umask keeps
    each bit of the old one: it only takes rights away.
    """
    if os.name == "nt":
        return
    os.umask(os.umask(PRIVATE_UMASK) | PRIVATE_UMASK)


def repair(path: Path) -> None:
    """Take the rights of the group and of the others from ``path`` and its content.

    It follows no symbolic link and changes no link. A file that it cannot change
    (for example a file of another user) stays as it is: the repair never stops
    the start of the server.
    """
    if os.name == "nt":
        return
    if not _restrict(path):
        return
    for root, dirs, files in os.walk(path):  # os.walk follows no link to a folder
        for name in dirs + files:
            _restrict(Path(root) / name)


def _restrict(path: Path) -> bool:
    """Take the rights of the group and of the others from one entry. True for a folder."""
    try:
        mode = os.lstat(path).st_mode
    except OSError:
        return False
    if stat.S_ISLNK(mode):
        return False
    if mode & PRIVATE_UMASK:
        try:
            os.chmod(path, stat.S_IMODE(mode) & ~PRIVATE_UMASK)
        except OSError:
            pass
    return stat.S_ISDIR(mode)
