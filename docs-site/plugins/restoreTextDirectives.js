// Markdown plugin: change a directive such as `:assess` back into text (spec #597, P11).
//
// Reason: Docusaurus 3.10.2 reads `:assess` in the heading "# /beancount:assess" as a directive. It
// makes the text again only after it made the anchor. Then the anchor is "beancount", not
// "beancountassess" as on GitHub.
// Remove this file when tests/docs_site/ passes without it after an update of Docusaurus.

// `:name[text]` and `:name{key=value}` are real directives. They stay.
const isPlainText = (node) =>
  node.type === 'textDirective' &&
  node.children.length === 0 &&
  Object.keys(node.attributes ?? {}).length === 0;

function restore(node) {
  if (!node.children) return;
  node.children = node.children.map((child) =>
    isPlainText(child) ? { type: 'text', value: `:${child.name}` } : child,
  );
  node.children.forEach(restore);
}

module.exports = function restoreTextDirectives() {
  return restore;
};
