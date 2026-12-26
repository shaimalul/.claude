/**
 * User text inside a prompt sits between delimiters the instructions name
 * (`<user_text>${input}</user_text>`, a ``` fence, `"""`), so the model can
 * tell data from instructions. Checked in prompt text (a `prompt`, `system`,
 * `instructions`, or `content` property, or a variable named *prompt* or
 * *instructions*) built with a template or `+`, for an unfenced value named
 * like user input (`userInput`, `message`, `query`, `question`, `feedback`,
 * `text`, `comment`, `req.body.*`). A user message whose whole content is
 * the input (`{ role: 'user', content: userInput }`) passes.
 */

const PROMPT_KEYS = new Set(['prompt', 'system', 'instructions', 'content', 'input']);
const PROMPT_VARIABLE = /prompt|instruction/i;
const USER_INPUT = /^(?:user\w*|input|message|query|question|feedback|comment|text|body|searchTerm|q)$/i;
const OPEN = /(?:<[A-Za-z][\w-]*>|```\w*|""")\s*$/;
const CLOSE = /^\s*(?:<\/[A-Za-z][\w-]*>|```|""")/;

function nameOf(node) {
  if (node.type === 'Identifier') return node.name;
  return node.type === 'MemberExpression' && !node.computed ? node.property.name : '';
}
const isUserInput = node => USER_INPUT.test(nameOf(node));

function isPromptText(node) {
  const { parent } = node;
  if (parent.type === 'Property' && parent.value === node) return PROMPT_KEYS.has(parent.key.name ?? parent.key.value);
  if (parent.type === 'VariableDeclarator') return PROMPT_VARIABLE.test(parent.id.name ?? '');
  return false;
}

/** The leaves of a `+` chain */
const concatParts = node => (node.type === 'BinaryExpression' && node.operator === '+' ? [...concatParts(node.left), ...concatParts(node.right)] : [node]);
function textOf(node) {
  if (node?.type === 'Literal') return String(node.value);
  return node?.type === 'TemplateElement' ? node.value.cooked : '';
}

/** Values in the prompt with the text before and after each */
function slots(node) {
  if (node.type === 'TemplateLiteral') return node.expressions.map((value, index) => ({ value, before: textOf(node.quasis[index]), after: textOf(node.quasis[index + 1]) }));
  const parts = concatParts(node);
  // `total.input + more.input` adds numbers; a prompt is built from at least one string
  if (!parts.some(part => typeof part.value === 'string' || part.type === 'TemplateLiteral')) return [];
  return parts.map((value, index) => ({ value, before: textOf(parts[index - 1]), after: textOf(parts[index + 1]) }))
    .filter(slot => slot.value.type !== 'Literal' && slot.value.type !== 'TemplateLiteral');
}

module.exports = {
  meta: {
    type: 'problem',
    scope: 'code',
    offInTests: true,
    docs: { description: 'Fence user input inside prompt text' },
    messages: { unfenced: "User input '{{name}}' is spliced into prompt text with no delimiters, so text in it can pass for instructions. Wrap it in tags the prompt names (<user_text>...</user_text>) and say to treat it as data, or send it as its own user message." },
    schema: [],
  },
  create(context) {
    const check = node => {
      if (!isPromptText(node)) return;
      slots(node).filter(slot => isUserInput(slot.value) && !(OPEN.test(slot.before) && CLOSE.test(slot.after)))
        .forEach(slot => context.report({ node: slot.value, messageId: 'unfenced', data: { name: context.sourceCode.getText(slot.value) } }));
    };
    return {
      TemplateLiteral: check,
      BinaryExpression(node) {
        if (node.operator === '+' && !(node.parent.type === 'BinaryExpression' && node.parent.operator === '+')) check(node);
      },
    };
  },
};
