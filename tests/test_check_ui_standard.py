"""Adversarial tests for tools/check_ui_standard.py.

Each rule has cases that must fire and cases that must not fire. A change to the checker that
makes it silent on a "must fire" case, or noisy on a "must not fire" case, fails here.
"""

from __future__ import annotations

import importlib.util
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
_spec = importlib.util.spec_from_file_location("check_ui_standard", ROOT / "tools" / "check_ui_standard.py")
checker = importlib.util.module_from_spec(_spec)
assert _spec.loader is not None
sys.modules["check_ui_standard"] = checker
_spec.loader.exec_module(checker)


def _rules(tmp_path: Path, source: str, suffix: str = ".tsx") -> list[str]:
    path = tmp_path / f"sample{suffix}"
    path.write_text(source, encoding="utf-8")
    return [f.rule for f in checker.check_file(path, path.name)]


MUST_FIRE = [
    ("W-34", "<EuiButton fill>OK</EuiButton>"),
    ("V-10", "<EuiButton>Speichern</EuiButton>"),
    ("V-10", '<EuiConfirmModal confirmButtonText="Löschen" />'),
    ("W-33", "const t = 'Daten erfolgreich gespeichert';"),
    ("W-31", "const t = 'Bitte wählen Sie ein Konto';"),
    ("W-26", "const t = 'Ungültiges Datum';"),
    ("W-27", "const t = 'Regel disabled';"),
    ("E-7", "const t = 'Etwas ist schiefgelaufen';"),
    ("E-10", "const t = 'Leider fehlt die Datei';"),
    ("FL-2", "const t = 'Sind Sie sicher?';"),
    ("A-4", "<EuiLink>Mehr erfahren</EuiLink>"),
    ("L-9", "const t = 'Fertig!';"),
    ("L-1", "const t = 'Saldo am 1. Januar';"),
    ("L-1", "const t = 'Jan. 2026';"),
    ("L-20", "const t = 'Ausgaben, z. B. Miete';"),
    ("L-20", "const t = 'Import via CSV';"),
    ("F-14", "const f = new Intl.NumberFormat('de-AT', { style: 'currency' });"),
    ("F-14", "const s = value.toLocaleString('de-AT');"),
    ("F-2", "const t = 'Saldo -80 €';"),
    ("F-2", "const sign = v > 0 ? '+' : '-';"),
    ("AP-15", "const color = '#ff0000';"),
    ("P-3", "const label = 'Betrag *';"),
    ("S-8", '<EuiButton fill iconType="save">Regel speichern</EuiButton>'),
]

MUST_NOT_FIRE = [
    # A word inside a longer word, other months, other languages.
    "const t = 'Oktober';",
    "const t = 'January';",
    "const t = 'Bitterschokolade';",
    "const t = 'Erfolg der Woche';",
    # Code, not UI text.
    "if (a != b) { run(); }",
    "import { EuiButton } from '@elastic/eui';",
    "// Januar, OK, erfolgreich, #ff0000 in a comment",
    "/* Bitte nicht ändern! */",
    # Correct UI text.
    "<EuiButton fill>Regel speichern</EuiButton>",
    "const t = 'Saldo −80 €';",
    "const t = 'Jänner 2026';",
    "const t = 'zum Beispiel Miete';",
    "const color = euiTheme.colors.primary;",
    "const t = 'Betrag (optional)';",
    "const f = new Intl.DateTimeFormat('de-AT', { month: 'long' });",
    "const range = '2026-01-01';",
    "const sign = v < 0 ? '−' : '';",
    # Values for code: EUI colors, keys, CSS classes.
    '<EuiCallOut color="success" title="42 Buchungen übernommen" />',
    "const s = { level: 'success', label: 'Bezahlt' };",
    "const cls = 'is-disabled';",
]


@pytest.mark.parametrize("rule,source", MUST_FIRE)
def test_rule_fires(tmp_path: Path, rule: str, source: str) -> None:
    assert rule in _rules(tmp_path, source), f"{rule} must fire on: {source}"


@pytest.mark.parametrize("source", MUST_NOT_FIRE)
def test_rule_does_not_fire(tmp_path: Path, source: str) -> None:
    assert _rules(tmp_path, source) == [], f"no rule may fire on: {source}"


def test_inline_ignore(tmp_path: Path) -> None:
    source = "const c = '#ff0000'; // ui-standard-ignore: AP-15 logo color of the bank"
    assert _rules(tmp_path, source) == []


def test_python_docstrings_are_skipped(tmp_path: Path) -> None:
    source = '"""Bitte beachten: einfach erfolgreich!"""\n\ndef f():\n    """Januar."""\n    return 1\n'
    assert _rules(tmp_path, source, ".py") == []


def test_python_strings_are_checked(tmp_path: Path) -> None:
    source = 'LABEL = "Saldo am 1. Januar"  # Januar in a comment\n'
    assert _rules(tmp_path, source, ".py") == ["L-1"]


def test_python_markup_and_css_are_not_ui_text(tmp_path: Path) -> None:
    source = (
        'START = f"{year}-01-01"\n'
        'BUTTON = \'<button type="button" disabled>Ask your adviser</button>\'\n'
        'CSS = r"""\n.btn[disabled] { color: red; }\n.a { grid-column: 1 / -1; }\n"""\n'
    )
    assert _rules(tmp_path, source, ".py") == []


def test_python_markup_text_is_checked(tmp_path: Path) -> None:
    source = 'HTML = "<p>Saldo am 1. Januar</p>"\n'
    assert _rules(tmp_path, source, ".py") == ["L-1"]


def test_python_hex_colors_are_allowed(tmp_path: Path) -> None:
    assert _rules(tmp_path, 'ACCENT = "#0b64dd"\n', ".py") == []


def test_message_names_rule_and_repair(tmp_path: Path) -> None:
    path = tmp_path / "x.tsx"
    path.write_text("<EuiButton>OK</EuiButton>\n", encoding="utf-8")
    (finding,) = checker.check_file(path, "x.tsx")
    text = str(finding)
    assert text.startswith("x.tsx:1: W-34 ")
    assert " → " in text


def test_baseline_hides_known_findings(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    path = tmp_path / "x.tsx"
    path.write_text("const t = 'Fertig!';\n", encoding="utf-8")
    baseline = tmp_path / "baseline.txt"
    assert checker.main([str(path), "--baseline", str(baseline)]) == 1
    assert checker.main([str(path), "--baseline", str(baseline), "--write-baseline"]) == 0
    assert checker.main([str(path), "--baseline", str(baseline)]) == 0
    # A changed line is a new finding.
    path.write_text("const t = 'Fertig, los!';\n", encoding="utf-8")
    assert checker.main([str(path), "--baseline", str(baseline)]) == 1
    capsys.readouterr()


def test_usage_error_without_files() -> None:
    assert checker.main([]) == 2


def test_repository_has_no_new_findings() -> None:
    """The UI files in this branch must have no findings beyond the baseline."""
    assert checker.main(["--all"]) == 0


# --------------------------------------------------------------------------- headings (PG-16, PG-17)

HEADING_FINDINGS = [
    ("section title s outside a flyout",
     '<EuiTitle size="s">\n  <h2>Ausgaben</h2>\n</EuiTitle>\n', ["PG-16"]),
    ("page title l",
     '<EuiTitle size="l"><h1>Berichte</h1></EuiTitle>\n', ["PG-16"]),
    ("title m in a small flyout",
     '<EuiFlyout size="s" onClose={() => close()}>\n'
     '  <EuiFlyoutHeader>\n'
     '    <EuiTitle size="m"><h2>Details</h2></EuiTitle>\n'
     '  </EuiFlyoutHeader>\n'
     '</EuiFlyout>\n', ["PG-16"]),
    ("title s on the page next to a small flyout",
     '<EuiFlyout size="s" onClose={close}>\n'
     '  <EuiTitle size="s"><h2>Details</h2></EuiTitle>\n'
     '</EuiFlyout>\n'
     '<EuiTitle size="s"><h2>Ausgaben</h2></EuiTitle>\n', ["PG-16"]),
    ("empty prompt over several lines without titleSize",
     '<EuiEmptyPrompt\n'
     '  title={<h3>Keine Buchungen</h3>}\n'
     '  body={<p>Wähle einen anderen Zeitraum.</p>}\n'
     '/>\n', ["PG-17"]),
    ("title without size in a small flyout is m",
     '<EuiFlyout size="s" onClose={close}>\n  <EuiTitle><h2>Details</h2></EuiTitle>\n</EuiFlyout>\n',
     ["PG-16"]),
    ("apostrophe in JSX text of a prop does not hide the flyout size",
     '<EuiFlyout aria-label={<span>Gibt\'s</span>} size="m" onClose={close}>\n'
     '  <EuiTitle size="s"><h2>Details</h2></EuiTitle>\n'
     '</EuiFlyout>\n', ["PG-16"]),
    ("titleSize in a nested element is not the titleSize of the prompt",
     '<EuiEmptyPrompt title={<Heading titleSize="xs" />} />\n', ["PG-17"]),
]

NO_HEADING_FINDINGS = [
    ("section title m outside a flyout",
     '<EuiTitle size="m"><h2>Ausgaben</h2></EuiTitle>\n'),
    ("panel title xs and sub-heading xxs",
     '<EuiTitle size="xs"><h3>Saldo</h3></EuiTitle>\n<EuiTitle size="xxs"><h4>Konto</h4></EuiTitle>\n'),
    ("title s in a small flyout",
     '<EuiFlyout\n'
     '  type="push"\n'
     '  size="s"\n'
     '  onClose={close}\n'
     '>\n'
     '  <EuiFlyoutHeader>\n'
     '    <EuiTitle size="s"><h2>Details</h2></EuiTitle>\n'
     '  </EuiFlyoutHeader>\n'
     '</EuiFlyout>\n'),
    ("title m in a medium flyout",
     '<EuiFlyout size="m" onClose={close}>\n'
     '  <EuiFlyoutHeader>\n'
     '    <EuiTitle size="m"><h2>Details</h2></EuiTitle>\n'
     '  </EuiFlyoutHeader>\n'
     '</EuiFlyout>\n'),
    ("empty prompt of a full page",
     '<EuiPageTemplate.EmptyPrompt\n  title={<h2>Keine Buchungen</h2>}\n/>\n'),
    ("empty prompt with titleSize xs",
     '<EuiEmptyPrompt\n  titleSize="xs"\n  title={<h3>Keine Buchungen</h3>}\n/>\n'),
    ("size in a nested element is not the size of the flyout",
     '<EuiFlyout banner={<EuiCallOut size="s" title="Hinweis" />} size="m" onClose={close}>\n'
     '  <EuiTitle size="m"><h2>Details</h2></EuiTitle>\n'
     '</EuiFlyout>\n'),
    ("a size that is not a literal",
     '<EuiTitle size={compact ? "xs" : "m"}><h2>Ausgaben</h2></EuiTitle>\n'),
    ("apostrophe in JSX text of a prop does not hide titleSize",
     '<EuiEmptyPrompt\n  title={<h3>Gibt\'s nicht</h3>}\n  titleSize="xs"\n/>\n'),
    ("medium flyout inside a small flyout",
     '<EuiFlyout size="s" onClose={close}>\n'
     '  <EuiFlyout size="m" onClose={close}>\n'
     '    <EuiTitle size="m"><h2>Details</h2></EuiTitle>\n'
     '  </EuiFlyout>\n'
     '</EuiFlyout>\n'),
    ("resizable small flyout",
     '<EuiFlyoutResizable size="s" onClose={close}>\n'
     '  <EuiTitle size="s"><h2>Details</h2></EuiTitle>\n'
     '</EuiFlyoutResizable>\n'),
    ("props from a spread",
     '<EuiEmptyPrompt {...promptProps} />\n'),
    ("JSX in a template string",
     'const sample = `\n<EuiTitle size="s"><h2>Beispiel</h2></EuiTitle>\n`;\n'),
    ("a heading tag in a comment",
     '// <EuiTitle size="s"> was the old size\n/* <EuiEmptyPrompt /> */\n'),
]


@pytest.mark.parametrize("name,source,rules", HEADING_FINDINGS, ids=[c[0] for c in HEADING_FINDINGS])
def test_heading_rule_fires(tmp_path: Path, name: str, source: str, rules: list[str]) -> None:
    assert _rules(tmp_path, source) == rules, f"{rules} must fire: {name}"


@pytest.mark.parametrize("name,source", NO_HEADING_FINDINGS, ids=[c[0] for c in NO_HEADING_FINDINGS])
def test_heading_rule_does_not_fire(tmp_path: Path, name: str, source: str) -> None:
    assert _rules(tmp_path, source) == [], f"no rule may fire: {name}"


def test_heading_finding_names_line_rule_and_repair(tmp_path: Path) -> None:
    path = tmp_path / "x.tsx"
    path.write_text('const a = 1;\n<EuiTitle size="s">\n  <h2>Ausgaben</h2>\n</EuiTitle>\n',
                    encoding="utf-8")
    (finding,) = checker.check_file(path, "x.tsx")
    assert str(finding).startswith("x.tsx:2: PG-16 ")
    assert "Use `m` for a section heading or `xs` for a panel title" in finding.repair


def test_heading_ignore_on_a_line_of_the_element(tmp_path: Path) -> None:
    source = ('<EuiEmptyPrompt\n'
              '  title={<h2>Seite nicht gefunden</h2>} // ui-standard-ignore: PG-17 full page\n'
              '/>\n')
    assert _rules(tmp_path, source) == []
    assert _rules(tmp_path, '<EuiTitle size="l"> {/* ui-standard-ignore: PG-16 demo */}\n') == []


def test_heading_baseline_key_uses_the_whole_tag(tmp_path: Path) -> None:
    path = tmp_path / "x.tsx"
    path.write_text('<EuiEmptyPrompt\n  title={<h3>A</h3>}\n/>\n<EuiEmptyPrompt\n  title={<h3>B</h3>}\n/>\n',
                    encoding="utf-8")
    keys = {f.key() for f in checker.check_file(path, "x.tsx")}
    assert len(keys) == 2


def test_heading_ignore_does_not_hide_other_rules(tmp_path: Path) -> None:
    source = ('<EuiEmptyPrompt title="Fertig!"\n'
              '  body={<p>x</p>} // ui-standard-ignore: L-9 not here\n'
              '  titleSize="xs"\n/>\n')
    assert _rules(tmp_path, source) == ["L-9"]


# --- Markdown: only the fenced code blocks with the language "text" are UI text -------------------

MARKDOWN = """\
# A skill

Simply call the tool. Please do not kill the process! Januar.

```text
Für Januar fehlt der Zinssatz.

1. Bitte Werte speichern (empfohlen)
- 80 € pro Monat
```

```python
print("Januar!")
```

~~~text
Daten erfolgreich gespeichert
~~~
"""


def test_markdown_checks_only_the_text_blocks(tmp_path):
    path = tmp_path / "SKILL.md"
    path.write_text(MARKDOWN, encoding="utf-8")
    findings = [(f.line, f.rule) for f in checker.check_file(path, path.name)]
    # Line 6: "Januar". Line 8: "Bitte". Line 17: "erfolgreich". The prose, the python block and
    # the list marker "- 80 €" give no finding.
    assert findings == [(6, "L-1"), (8, "W-31"), (17, "W-33")]


def test_markdown_without_a_text_block_has_no_finding(tmp_path):
    assert _rules(tmp_path, "Simply execute it! Januar.\n\n```\nJanuar\n```\n", ".md") == []


def test_all_checks_the_skills_of_the_plugin():
    files = {p.relative_to(ROOT).as_posix() for p in checker._default_files()}
    assert "plugin/skills/debt-plan/SKILL.md" in files
    assert "plugin/skills/beancount-accounting/SKILL.md" in files


def test_all_checks_the_overrides_of_the_docs_site():
    files = {p.relative_to(ROOT).as_posix() for p in checker._default_files()}
    overrides = {p.relative_to(ROOT).as_posix() for p in (ROOT / "docs-site/src").rglob("*") if p.is_file()}
    assert "docs-site/src/theme/SearchBar/index.js" in overrides
    assert overrides <= files


def test_markdown_reads_an_indented_block_and_skips_a_block_with_a_different_language(tmp_path):
    source = (
        "1. A step:\n\n"
        "    ```text title=example\n    Saldo im Januar\n    ```\n\n"
        "```c++\nJanuar\n```\n\n"
        "```text\nDaten erfolgreich gespeichert\n```\n"
    )
    path = tmp_path / "guide.md"
    path.write_text(source, encoding="utf-8")
    assert [(f.line, f.rule) for f in checker.check_file(path, path.name)] == [(4, "L-1"), (12, "W-33")]


# --- IM-2: no custom CSS where EUI or Elastic Charts gives a component, a prop or a class ---------

IM2_MUST_FIRE = [
    "<EuiFlexItem style={{ minWidth: '16em' }}>",
    "<div style={{ display: 'grid' }}>",
    "<EuiPanel css={{ display: 'grid' }}>",
    "const layout = { display: 'grid' };",
    "import { css } from '@emotion/css';",
    "import { css, Global } from '@emotion/react';",
    '<div className="metric-card">',
    '<span className="eui-textNumber metric-card">',
    "<div className={`eui-yScroll ${focusRing}`}>",
    "<div className={cardClass}>",
    "import './page.css';",
    "import styles from './page.module.scss';",
    "import {\n  css,\n  Global,\n} from '@emotion/react';",
    "<span className={cx('eui-textNumber', styles.card)}>",
    "<span className={'eui-textNumber ' + extra}>",
    "<span className={classNames({ 'eui-textNumber': a, card: b })}>",
    "<EuiPanel style={x} /* ui-standard-ignore: IM-2 */>",
]

IM2_MUST_NOT_FIRE = [
    "<LineAnnotation style={{ line: { strokeWidth: 1 } }} />",
    "<RectAnnotation id='band' style={{ fill: euiTheme.colors.danger }} />",
    '<span className="eui-textNumber eui-textNoWrap">',
    "<EuiText className={align !== 'center' ? 'eui-textNoWrap' : undefined}>",
    "import darkStyles from '@elastic/charts/dist/theme_only_dark.css?inline';",
    "const style = getComputedStyle(element);",
    "const f = new Intl.NumberFormat('de-DE', { style: 'currency' });",
    "let style; style = computeStyle();",
    "function A({ style = {} }) { return null; }",
    "const html = '<div style=\"color: red\">';",
    "<LineAnnotation\n  id=\"a>b\"\n  style={{ line: { strokeWidth: 1 } }}\n/>",
]


def test_im2_reports_an_inline_style(tmp_path: Path) -> None:
    findings = [f for f in checker.check_file(_write(tmp_path, "<EuiFlexItem style={{ minWidth: '16em' }}>"), "a.tsx")]
    assert [(f.line, f.rule) for f in findings] == [(1, "IM-2")]
    assert findings[0].message == "Custom CSS."
    assert "ui-standard-ignore: IM-2 <kind a–e>: <reason>" in findings[0].repair


@pytest.mark.parametrize("source", IM2_MUST_FIRE)
def test_im2_fires(tmp_path: Path, source: str) -> None:
    assert "IM-2" in _rules(tmp_path, source), f"IM-2 must fire on: {source}"


@pytest.mark.parametrize("source", IM2_MUST_NOT_FIRE)
def test_im2_does_not_fire(tmp_path: Path, source: str) -> None:
    assert "IM-2" not in _rules(tmp_path, source), f"IM-2 may not fire on: {source}"


def test_im2_marker_accepts_the_finding(tmp_path: Path) -> None:
    source = "<EuiFlexItem style={{ minWidth: '16em' }}> {/* ui-standard-ignore: IM-2 c: title width */}"
    assert _rules(tmp_path, source) == []


def test_im2_style_on_a_chart_spec_over_more_lines(tmp_path: Path) -> None:
    source = (
        "<LineAnnotation\n"
        "  id={`year-${mark.year}`}\n"
        "  dataValues={[{ dataValue: 1, details: label }]}\n"
        "  style={{ line: { strokeWidth: 1 } }}\n"
        "  marker={<EuiText size=\"xs\" style={{ color: 'red' }}>x</EuiText>}\n"
        "/>\n"
    )
    findings = checker.check_file(_write(tmp_path, source), "a.tsx")
    # The style of the chart spec is the chart API; the style of the EuiText in it is custom CSS.
    assert [(f.line, f.rule) for f in findings if f.rule == "IM-2"] == [(5, "IM-2")]


def test_im2_skips_comments(tmp_path: Path) -> None:
    assert _rules(tmp_path, "// <div style={{ display: 'grid' }}>\n/* className=\"card\" */") == []


def test_im2_checks_only_code_files(tmp_path: Path) -> None:
    assert "IM-2" not in _rules(tmp_path, "html = '<div style=\"display: grid\">'", ".py")


def test_im2_has_no_baseline_entry() -> None:
    assert "IM-2" not in (ROOT / "tools" / "ui_standard_baseline.txt").read_text(encoding="utf-8")


def _write(tmp_path: Path, source: str) -> Path:
    path = tmp_path / "sample.tsx"
    path.write_text(source, encoding="utf-8")
    return path


# --------------------------------------------------------------------------- TB-13

TB13_MUST_FIRE = [
    "<EuiBasicTable items={rows} columns={columns} />",
    "<EuiBasicTable<Row>\n  items={rows}\n  columns={columns}\n/>",
    "<EuiTable tableLayout=\"auto\">\n  <EuiTableBody />\n</EuiTable>",
    "<EuiTable>",
    # A marker without the kind and the reason does not accept the finding.
    "<EuiBasicTable items={rows} /> {/* ui-standard-ignore: TB-13 */}",
    "<EuiBasicTable items={rows} /> {/* ui-standard-ignore: TB-13 other: a reason */}",
    # A pending marker names the issue that adds the toolbar.
    "<EuiTable /* ui-standard-ignore: TB-13 pending: a follow-up adds the toolbar */>",
    # A marker for a toolbar in a different file names the file and the reason.
    "<EuiTable /* ui-standard-ignore: TB-13 toolbar in a different file: one search for two tables */>",
    "<EuiTable /* ui-standard-ignore: TB-13 toolbar in ui/src/budget/OverviewPage.tsx */>",
    "<EuiTable /* ui-standard-ignore: TB-13 toolbar in ui/src/budget/OverviewPage.tsx: */>",
    # An import of a different name that holds "ListTable" is no import of ListTable.
    "import { ListTableProps } from './types';\n<EuiBasicTable items={rows} />",
]

TB13_MUST_NOT_FIRE = [
    "import { ListTable } from '../list/ListTable';\n<ListTable config={config} items={rows} />\n<EuiBasicTable items={sub} />",
    "import { TableToolbar, useTableSearch } from '../list/TableToolbar';\n<EuiTable>",
    "import {\n  TableCount,\n  TableToolbar,\n} from '../list/TableToolbar';\n<EuiBasicTable items={rows} />",
    "<EuiTableHeader>",
    "<EuiTableRow>",
    "<EuiBasicTableColumn />",
    "const columns: Array<EuiBasicTableColumn<Row>> = [];",
    "<EuiBasicTable items={rows} /> {/* ui-standard-ignore: TB-13 sub-table: the postings in a flyout */}",
    "<EuiTable /* ui-standard-ignore: TB-13 pending: #250 adds the toolbar */>",
    "<EuiTable /* ui-standard-ignore: TB-13 toolbar in ui/src/budget/OverviewPage.tsx: one search for two tables */>",
    "// <EuiBasicTable items={rows} />",
]


def test_tb13_reports_a_table_without_the_toolbar(tmp_path: Path) -> None:
    findings = checker.check_file(
        _write(tmp_path, "const a = 1;\n<EuiBasicTable items={rows} responsiveBreakpoint={false} />"), "a.tsx")
    assert [(f.line, f.rule) for f in findings] == [(2, "TB-13")]
    assert findings[0].message == "Table without the search toolbar."
    assert "ui-standard-ignore: TB-13 sub-table: <reason>" in findings[0].repair
    assert "ui-standard-ignore: TB-13 toolbar in <file>: <reason>" in findings[0].repair


@pytest.mark.parametrize("source", TB13_MUST_FIRE)
def test_tb13_fires(tmp_path: Path, source: str) -> None:
    assert "TB-13" in _rules(tmp_path, source), f"TB-13 must fire on: {source}"


@pytest.mark.parametrize("source", TB13_MUST_NOT_FIRE)
def test_tb13_does_not_fire(tmp_path: Path, source: str) -> None:
    assert "TB-13" not in _rules(tmp_path, source), f"TB-13 may not fire on: {source}"


def test_tb13_checks_only_tsx_and_jsx_files(tmp_path: Path) -> None:
    assert "TB-13" in _rules(tmp_path, "<EuiBasicTable items={rows} />", ".jsx")
    assert "TB-13" not in _rules(tmp_path, "const html = '<EuiBasicTable />';", ".ts")
    assert "TB-13" not in _rules(tmp_path, "html = '<EuiTable>'", ".py")


def test_tb13_has_no_baseline_entry() -> None:
    assert "TB-13" not in (ROOT / "tools" / "ui_standard_baseline.txt").read_text(encoding="utf-8")


# --------------------------------------------------------------------------- PG-24

PG24_MUST_FIRE = [
    "<EuiBasicTable items={rows} columns={columns} />",
    "<EuiInMemoryTable items={rows} columns={columns} />",
    "<EuiTable tableLayout=\"auto\">\n  <EuiTableBody />\n</EuiTable>",
    "<EuiBasicTable responsiveBreakpoint={true} items={rows} />",
    "<EuiBasicTable responsiveBreakpoint=\"m\" items={rows} />",
    # A spread does not show the value of the prop.
    "<EuiBasicTable {...props} />",
    # The prop of an element inside a prop value is not the prop of the table.
    "<EuiBasicTable\n  noItemsMessage={<Inner responsiveBreakpoint={false} />}\n  items={rows}\n/>",
]

PG24_MUST_NOT_FIRE = [
    "<EuiBasicTable items={rows} columns={columns} responsiveBreakpoint={false} />",
    "<EuiInMemoryTable responsiveBreakpoint={ false } items={rows} />",
    "<EuiTable tableLayout=\"auto\" scrollableInline responsiveBreakpoint={false}>",
    "<EuiTableRow>",
    "<EuiBasicTableColumn />",
    "const columns: Array<EuiBasicTableColumn<Row>> = [];",
    "// <EuiBasicTable items={rows} />",
    "const example = `<EuiBasicTable items={rows} />`;",
    "<EuiBasicTable items={rows} /> {/* ui-standard-ignore: PG-24 demo of the card view */}",
]


@pytest.mark.parametrize("source", PG24_MUST_FIRE)
def test_pg24_fires(tmp_path: Path, source: str) -> None:
    assert "PG-24" in _rules(tmp_path, source), f"PG-24 must fire on: {source}"


@pytest.mark.parametrize("source", PG24_MUST_NOT_FIRE)
def test_pg24_does_not_fire(tmp_path: Path, source: str) -> None:
    assert "PG-24" not in _rules(tmp_path, source), f"PG-24 may not fire on: {source}"


def test_pg24_reads_a_tag_across_many_lines(tmp_path: Path) -> None:
    with_prop = (
        "const a = 1;\n"
        "<EuiBasicTable<Row> /* ui-standard-ignore: TB-13 sub-table: the postings */\n"
        "  items={rows}\n"
        "  columns={columns}\n"
        "  onChange={({ page }) => setPage(page.index > 0 ? page.index : 0)}\n"
        "  responsiveBreakpoint={false}\n"
        "/>\n"
    )
    assert "PG-24" not in _rules(tmp_path, with_prop)
    without_prop = with_prop.replace("  responsiveBreakpoint={false}\n", "")
    findings = checker.check_file(_write(tmp_path, without_prop), "a.tsx")
    assert [(f.line, f.rule) for f in findings] == [(2, "PG-24")]
    assert findings[0].message == "Table without responsiveBreakpoint={false}."
    assert "responsiveBreakpoint={false}" in findings[0].repair


def test_pg24_checks_only_tsx_and_jsx_files(tmp_path: Path) -> None:
    assert "PG-24" in _rules(tmp_path, "<EuiBasicTable items={rows} />", ".jsx")
    assert "PG-24" not in _rules(tmp_path, "const html = '<EuiBasicTable />';", ".ts")


def test_pg24_has_no_baseline_entry() -> None:
    assert "PG-24" not in (ROOT / "tools" / "ui_standard_baseline.txt").read_text(encoding="utf-8")


# --------------------------------------------------------------------------- help rules (H-4, H-4a, H-5, H-17)

def _words(count: int) -> str:
    """A text with this number of words and one sentence end."""
    return " ".join(["Wort"] * count) + "."


def _help_rules(tmp_path: Path, source: str, rel: str = "ui/src/app/Sample.tsx") -> list[str]:
    path = tmp_path / Path(rel).name
    path.write_text(source, encoding="utf-8")
    return [f.rule for f in checker.check_file(path, rel)]


LONG = _words(40)
SHORT = _words(39)
THREE_SENTENCES = "Der Plan rechnet mit deinen Zahlen. Er ist keine Beratung. Prüf die Beträge."
TWO_SENTENCES = "Der Plan rechnet mit deinen Zahlen bis 31.12.2026. Prüf die Beträge über 1.234,56 €."

H5_MUST_FIRE = [
    f"const column = {{ name: 'Budget', help: '{LONG}' }};",
    f"const column = {{ tooltip: \"{LONG}\" }};",
    f"<EuiToolTip content=\"{LONG}\"><span>Budget</span></EuiToolTip>",
    f"<EuiIconTip type=\"question\" color=\"primary\" content={{'{LONG}'}} />",
    f"<EuiIconTip\n  type=\"question\"\n  color=\"primary\"\n  content={{\n    '{LONG}'\n  }}\n/>",
    f"export const TERMS = {{ budget: {{ term: 'Budget', definition: '{LONG}' }} }};",
    # Literals joined with "+", and a constant of the same file.
    f"const column = {{ help: '{_words(20)} ' +\n  '{_words(20)}' }};",
    f"const HELP =\n  '{LONG}';\nconst column = {{ help: HELP }};",
]

H5_MUST_NOT_FIRE = [
    f"const column = {{ name: 'Budget', help: '{SHORT}' }};",
    f"<EuiToolTip content=\"{SHORT}\"><span>Budget</span></EuiToolTip>",
    f"export const TERMS = {{ budget: {{ term: 'Budget', definition: '{SHORT}' }} }};",
    # Not a tooltip: a different key, the content of a different component, a comment.
    f"const page = {{ description: '{LONG}' }};",
    f"<EuiPopover content=\"{LONG}\" />",
    f"// help: '{LONG}'",
    f"const text = \"help: '{LONG}'\";",
    # A value that the checker cannot read.
    "const column = { help: tooltipText(TERMS.budget) };",
    "interface Column { help: string; tooltip?: string }",
    f"const column = {{ help: '{LONG}' }}; // ui-standard-ignore: H-5 the developer accepted this text",
]

H4A_MUST_FIRE = [
    '<span title="Saldo am Ende des Monats">Saldo</span>',
    "<td title={row.account}>{row.label}</td>",
    '<abbr title="Kontostand">KS</abbr>',
    '<EuiToken iconType="tokenFile" title={account} />',
    '<EuiIcon type="warning" title="Über dem Budget" />',
    "<EuiBadge color=\"hollow\" title={value}>{value}</EuiBadge>",
    '<div\n  className="eui-textTruncate"\n  title={name}\n>',
]

H4A_MUST_NOT_FIRE = [
    # The title prop of an EUI component is a heading.
    '<EuiCallOut title="42 Buchungen übernommen" iconType="check" />',
    "<EuiEmptyPrompt titleSize=\"xs\" title={<h2>Noch keine Buchungen</h2>} />",
    "<EuiDescriptionList listItems={[{ title: 'Betrag', description: '−64,37 €' }]} />",
    '<TimeChart title="Ausgaben in € je Monat, 2026" />',
    # No attribute of an element: a variable, a key, the text of a string, a comment.
    "const title = 'Saldo';",
    "const item = { title: 'Betrag' };",
    "const html = '<span title=\"Saldo\">';",
    '// <span title="Saldo">',
    # The title of an iframe is its accessible name.
    '<iframe title="Bericht" src={url} />',
    '<span title="Saldo">Saldo</span> {/* ui-standard-ignore: H-4a demo of the browser tooltip */}',
    "<span\n  title={\n    row.account // ui-standard-ignore: H-4a demo of the browser tooltip\n  }\n/>",
]

H4_MUST_FIRE = [
    "<EuiTableHeaderCell tooltipProps={{ content: 'Budget: der Betrag.' }}>Budget</EuiTableHeaderCell>",
    "const column = { name: 'Budget', nameTooltip: { content: 'Budget: der Betrag.' } };",
    # The question-mark icon without the primary color. It is also the default icon.
    '<EuiIconTip type="question" content="Budget: der Betrag." />',
    '<EuiIconTip type="question" color="subdued" content="Budget: der Betrag." />',
    '<EuiIconTip\n  type={"question"}\n  content="Budget: der Betrag."\n/>',
    '<EuiIconTip content="Budget: der Betrag." />',
    # A call of helpTooltip() at one place does not free a different place of the file.
    "<EuiTableHeaderCell tooltipProps={helpTooltip('Budget', help, false)}>Budget</EuiTableHeaderCell>\n"
    "<EuiTableHeaderCell tooltipProps={{ content: 'Saldo: der Stand.' }}>Saldo</EuiTableHeaderCell>",
    "const a = { name: 'Budget', nameTooltip: helpTooltip('Budget', help, true) };\n"
    "const b = { name: 'Art', nameTooltip: { content: 'Art: die Art.' } };",
]

H4_MUST_NOT_FIRE = [
    # The result of helpTooltip(), also behind a function of the file and in a spread.
    "<EuiTableHeaderCell tooltipProps={helpTooltip('Budget', help, false)}>Budget</EuiTableHeaderCell>",
    "const termHelp = (term: Term) => helpTooltip(term.term, tooltipText(term), false);\n"
    "const termColumn = (term: Term) => ({ name: term.term, nameTooltip: termHelp(term) });",
    "<EuiTableHeaderCell tooltipProps={{ ...helpTooltip(name, help, false), tooltipProps: { repositionOnScroll: true } }} />",
    "<EuiTableHeaderCell\n  tooltipProps={\n    column.help === undefined\n      ? undefined\n"
    "      : helpTooltip(column.name, column.help, false)\n  }\n>",
    "<EuiTableHeaderCell tooltipProps={undefined} />",
    # A marker on a line of the value.
    "const column = {\n  nameTooltip: {\n    content: help, // ui-standard-ignore: H-4 demo of a help icon by hand\n  },\n};",
    # A read and a type are no help icon.
    "interface Row { nameTooltip?: string }\nconst text = row.nameTooltip;",
    "// tooltipProps={{ content: 'Budget' }}",
    '<EuiIconTip type="question" color="primary" content="Budget: der Betrag." />',
    '<EuiIconTip type="comment" color="subdued" content={cell.note} />',
    "<EuiIconTip {...props} />",
    "<EuiIconTip type={icon} content={text} />",
    "const row = { nameTooltip: row.account }; // ui-standard-ignore: H-4 the tooltip of a row name",
    '<EuiIconTip\n  type="question" // ui-standard-ignore: H-4 demo of the default color\n  content="Budget."\n/>',
]

H17_MUST_FIRE = [
    f'<EuiFormRow label="Ziel" helpText="{THREE_SENTENCES}">',
    f"<EuiFormRow label=\"Ziel\" helpText={{'{THREE_SENTENCES}'}} fullWidth>",
    f"const field = {{ label: 'Ziel', helpText: '{THREE_SENTENCES}' }};",
    f"const PLAN_LIMIT =\n  '{THREE_SENTENCES}';\n<EuiFormRow label=\"Ziel\" helpText={{PLAN_LIMIT}} fullWidth>",
]

H17_MUST_NOT_FIRE = [
    f'<EuiFormRow label="Ziel" helpText="{TWO_SENTENCES}">',
    f"const PLAN_LIMIT = '{TWO_SENTENCES}';\n<EuiFormRow label=\"Ziel\" helpText={{PLAN_LIMIT}} fullWidth>",
    # The period of a day is no sentence end.
    '<EuiFormRow helpText="Der Plan beginnt am 1. Jänner und endet am 31. Dezember. Prüf die Beträge.">',
    # Not a hint text, and a value that the checker cannot read.
    f"const page = {{ description: '{THREE_SENTENCES}' }};",
    "<EuiFormRow helpText={hint(field)}>",
    f"// helpText=\"{THREE_SENTENCES}\"",
    f'<EuiFormRow helpText="{THREE_SENTENCES}"> {{/* ui-standard-ignore: H-17 the legal text of the plan */}}',
]


@pytest.mark.parametrize("source", H5_MUST_FIRE)
def test_h5_fires(tmp_path: Path, source: str) -> None:
    assert _help_rules(tmp_path, source) == ["H-5"], f"H-5 must fire on: {source}"


@pytest.mark.parametrize("source", H5_MUST_NOT_FIRE)
def test_h5_does_not_fire(tmp_path: Path, source: str) -> None:
    assert _help_rules(tmp_path, source) == [], f"no rule may fire on: {source}"


def test_h5_reads_the_definitions_of_the_terms_module(tmp_path: Path) -> None:
    source = f"export const TERMS = {{\n  budget: {{\n    term: 'Budget',\n    definition: '{LONG}',\n  }},\n}};\n"
    path = tmp_path / "terms.ts"
    path.write_text(source, encoding="utf-8")
    (finding,) = checker.check_file(path, "ui/src/help/terms.ts")
    assert str(finding).startswith("ui/src/help/terms.ts:4: H-5 Tooltip text with 40 words. → ")
    assert "fewer than 40 words" in finding.repair


@pytest.mark.parametrize("source", H4A_MUST_FIRE)
def test_h4a_fires(tmp_path: Path, source: str) -> None:
    assert _help_rules(tmp_path, source) == ["H-4a"], f"H-4a must fire on: {source}"


@pytest.mark.parametrize("source", H4A_MUST_NOT_FIRE)
def test_h4a_does_not_fire(tmp_path: Path, source: str) -> None:
    assert _help_rules(tmp_path, source) == [], f"no rule may fire on: {source}"


def test_h4a_title_of_a_callout_is_a_heading(tmp_path: Path) -> None:
    source = '<EuiCallOut\n  color="warning"\n  title="Das Buch ist 12 Tage alt"\n  iconType="warning"\n/>\n'
    assert _help_rules(tmp_path, source) == []
    assert _help_rules(tmp_path, source.replace("EuiCallOut", "span")) == ["H-4a"]


def test_h4a_finding_names_line_rule_and_repair(tmp_path: Path) -> None:
    path = tmp_path / "x.tsx"
    path.write_text('<span\n  title="Saldo"\n>\n', encoding="utf-8")
    (finding,) = checker.check_file(path, "x.tsx")
    assert str(finding).startswith("x.tsx:2: H-4a HTML title attribute on <span>. → Use EuiToolTip")


def test_h4a_checks_only_tsx_and_jsx_files(tmp_path: Path) -> None:
    assert _help_rules(tmp_path, '<span title="Saldo">Saldo</span>', "ui/src/app/sample.jsx") == ["H-4a"]
    assert _help_rules(tmp_path, "const ok = a <b title = c;", "ui/src/app/sample.ts") == []
    assert _rules(tmp_path, 'HTML = "<span title=\\"Saldo\\">Saldo</span>"\n', ".py") == []


@pytest.mark.parametrize("source", H4_MUST_FIRE)
def test_h4_fires(tmp_path: Path, source: str) -> None:
    assert _help_rules(tmp_path, source) == ["H-4"], f"H-4 must fire on: {source}"


@pytest.mark.parametrize("source", H4_MUST_NOT_FIRE)
def test_h4_does_not_fire(tmp_path: Path, source: str) -> None:
    assert _help_rules(tmp_path, source) == [], f"no rule may fire on: {source}"


def test_h4_allows_the_files_of_the_shared_helper(tmp_path: Path) -> None:
    source = "const base = { nameTooltip: { content: help, iconProps: { color: 'primary' } } };"
    assert _help_rules(tmp_path, source, "ui/src/app/Sample.tsx") == ["H-4"]
    assert _help_rules(tmp_path, source, "ui/src/list/columns.tsx") == []
    assert _help_rules(tmp_path, source, "ui/src/help/TermsLegend.tsx") == []
    # The data of a test is no help icon of a page.
    assert _help_rules(tmp_path, source, "ui/src/app/Sample.test.tsx") == []
    # The color of the icon counts in each file.
    icon = '<EuiIconTip type="question" content="Budget." />'
    assert _help_rules(tmp_path, icon, "ui/src/help/TermsLegend.tsx") == ["H-4"]


@pytest.mark.parametrize("source", H17_MUST_FIRE)
def test_h17_fires(tmp_path: Path, source: str) -> None:
    assert _help_rules(tmp_path, source) == ["H-17"], f"H-17 must fire on: {source}"


@pytest.mark.parametrize("source", H17_MUST_NOT_FIRE)
def test_h17_does_not_fire(tmp_path: Path, source: str) -> None:
    assert _help_rules(tmp_path, source) == [], f"no rule may fire on: {source}"


def test_help_marker_stops_only_its_rule(tmp_path: Path) -> None:
    source = '<span title="Saldo">Fertig!</span> {/* ui-standard-ignore: H-4a demo of the browser tooltip */}'
    assert _help_rules(tmp_path, source) == ["L-9"]
    # The marker of H-4 does not stop a finding of H-4a.
    source = '<span title="Saldo">Saldo</span> {/* ui-standard-ignore: H-4 demo */}'
    assert _help_rules(tmp_path, source) == ["H-4a"]


def test_help_rules_have_no_baseline_entry() -> None:
    baseline = (ROOT / "tools" / "ui_standard_baseline.txt").read_text(encoding="utf-8")
    for rule in ("H-4", "H-4a", "H-5", "H-17"):
        assert f"|{rule}|" not in baseline
