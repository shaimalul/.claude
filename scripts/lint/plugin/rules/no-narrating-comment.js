/**
 * Comments describe the code as it stands. A comment that narrates the change
 * that produced it reads wrong to anyone who never saw the previous version.
 */

const NARRATION = [
  /^\s*previously\b/i,
  /\bpreviously,?\s+(?:we|it|this|that|they|the code|was|were|had|did|used|called|returned|would)\b/i,
  /\bno longer (?:needed|necessary|required|used|exists?|called|supported|relevant|applies)\b/i,
  /\b(?:we|it|this|that) used to\b/i,
  /\bused to be\b/i,
  /\b(?:like|as) before\b/i,
  /\bthe old (?:code|version|implementation|behaviou?r|approach|logic|way)\b/i,
  /\bbefore this (?:change|pr|commit)\b/i,
  /\bin this (?:pr|commit)\b/i,
  /\bwas \d+(?:\.\d+)? ?(?:ms|s|seconds|px|mb|kb)\b/i,
  /\bnow (?:uses|returns|reads|calls|handles|supports|accepts|throws|runs)\b/i,
  /\b(?:renamed|moved|changed) from\b/i,
  /\bfix(?:ed)? (?:a |the )?bug\b/i,
];

module.exports = {
  meta: {
    type: 'suggestion',
    docs: { description: 'Comments describe the code as it is, never the change that produced it' },
    messages: {
      narrates:
        'Comment narrates a change ("{{phrase}}"). Describe what the code does and why, as it stands; history goes in the commit message.',
    },
    schema: [],
  },
  create(context) {
    return {
      Program() {
        context.sourceCode.getAllComments().forEach(comment => {
          const match = NARRATION.map(pattern => comment.value.match(pattern)).find(Boolean);
          if (match) context.report({ loc: comment.loc, messageId: 'narrates', data: { phrase: match[0] } });
        });
      },
    };
  },
};
