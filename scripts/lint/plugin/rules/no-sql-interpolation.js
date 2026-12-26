/**
 * SQL text is never built from values: `SELECT ... WHERE id = ${id}` and
 * `'DELETE ... WHERE id = ' + id` are injection holes. Checked for an untagged
 * template literal or a string concatenation whose text starts like a SQL
 * statement and splices a value. Tagged templates (`sql\`...\``,
 * `prisma.$queryRaw\`...\``) bind their values and pass. So does composition:
 * constants and enum members (`${USERS_TABLE}`, `${Status.Active}`), quoting
 * and fragment helpers (`${quote(column)}`, `${whereSql()}`), names of SQL
 * fragments (`${whereClause}`, `${columns}`), placeholder lists
 * (`${ids.map(() => '?').join(',')}`), clauses joined with AND/OR, a
 * table or subquery right after FROM / JOIN, a tuple list right after VALUES, and a const whose value is one of these.
 */

const { UPPER_SNAKE, calleeName, staticString, findVariable } = require('../ast');

// Uppercase keywords are SQL; lowercase ones only with a clause English rarely has
const SQL_UPPER = /^\s*(?:SELECT\b[\s\S]*\bFROM\b|INSERT\s+INTO\b|UPDATE\s+\S+\s+SET\b|DELETE\s+FROM\b|MERGE\s+INTO\b)/;
const SQL_LOWER = /^\s*(?:select\b[\s\S]*\bfrom\b|insert\s+into\b|update\s+\S+\s+set\b|delete\s+from\b)[\s\S]*(?:\bwhere\b|\bvalues\s*\(|\bjoin\b|=)/i;
const isSql = text => SQL_UPPER.test(text) || SQL_LOWER.test(text);

const FRAGMENT = /(?:clause|where|condition|filter|fragment|sql|query|columns?|fields|placeholders?|order(?:By)?|groupBy|limit|offset|table(?:Name)?|schema|joins?|select(?:ion)?|projection|from|conflict)s?$/i;
const SQL_HELPER = /quote|escape|sanitiz|identifier|placeholder|format|sql/i;
const FRAGMENT_FUNCTION = /(?:Join|Where|Clause|Sql)$/;
const ENUM_KEY = /^_?[A-Z][A-Za-z0-9_]*$/;
// `ids.map(() => '?')`, `rows.map(() => '(?, ?)')`, `ids.map((_, i) => `$${i + 1}`)`: placeholders
const PLACEHOLDERS = /\.map\(\s*\(?[^)]*\)?\s*=>\s*(?:(['"`])[^'"`]*\?[^'"`]*\1|`[^`]*\$\$\{|'\$'\s*\+)|\bquote\w*\(/;

/** `conditions.join(' AND ')`: clauses composed with a boolean operator */
const isClauseJoin = node => calleeName(node.callee).endsWith('.join') && /^\s*(?:AND|OR)\s*$/i.test(staticString(node.arguments[0]) ?? '');

// The text before a table, a subquery, or a tuple list: `FROM ${table}`, `JOIN (${subquery})`, `VALUES ${tuples}`
const SOURCE_SLOT = /\b(?:FROM|JOIN)\s*\(?\s*$|\bVALUES\s*$/i;

function isSafeCall(node, context, seen) {
  const name = calleeName(node.callee);
  const joinsFragments = node.callee.type === 'MemberExpression' && node.callee.property.name === 'join' && isSafe(node.callee.object, context, seen);
  return SQL_HELPER.test(name) || FRAGMENT_FUNCTION.test(name) || isClauseJoin(node) || joinsFragments || PLACEHOLDERS.test(context.sourceCode.getText(node));
}

/** A const declared from a safe value: `const values = runs.map(() => '(?, ?)').join(', ')` */
function isSafeConst(node, context, seen) {
  const definition = findVariable(context.sourceCode.getScope(node), node.name)?.defs[0];
  const init = definition?.type === 'Variable' && definition.parent.kind === 'const' ? definition.node.init : null;
  return Boolean(init) && !seen.has(init) && isSafe(init, context, new Set([...seen, init]));
}

/** Whether a spliced value is composition rather than data */
function isSafe(node, context, seen = new Set()) {
  if (node.type === 'Literal') return true;
  if (node.type === 'Identifier') return UPPER_SNAKE.test(node.name) || FRAGMENT.test(node.name) || isSafeConst(node, context, seen);
  if (node.type === 'BinaryExpression') return isSafe(node.left, context, seen) && isSafe(node.right, context, seen);
  if (node.type === 'TemplateLiteral') return node.expressions.every(item => isSafe(item, context, seen));
  if (node.type === 'CallExpression') return isSafeCall(node, context, seen);
  if (node.type !== 'MemberExpression' || node.computed) return false;
  const isEnumMember = node.object.type === 'Identifier' && ENUM_KEY.test(node.object.name) && ENUM_KEY.test(node.property.name);
  return isEnumMember || UPPER_SNAKE.test(node.property.name) || FRAGMENT.test(node.property.name) || isSafe(node.object, context, seen);
}

/** The leaves of a `+` chain */
const concatParts = node => (node.type === 'BinaryExpression' && node.operator === '+' ? [...concatParts(node.left), ...concatParts(node.right)] : [node]);
function partText(part) {
  if (part.type === 'Literal') return String(part.value);
  return part.type === 'TemplateLiteral' ? part.quasis.map(quasi => quasi.value.cooked).join('?') : '?';
}

module.exports = {
  meta: {
    type: 'problem',
    scope: 'code',
    offInTests: true,
    docs: { description: 'No values interpolated into SQL text' },
    messages: { interpolated: "SQL built from `{{value}}` is an injection hole. Bind it: db.query('... WHERE id = $1', [id]), a tagged template (sql`...`, prisma.$queryRaw`...`), or the ORM's query builder." },
    schema: [],
  },
  create(context) {
    const report = (node, values, text) => {
      const value = values.find(item => !isSafe(item, context));
      if (value && isSql(text)) context.report({ node, messageId: 'interpolated', data: { value: context.sourceCode.getText(value).slice(0, 60) } });
    };
    return {
      TemplateLiteral(node) {
        if (node.parent.type === 'TaggedTemplateExpression') return;
        const spliced = node.expressions.filter((item, index) => !SOURCE_SLOT.test(node.quasis[index].value.cooked));
        report(node, spliced, node.quasis.map(quasi => quasi.value.cooked).join('?'));
      },
      BinaryExpression(node) {
        if (node.operator !== '+' || (node.parent.type === 'BinaryExpression' && node.parent.operator === '+')) return;
        const parts = concatParts(node);
        report(node, parts.filter(part => part.type !== 'Literal' && part.type !== 'TemplateLiteral'), parts.map(partText).join(''));
      },
    };
  },
};
