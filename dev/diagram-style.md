<!-- diagram-design-profile
name: Beancount plugin
slug: beancount-plugin
source-url: none
created: 2026-12-30
updated: 2026-12-30
notes: Colours of Elastic UI (EUI), theme Borealis. This file is in the repository, not in the home folder.
-->
# Style Guide

This file is the effective style guide for each diagram of this repository, in the developer docs and in the user
docs. It is a complete profile of the plugin `diagram-design`
([Set up](README.md#set-up)). It is a changed copy of the style guide of the plugin
([licence](../THIRD_PARTY_LICENSES.md#adapted-texts)).

- Read this file in place of `references/style-guide.md` of the plugin. Skip the first-time setup of the plugin and
  the search for a profile. Do not ask the developer for a style.
- Where a different file of the plugin gives a size, a font, a colour or a page layout, this file wins. The rules of
  the plugin for connectors, for the 4 px grid and for each type of diagram apply.
- The pictures use the light mode. The values for the dark mode are here only because a profile needs them.

## The picture

| Reader | Canvas | Source | PNG |
| --- | --- | --- | --- |
| Developer docs, on GitHub | At most 880 px wide | `dev/<name>.html` | `dev/<name>.png` |
| User docs, on the docs site | At most 680 px wide | `dev/<name>.html` | `docs/images/<name>.png` |

The text column of the docs site has 738 px in a window of 1280 px. In a window of 1440 px, it has 818 px. The two
values are measured on 2026-12-30. The site shows a picture at the full width of this column. So in these windows, a
text is not smaller than in the source.

- **Only the diagram is in the picture.** Write the title, the explanation and each table into the text of the page.
  A legend is in the picture, below the boxes, when the picture has more than one type of box or arrow. It has no title. A line in
  `rule` separates it from the boxes. It names the meaning of each dashed arrow.
- **A name has 16 px. Each other text has at least 13 px.** These sizes replace the type sizes of the plugin.
- **A diagram has at most 9 boxes.** When a diagram does not fit, make two or more diagrams. A smaller text is not a
  solution.
- **The source has one `<svg>`** with `width`, `height` and `viewBox="0 0 <width> <height>"` with the same numbers. Use
  no CSS width, no `min-width` and no scale: 1 px in the source is 1 px in the picture. Leave out the heading, the
  cards, the footer and the scroll container of the templates of the plugin.
- Keep 16 px between the content and the edge of the canvas.
- **A box has a name in plain words, and its path or command below it.** Example: "Release script", then
  `tools/release.py`. When the path is the only name, it is the name of the box. A box has at most one more line, in the
  style of the second line.
- **A label above a horizontal arrow needs space.** Make the gap between the boxes as wide as the label plus 24 px. This
  replaces the table of gaps of the plugin. An arrow ends at the border of the box, not below it.
- **Leave out these parts of the plugin:** the tag for the type in a box, the commit in the eyebrow and the list of claims.
- The colour is never the only sign for a meaning. Add a word, a line type or an entry in the legend.
- The PNG can have another name or folder than the source, for example for a page of the user docs. Then write this
  line into the `<head>` of the source. The render command and the check read it:

  ```html
  <meta name="diagram-png" content="../docs/images/<name>.png">
  ```

Write the PNG with this command. It has 2 pixels for each px:

```bash
node tools/render_diagram.mjs dev/<name>.html
```

Do not use the export commands of the plugin. Its script `verify_geometry.py` fits this style: use it to find a line
that crosses a box or a label. For a test, the source can be outside `dev/`: the PNG goes beside it.

Check the size of the canvas, of the text and of the PNG with this command:

```bash
python3 tools/check_diagrams.py dev/<name>.html
```

On the page, the picture links to its own file, so that a reader on a phone can enlarge it. The text for screen readers
tells what the diagram shows:

```markdown
[![<what the diagram shows>](<name>.png)](<name>.png)
```

## Tokens

### Semantic roles

The values are the colours of the EUI theme Borealis (`@elastic/eui-theme-borealis`, installed in `ui`).

| Role | Purpose | Token of EUI | Light | Dark |
|---|---|---|---|---|
| `paper` | Background of the picture | `backgroundBaseSubdued` | `#F6F9FC` | `#0B1628` |
| `paper-2` | Normal box, frame of a group | `backgroundBasePlain` | `#FFFFFF` | `#111C2C` |
| `ink` | Names | `textHeading` | `#111C2C` | `#E3E8F2` |
| `ink-strong` | Not used: no box is filled with `accent` | `textInk` | `#07101F` | `#07101F` |
| `muted` | Second text, border of a box, arrows | `textSubdued` | `#516381` | `#98A8C3` |
| `soft` | Labels of arrows and groups | `textSubdued` | `#516381` | `#98A8C3` |
| `rule` | Thin separator | `borderBaseSubdued` | `#E3E8F2` | `#2B394F` |
| `rule-solid` | Border of a group | `borderBasePlain` | `#CAD3E2` | `#485975` |
| `accent` | Border and arrow of the focus, at most 2 elements | `primary` | `#0B64DD` | `#61A2FF` |
| `accent-tint` | Fill of the box in focus | `backgroundBasePrimary` | `#F1F6FF` | `#0A2342` |
| `link` | A call over HTTP or to an external system | `textPrimary` | `#1750BA` | `#61A2FF` |

The box for data has one more colour: `backgroundLightText`, `#E3E8F2` in light and `#2B394F` in dark.

### Contrast contract

Text needs 4.5:1 against its own background. Lines, arrows and borders with a meaning need 3:1. The contrast checker of
the plugin measures the table against `paper`. The developer docs have the
[command](README.md#diagrams). Three more rules:

- **Do not fill a box with `accent`.** Use the fill `accent-tint` and the border `accent`. The plugin fills a box with
  85 % of `accent`, and white text on it has only 4.19:1.
- **Write no text in `accent` on the box for data.** It has only 4.40:1. `ink` (13.94:1), `muted` (4.95:1) and `link`
  (5.91:1) pass.
- **Do not use the opacity of a colour for a text.**

### Series palette

There is none. One series colour of the plugin fails the contrast check, and the series colours are not colours of EUI.
Do not take the missing table from the plugin. Do not draw a diagram that needs series colours.

## Typography

| Role | Family | Size | Weight | Usage |
|---|---|---|---|---|
| `title` | Inter | 16px | 600 | Not in the picture: the page has the title |
| `node-name` | Inter | 16px | 600 | Name of a box |
| `sublabel` | Inter | 13px | 400 | Second line of a box |
| `eyebrow` | Inter | 13px | 600 | Name of a group |
| `arrow-label` | Inter | 13px | 500 | Label of an arrow, legend |
| `callout` | Inter | 13px | 400 | Note |

- **Inter** is for all text, as in the app.
- **Roboto Mono** is only for commands, paths and code: 13px, weight 400 or 500.
- Write each text in sentence case. Use no capitals for a whole word, no letter spacing, no italic and no serif font.
  This also applies to the labels of arrows and groups.

### Font stack

```css
font-family: Inter, system-ui, sans-serif;
font-family: 'Roboto Mono', ui-monospace, monospace;
```

### Font source

Font source: `system`

The source has no font `<link>`, no `@import` and no `@font-face`. The render command adds both fonts from
the npm packages `@fontsource/inter` and `@fontsource/roboto-mono`, which `npm ci` in `ui` installs. So a render needs
no network, and each computer draws the same letters. The command fails when a letter has a different font. Example:
Roboto Mono has no "→", but Inter has it.

**Width budget.** Calculate 0.60em for each character of Inter and 0.62em for each character of Roboto Mono. Add at
least 12 px on each side of the text in a box.

## Stroke, radius, spacing

| Token | Value | Use |
|---|---|---|
| `stroke-thin` | `1` | Border of a group, separator |
| `stroke-default` | `1.2` | Border of a box |
| `stroke-strong` | `1.6` | Arrow, border of the box in focus |
| `radius-sm` | `4` | Sample in the legend |
| `radius-md` | `6` | Box |
| `radius-lg` | `8` | Frame of a group, corner of an arrow |
| `grid` | `4` | Each position, size and gap of a box is divisible by 4 |

An arrow in `link` always has the label "HTTP" or the name of the external system. It does not count as focus.

A request has a solid arrow. An answer, or a step that is optional, has a dashed arrow (`5 4`).

## Node type → treatment

| Type | Fill | Stroke |
|---|---|---|
| `focal` (at most 2 with the arrows) | `accent-tint` | `accent` |
| `backend`, each normal box | `paper-2` | `muted` |
| `store`, `input`: data, files, the person | the box for data | `muted` |
| `external`, with its type in the second line | `paper` | `muted` |
| `optional` | `paper-2` | `muted` dashed `4 3` |
| `optional` and `focal`: an optional step in focus | `accent-tint` | `accent` dashed `4 3` |
| `security` | `paper-2` | `muted` dashed `4 4`, with a label that names the boundary |
