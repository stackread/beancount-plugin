// The list of the icons of the page "Haushaltsbuch" (spec #455, Q11). The shipped page holds only
// the icon files that this module imports: the page build replaces the loader of each other icon
// of EUI (scripts/pageCuts.mjs). An icon outside the list shows as an empty area in the shipped
// page and writes a message with `console.error`. `npm run dev`, the catalog page and the tests
// keep all icons of EUI.
// EUI page (read December 2026, CR-15, IM-1): components/display/icons/ (the names of the icons,
// `onIconLoad`). The page does not tell how EUI loads an icon. The code of EUI 124 does
// (es/components/icon/icon.js): EUI loads the file of an icon with its own request when the icon
// shows first. `appendIconComponentCache` registers an icon before the first render, so EUI does
// not load it. The icons also show when the server gives no answer, for example in the error
// banner (spec #71, research P1).
//
// The list is the contract of the page: a spec that needs a new icon adds it here.
// To add an icon:
//   1. Find its file in node_modules/@elastic/eui/es/components/icon/icon_map.js. The name of an
//      icon and the name of its file can differ: `list` is the file `list_bullet`.
//   2. Import the file here and add the name to one of the two groups.
// Use one name for one file. src/app/bundledIcons.test.ts fails when the app code names an icon
// outside the list. `tools/check.sh --part ui --page-run` fails when a page of the shipped page
// shows one.
import { appendIconComponentCache } from '@elastic/eui/es/components/icon/icon';
import { icon as apps } from '@elastic/eui/es/components/icon/assets/apps';
import { icon as calendar } from '@elastic/eui/es/components/icon/assets/calendar';
import { icon as chartLine } from '@elastic/eui/es/components/icon/assets/chart_line';
import { icon as check } from '@elastic/eui/es/components/icon/assets/check';
import { icon as checkCircleFill } from '@elastic/eui/es/components/icon/assets/check_circle_fill';
import { icon as chevronLimitLeft } from '@elastic/eui/es/components/icon/assets/chevron_limit_left';
import { icon as chevronLimitRight } from '@elastic/eui/es/components/icon/assets/chevron_limit_right';
import { icon as chevronSingleDown } from '@elastic/eui/es/components/icon/assets/chevron_single_down';
import { icon as chevronSingleLeft } from '@elastic/eui/es/components/icon/assets/chevron_single_left';
import { icon as chevronSingleRight } from '@elastic/eui/es/components/icon/assets/chevron_single_right';
import { icon as clock } from '@elastic/eui/es/components/icon/assets/clock';
import { icon as comment } from '@elastic/eui/es/components/icon/assets/comment';
import { icon as contrast } from '@elastic/eui/es/components/icon/assets/contrast';
import { icon as copy } from '@elastic/eui/es/components/icon/assets/copy';
import { icon as cross } from '@elastic/eui/es/components/icon/assets/cross';
import { icon as documentation } from '@elastic/eui/es/components/icon/assets/documentation';
import { icon as documents } from '@elastic/eui/es/components/icon/assets/documents';
import { icon as dot } from '@elastic/eui/es/components/icon/assets/dot';
import { icon as ellipsis } from '@elastic/eui/es/components/icon/assets/ellipsis';
import { icon as empty } from '@elastic/eui/es/components/icon/assets/empty';
import { icon as errorFill } from '@elastic/eui/es/components/icon/assets/error_fill';
import { icon as external } from '@elastic/eui/es/components/icon/assets/external';
import { icon as eye } from '@elastic/eui/es/components/icon/assets/eye';
import { icon as flag } from '@elastic/eui/es/components/icon/assets/flag';
import { icon as gear } from '@elastic/eui/es/components/icon/assets/gear';
import { icon as globe } from '@elastic/eui/es/components/icon/assets/globe';
import { icon as info } from '@elastic/eui/es/components/icon/assets/info';
import { icon as inspect } from '@elastic/eui/es/components/icon/assets/inspect';
import { icon as list } from '@elastic/eui/es/components/icon/assets/list_bullet';
import { icon as magnify } from '@elastic/eui/es/components/icon/assets/magnify';
import { icon as minus } from '@elastic/eui/es/components/icon/assets/minus';
import { icon as minusCircle } from '@elastic/eui/es/components/icon/assets/minus_circle';
import { icon as money } from '@elastic/eui/es/components/icon/assets/money';
import { icon as moon } from '@elastic/eui/es/components/icon/assets/moon';
import { icon as payment } from '@elastic/eui/es/components/icon/assets/payment';
import { icon as question } from '@elastic/eui/es/components/icon/assets/question';
import { icon as returnIcon } from '@elastic/eui/es/components/icon/assets/return';
import { icon as sortable } from '@elastic/eui/es/components/icon/assets/sortable';
import { icon as sortDown } from '@elastic/eui/es/components/icon/assets/sort_down';
import { icon as sortLeft } from '@elastic/eui/es/components/icon/assets/sort_left';
import { icon as sortRight } from '@elastic/eui/es/components/icon/assets/sort_right';
import { icon as sortUp } from '@elastic/eui/es/components/icon/assets/sort_up';
import { icon as sparkles } from '@elastic/eui/es/components/icon/assets/sparkles';
import { icon as stopFill } from '@elastic/eui/es/components/icon/assets/stop_fill';
import { icon as sun } from '@elastic/eui/es/components/icon/assets/sun';
import { icon as tableOfContents } from '@elastic/eui/es/components/icon/assets/table_of_contents';
import { icon as user } from '@elastic/eui/es/components/icon/assets/user';
import { icon as visBarVertical } from '@elastic/eui/es/components/icon/assets/chart_bar_vertical';
import { icon as warning } from '@elastic/eui/es/components/icon/assets/warning';

/** The icon of the error banner and of the error state (E-15, E-16). */
export const ERROR_ICON = 'warning';

/** The icons that the app code names: `iconType`, `icon`, the `type` of `EuiIcon`. */
export const APP_ICONS = {
  calendar, chartLine, check, chevronSingleDown, chevronSingleRight, clock, comment, contrast, copy,
  documentation, documents, empty, eye, flag, gear, globe, info, inspect, list, minus, money, moon,
  payment, sortDown, sortLeft, sortRight, sortUp, sparkles, sun, tableOfContents, visBarVertical,
  warning,
};

/**
 * The icons that the EUI components of the app name themselves. The app code does not name them.
 * Each line names the components. EUI names more icons in the code of these components, for
 * states that the app does not use: plugin/ui/README.md, section "The icons of the page".
 */
export const EUI_ICONS = {
  apps, // EuiSideNav: the button of the menu on a small screen
  checkCircleFill, // EuiCallOut and EuiToast: the icon of the color success. EUI imports the file itself.
  chevronLimitLeft, // EuiPagination: first page
  chevronLimitRight, // EuiPagination: last page
  chevronSingleLeft, // EuiPagination: previous page. EuiContextMenu: back to the parent panel.
  cross, // close and clear: EuiFlyout, EuiConfirmModal, EuiToast, EuiCallOut, EuiFieldSearch, EuiComboBox, EuiSwitch
  dot, // EuiHealth
  ellipsis, // EuiBasicTable: the menu of the actions of a row
  errorFill, // EuiCallOut and EuiToast: the icon of the color danger. EUI imports the file itself.
  external, // EuiLink with `external` or `target="_blank"`
  magnify, // EuiFieldSearch and EuiSearchBar
  minusCircle, // EuiBasicTable: the message of a table with an error
  question, // EuiIconTip, and the tooltip of EuiTableHeaderCell
  return: returnIcon, // EuiSelectable and EuiComboBox: the hint of the Enter key at the active option
  sortable, // EuiTableHeaderCell: a column that can sort and does not sort now
  stopFill, // EuiCheckbox: the state "some rows selected" of a table
  user, // EuiCommentList: the avatar of a message without an icon
};

/** Each icon of the page, by the name that `EuiIcon` takes as `type`. */
export const BUNDLED_ICONS = { ...APP_ICONS, ...EUI_ICONS };

appendIconComponentCache(BUNDLED_ICONS);
