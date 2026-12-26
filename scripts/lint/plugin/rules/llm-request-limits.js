/**
 * An LLM call is bounded in time and output. Checked for an OpenAI or
 * Anthropic client built without `timeout` (the SDK default is ten minutes),
 * a completion request with no output-token cap (`max_tokens`,
 * `max_completion_tokens`, `max_output_tokens`, `maxTokens`,
 * `maxOutputTokens`), and an AI SDK call (`generateText`, `streamText`,
 * `generateObject`, `streamObject`) with no `abortSignal`. Options passed as a
 * variable or with a spread pass: they are checked where they are built.
 */

const { calleeName } = require('../ast');

const CLIENTS = new Set(['OpenAI', 'AzureOpenAI', 'Anthropic']);
const COMPLETIONS = /(?:^|\.)(?:chat\.completions\.create|completions\.create|responses\.create|chat\.completions\.stream)$/;
const AI_SDK = /^(?:generateText|streamText|generateObject|streamObject)$/;
const TOKEN_KEYS = new Set(['max_tokens', 'max_completion_tokens', 'max_output_tokens', 'maxTokens', 'maxOutputTokens']);

/** The keys of a literal options object, or null when they cannot be known */
function keysOf(options) {
  if (!options) return new Set();
  if (options.type !== 'ObjectExpression' || options.properties.some(property => property.type === 'SpreadElement')) return null;
  return new Set(options.properties.map(property => property.key?.name ?? property.key?.value));
}

const hasAny = (keys, wanted) => [...wanted].some(key => keys.has(key));

module.exports = {
  meta: {
    type: 'problem',
    scope: 'code',
    offInTests: true,
    docs: { description: 'LLM clients set a timeout; requests cap output tokens' },
    messages: {
      timeout: 'An LLM client with no timeout waits up to ten minutes per call. Set timeout (and maxRetries) from the AI config.',
      tokens: 'An LLM request with no output-token cap can run up cost and latency. Set max_tokens / max_output_tokens / maxTokens from the AI config.',
      signal: 'An AI SDK call with no abortSignal never times out. Pass abortSignal: AbortSignal.timeout(config.ai.timeoutMs).',
    },
    schema: [],
  },
  create(context) {
    const report = (node, messageId) => context.report({ node, messageId });
    return {
      NewExpression(node) {
        if (!CLIENTS.has(calleeName(node.callee))) return;
        const keys = keysOf(node.arguments[0]);
        if (keys && !keys.has('timeout')) report(node, 'timeout');
      },
      CallExpression(node) {
        const name = calleeName(node.callee);
        const isSdk = AI_SDK.test(name);
        if (!isSdk && !COMPLETIONS.test(name)) return;
        const keys = keysOf(node.arguments[0]);
        if (!keys) return;
        if (!hasAny(keys, TOKEN_KEYS)) report(node, 'tokens');
        if (isSdk && !keys.has('abortSignal')) report(node, 'signal');
      },
    };
  },
};
