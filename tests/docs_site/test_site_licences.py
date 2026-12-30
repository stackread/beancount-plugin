"""The licence notices of the docs site: LICENSES.txt, its link and the table of the packages."""

from __future__ import annotations

import json
import re

from built_site import ROOT, SOURCE, Site, SmallBuild, build_small_site
from test_docs import table_rows

SECTION = "Packages of the docs site"
RULE = "\n\n" + "-" * 78 + "\n\n"


def _entries(site: Site) -> dict[str, str]:
    """"name version" -> the text of the package in LICENSES.txt."""
    parts = (site.built / "LICENSES.txt").read_text(encoding="utf-8").split(RULE)[1:]
    return {part.splitlines()[0]: part for part in parts}


def _manifest(name: str) -> dict:
    return json.loads((SOURCE / "node_modules" / name / "package.json").read_text(encoding="utf-8"))


def _title(name: str) -> str:
    return f"{name} {_manifest(name)['version']}"


def test_licenses_txt_has_name_version_licence_and_notice_of_a_package(site) -> None:
    entries = _entries(site)
    elastic = "SEE LICENSE IN LICENSE.txt"
    assert entries[_title("@elastic/eui")].splitlines()[1] == f"Licence: {elastic}"
    assert "Elasticsearch B.V." in entries[_title("@elastic/eui")]
    assert entries[_title("@elastic/eui-docusaurus-theme")].splitlines()[1] == f"Licence: {elastic}"
    assert entries[_title("react")].splitlines()[1] == "Licence: MIT"
    # The notice of a text that more packages share is with the first one of them.
    text = "".join(entries.values())
    assert "Server\nSide Public License, v 1 and the Elastic License 2.0" in text
    assert "Copyright (c) Facebook, Inc. and its affiliates." in text


def test_licenses_txt_lists_the_packages_of_the_scripts_and_no_other_package(site) -> None:
    names = {title.rsplit(" ", 1)[0] for title in _entries(site)}
    scripts = site.scripts()
    # A text that only this package has -> the package. The build keeps the text of a string.
    in_scripts = {"Minified React error #": "react-dom", "euiCodeBlock__copyButton": "@elastic/eui",
                  "data-rh": "@slorber/react-helmet-async", "nprogress-busy": "nprogress"}
    for text, name in in_scripts.items():
        assert text in scripts, f"{text} is no longer a sign of {name}. Choose a different text."
        assert name in names, name
    # webpack joins the modules of these packages into other modules.
    assert {"@emotion/react", "clsx", "@docusaurus/theme-common"} <= names
    # The build uses these packages, and the browser gets no code of them. null-loader empties the
    # styles of infima.
    only_build = {"@docusaurus/plugin-client-redirects", "@docusaurus/plugin-sitemap", "@docusaurus/plugin-svgr",
                  "@elastic/eui-docusaurus-preset", "null-loader", "infima", "postcss", "webpack-dev-server"}
    for name in only_build:
        assert _manifest(name), name
    assert not only_build & names


def test_licenses_txt_names_infima_whose_styles_the_theme_copies(site) -> None:
    assert "--ifm-color-scheme" in site.scripts(), "The scripts have no styles of Infima. Remove COPIED_INTO."
    entries = _entries(site)
    entry = entries[f"infima, copied into {_title('@elastic/eui-docusaurus-theme')}"]
    assert entry.splitlines()[1] == "Licence: MIT"
    same = re.search(r"^The same text as for (.*)\.$", entry, re.M)
    notice = entries[same[1]] if same else entry
    assert "MIT License\n\nCopyright (c) Facebook, Inc. and its affiliates.\n\nPermission is hereby" in notice


def test_licenses_txt_names_docusaurus_whose_styles_the_search_copies(site) -> None:
    package = SOURCE / "node_modules/docusaurus-lunr-search"
    copyright_line = "Copyright (c) 2017-present, Facebook, Inc."
    for style in ("algolia.css", "styles.css"):
        header = (package / "src/theme/SearchBar" / style).read_text(encoding="utf-8")
        assert copyright_line in header, f"{style} is no copy of Docusaurus. Correct COPIED_INTO."
    entry = _entries(site)[f"docusaurus, copied into {_title('docusaurus-lunr-search')}"]
    assert entry.splitlines()[1] == "Licence: MIT"
    assert f"MIT License\n\n{copyright_line}\n\nPermission is hereby" in entry


def _package(name: str, licence: dict | None = None, **files: str) -> dict[str, str]:
    """A made-up package in the docs folder of a small site, as files for build_small_site.

    licence: the keys of its package.json that name the licence. The default is the MIT licence.
    """
    manifest = {"name": name, "version": "1.2.3", "main": "index.js",
                **({"license": "MIT"} if licence is None else licence)}
    return {f"node_modules/{name}/package.json": json.dumps(manifest),
            f"node_modules/{name}/index.js": f"export const text = 'code of {name}';\n",
            **{f"node_modules/{name}/{file.replace('_', '.')}": content for file, content in files.items()}}


def _small_site_with(tmp_path, packages: dict[str, dict[str, str]]) -> SmallBuild:
    imports = "".join(f"import {{ text as t{i} }} from '{name}';\n" for i, name in enumerate(packages))
    uses = "".join(f"{{t{i}}}\n\n" for i in range(len(packages)))
    files = {file: text for package in packages.values() for file, text in package.items()}
    return build_small_site(tmp_path, {"README.md": "# Home\n", "page.mdx": f"{imports}\n# Page\n\n{uses}", **files})


def test_a_new_package_gets_its_entry_without_a_change_by_hand(tmp_path) -> None:
    readme = "# In the readme\n\n## License\n\nCopyright (c) Readme\n\n## Links\n\nNo licence\n"
    small = _small_site_with(tmp_path, {
        "with-file": _package("with-file", LICENSE="Copyright (c) File\n"),
        "with-readme": _package("with-readme", README_md=readme),
        # The two old forms of the licence in a package.json.
        "old-list": _package("old-list", {"licenses": [{"type": "Apache-2.0", "url": "https://example.com/"}]},
                             LICENSE="Copyright (c) List\n"),
        "old-object": _package("old-object", {"license": {"type": "ISC"}}, LICENSE="Copyright (c) Object\n"),
    })
    assert small.returncode == 0, small.output
    entries = _entries(small)
    assert entries["with-file 1.2.3"] == "with-file 1.2.3\nLicence: MIT\n\nCopyright (c) File"
    assert entries["with-readme 1.2.3"].strip() == "with-readme 1.2.3\nLicence: MIT\n\nCopyright (c) Readme"
    assert entries["old-list 1.2.3"].strip() == "old-list 1.2.3\nLicence: Apache-2.0\n\nCopyright (c) List"
    assert entries["old-object 1.2.3"].strip() == "old-object 1.2.3\nLicence: ISC\n\nCopyright (c) Object"


def test_the_build_fails_for_a_package_without_a_licence_notice_or_name(tmp_path) -> None:
    small = _small_site_with(tmp_path, {
        "no-notice": _package("no-notice", README_md="# No notice\n\n## License\n\nMIT\n"),
        "no-name": _package("no-name", {}, LICENSE="Copyright (c) No name\n"),
    })
    assert small.returncode != 0, "The build must fail for a package without a licence notice"
    assert "the package no-notice 1.2.3 has no licence notice" in small.output, small.output
    assert "the package no-name 1.2.3 names no licence in its package.json" in small.output, small.output


def test_the_build_names_the_missing_notice_of_a_copied_project(tmp_path) -> None:
    notice = "plugins/notices/infima.txt"
    small = build_small_site(tmp_path, {"README.md": "# Home\n"}, without=(notice,))
    assert small.returncode != 0, "The build must fail for a copied project without a licence notice"
    title = f"infima, copied into {_title('@elastic/eui-docusaurus-theme')}"
    assert f"the package {title} has no licence notice" in small.output, small.output
    assert f"docs-site/{notice}" in small.output, small.output


def test_the_footer_of_each_page_links_to_licenses_txt(site) -> None:
    # The page of a redirect has no text and no footer.
    redirects = {site.built / old.strip("/") / "index.html" for old in site.redirects()}
    pages = sorted(set(site.built.rglob("*.html")) - redirects)
    assert len(pages) > len(site.pages()), "The error page 404.html is a page too"
    for page in pages:
        # The last footer is the one of the site. The text of a page has a footer of its own.
        footer = re.findall(r"<footer.*?</footer>", page.read_text(encoding="utf-8"), re.S)[-1]
        assert re.findall(r'href="([^"]*)"', footer) == ["/beancount-plugin/LICENSES.txt"], page


def _row(name: str) -> str:
    """The row of a package in the table, from its installed package.json."""
    manifest = _manifest(name)
    licence = manifest["license"].replace("SEE LICENSE IN LICENSE.txt", "Elastic License 2.0 or SSPL v1")
    repository = manifest["repository"]
    url = repository if isinstance(repository, str) else repository["url"]
    project = re.search(r"(?:github\.com[/:]|^github:|^)([\w.-]+/[\w.-]+?)(?:\.git)?(?:/|$)", url)
    assert project, f"{name}: no GitHub project in {url}"
    return f"| `{name}` | {licence} | <https://github.com/{project[1]}> |"


def test_the_third_party_list_has_a_row_for_each_direct_package() -> None:
    packages = json.loads((SOURCE / "package.json").read_text(encoding="utf-8"))["dependencies"]
    expected = {_row(name) for name in packages}
    rows = {f"| {' | '.join(cells)} |" for cells in table_rows(ROOT / "THIRD_PARTY_LICENSES.md", SECTION)}
    where = f"in the table '## {SECTION}' of THIRD_PARTY_LICENSES.md"
    gaps = [f"add this row {where}: {row}" for row in sorted(expected - rows)]
    gaps += [f"remove or correct this row {where}: {row}" for row in sorted(rows - expected)]
    assert not gaps, "\n".join(gaps)
