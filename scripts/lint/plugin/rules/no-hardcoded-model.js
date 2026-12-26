/**
 * Model ids live in one AI config module, so a model change is one edit and
 * the deprecation of a model is found in one place. Checked for a string that
 * is a model id (`gpt-4o`, `o3-mini`, `claude-3-5-sonnet-...`,
 * `text-embedding-3-small`, `gemini-1.5-pro`, Bedrock `anthropic.claude-...`)
 * outside config, constants, settings, and models modules.
 */

const MODEL_ID = /^(?:(?:us|eu|apac)\.)?(?:gpt-\d[\w.-]*|chatgpt-\d[\w.-]*|o[1-9]-[a-z][\w.-]*|text-embedding-[\w.-]+|claude-[\w.-]*\d[\w.-]*|gemini-\d[\w.-]*|(?:anthropic\.claude|amazon\.(?:titan|nova)|meta\.llama|mistral\.m[a-z]+|cohere\.(?:command|embed)|ai21\.j)[\w.:-]*)$/i;
const CONFIG_FILE = /(?:^|\/)(?:config|configs|settings|constants)(?:\/|\.)|\.config\.|(?:^|\/)(?:ai-)?models?\.[cm]?[jt]s$|pricing/i;

module.exports = {
  meta: {
    type: 'suggestion',
    scope: 'code',
    offInTests: true,
    docs: { description: 'Model ids come from the AI config module' },
    messages: { model: "Model id '{{id}}' hardcoded here. Read it from the AI config module (config.ai.model, from an env var with a default), so changing or retiring a model is one edit." },
    schema: [],
  },
  create(context) {
    if (CONFIG_FILE.test(context.filename.replace(/\\/g, '/'))) return {};
    return {
      Literal(node) {
        if (typeof node.value === 'string' && MODEL_ID.test(node.value)) context.report({ node, messageId: 'model', data: { id: node.value } });
      },
    };
  },
};
