/**
 * SQL names the columns it reads. `SELECT *` and `SELECT t.*` pull every
 * column, including ones added later (blobs, secrets), and break when the
 * table changes. `COUNT(*)`, `EXISTS (SELECT * ...)`, a star from a table
 * function or subquery (`FROM jsonb_to_recordset(...)`), and SQL with CTEs
 * (`name AS (SELECT ...)`, whose columns the CTEs already name) pass.
 */

const STAR = /\bselect\s+(?:distinct\s+)?(?:\w+\.)?\*\s*(?:,|\bfrom\s+(?![\w.]*\s*\())/i;
const EXISTS_STAR = /\bexists\s*\(\s*select\s+(?:\w+\.)?\*/gi;
const CTE = /\b\w+\s+as\s*\(\s*(?:--[^\n]*\n\s*)*select\b/i;

const hasStar = text => !CTE.test(text) && STAR.test(text.replace(EXISTS_STAR, 'EXISTS (SELECT 1'));

module.exports = {
  meta: {
    type: 'suggestion',
    scope: 'code',
    offInTests: true,
    docs: { description: 'Select named columns, not *' },
    messages: { star: 'SELECT * reads every column, now and after every migration. Name the columns the caller uses.' },
    schema: [],
  },
  create(context) {
    const check = (node, text) => {
      if (hasStar(text)) context.report({ node, messageId: 'star' });
    };
    return {
      Literal(node) {
        if (typeof node.value === 'string') check(node, node.value);
      },
      TemplateLiteral(node) {
        check(node, node.quasis.map(quasi => quasi.value.cooked).join('?'));
      },
    };
  },
};
