/**
 * CSS written in JS gets the stylesheet rules: the body of a styled-components
 * or emotion template (styled.div``, styled(X)``, css``, createGlobalStyle``,
 * keyframes``) runs through the same CSS file rules as a .scss file. An
 * interpolation in a value reads as a variable; one standing alone (a mixin) as nothing.
 * The file-wide checks (reduced motion, focus) count an answer in any template of the file.
 */

const { lintCss } = require('../../file-rules/css');
const { rootName } = require('../ast');

// Stories are demo scaffolding, as config.js treats them for inline styles
const STORIES = /\.stor(?:y|ies)\.[jt]sx?$/;
const CSS_TAGS = new Set(['css', 'createGlobalStyle', 'injectGlobal', 'keyframes']);

function isCssTag(tag) {
  if (tag.type === 'Identifier') return CSS_TAGS.has(tag.name);
  const base = tag.type === 'CallExpression' ? tag.callee : tag;
  return rootName(base) === 'styled' || (base.type === 'MemberExpression' && isCssTag(base.object));
}

/** The template's CSS, each interpolation replaced by a variable in a value or by nothing elsewhere; lines kept */
function cssOf(quasi) {
  return quasi.quasis.map((element, index) => {
    if (element.tail) return element.value.raw;
    const lastStatement = element.value.raw.split(/[;{}\n]/).pop();
    const skippedLines = quasi.quasis[index + 1].loc.start.line - element.loc.end.line;
    return element.value.raw + (lastStatement.includes(':') ? 'var(--interpolated)' : '') + '\n'.repeat(skippedLines);
  }).join('');
}

module.exports = {
  meta: {
    type: 'suggestion',
    scope: 'code',
    docs: { description: 'CSS-in-JS templates follow the CSS file rules' },
    messages: { css: '[{{rule}}] {{message}}' },
    schema: [],
  },
  create(context) {
    if (STORIES.test(context.filename)) return {};
    const fileText = context.sourceCode.getText();
    const answeredElsewhere = ({ ruleId }) => (ruleId === 'css/reduced-motion' && fileText.includes('prefers-reduced-motion'))
      || (ruleId === 'css/focus-outline' && /:focus-(?:visible|within)/.test(fileText));
    return {
      TaggedTemplateExpression(node) {
        if (!isCssTag(node.tag)) return;
        const startLine = node.quasi.loc.start.line;
        for (const { ruleId, line, message } of lintCss(cssOf(node.quasi)).filter(found => !answeredElsewhere(found))) {
          const loc = { line: startLine + line - 1, column: 0 };
          context.report({ loc, messageId: 'css', data: { rule: ruleId, message } });
        }
      },
    };
  },
};
