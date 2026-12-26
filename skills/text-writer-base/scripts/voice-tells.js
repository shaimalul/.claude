/**
 * The mechanical AI Tells of text-writer-base: the words, phrases, labels and
 * jargon a script can find in a draft. Each entry carries the fix it prints.
 */

const APOSTROPHE = "['’]";

// [pattern, the word to write instead]
const WORD_SWAPS = [
  [/\butiliz(?:e|es|ed|ing)\b/gi, 'use'],
  [/\bleverag(?:e|es|ed|ing)\b/gi, 'use'],
  [/\bfacilitat(?:e|es|ed|ing)\b/gi, 'help'],
  [/\bensur(?:e|es|ed|ing)\b/gi, 'make sure'],
  [/\bimplement(?:s|ed|ing)?\b/gi, 'add, or build'],
  [/\bcomprehensive\b/gi, 'full'],
  [/\brobust\b/gi, 'solid'],
  [/\bseamless(?:ly)?\b/gi, 'smooth'],
  [/\b(?:crucial|critical|pivotal|essential)\b/gi, 'important, or cut it'],
  [/\b(?:delv(?:e|es|ing)|div(?:e|es|ing)) into\b/gi, 'look at'],
  [/\bstreamlin(?:e|es|ed|ing)\b/gi, 'simplify'],
  [/\bin order to\b/gi, 'to'],
  [/\bprior to\b/gi, 'before'],
  [/\b(?:regarding|with respect to)\b/gi, 'about'],
  [/\b(?:additionally|moreover|furthermore)\b/gi, 'also'],
  [/\bsubsequently\b/gi, 'then'],
  [/\bapproximately\b/gi, 'about'],
];

// Openers, closers, hedges, excitement, summary lines, and AI attribution
const PHRASES = [
  /\bgreat (?:question|catch)\b/gi,
  /\bhappy to (?:help|discuss)\b/gi,
  /\bjust wanted to (?:flag|check|follow up|let you know|reach out)\b/gi,
  /\bi hope this (?:finds you well|helps)\b/gi,
  /\bhope this helps\b/gi,
  /\blet me know if you have any (?:questions|thoughts)\b/gi,
  /\bfeel free to reach out\b/gi,
  new RegExp(`\\b(?:it${APOSTROPHE}s|it is) worth (?:noting|mentioning)\\b`, 'gi'),
  /\byou might want to\b/gi,
  /\bpotentially\b/gi,
  /(?:^|[.!?]\s+)consider\b|\bconsider \w+ing\b/gi,
  /\b(?:absolutely|love this)!/gi,
  /\b(?:in short|in summary|to summarize|tl;dr)\b/gi,
  /^\s*overall,/gi,
  /\bwhy (?:it|this) matters\b|\bwhy we need it\b/gi,
  /\bnot just\b[^.!?]*?\bbut\b/gi,
  new RegExp(`\\bit${APOSTROPHE}s not\\b[^.!?]*,\\s*it${APOSTROPHE}s\\b`, 'gi'),
  /\b(?:generated (?:with|by) (?:ai|copilot|claude|chatgpt)|as an ai\b)/gi,
  /\b(?:best|kind|warm) regards\b|\bsincerely\b/gi,
];

// A label that turns a line into a mini-report: "Root cause:", "**Impact:**"
const LABEL_WORDS = [
  'root cause', 'what changed', 'why it matters', 'next steps?', 'impact', 'the result', 'result', `here${APOSTROPHE}s the thing`,
  'the key insight', 'key insights?', 'key takeaways?', 'summary', 'context', 'background', 'problem', 'solution',
  'the fix', 'bottom line', 'the catch', 'the upshot',
].join('|');
const LABEL = new RegExp(`^\\s*(?:[-•*]\\s+)?(?:${LABEL_WORDS}):`, 'i');
const BOLD_LABEL = /\*\*[^*\n]+(?::\*\*|\*\*:)/;

// A skill's thinking words; ALL-CAPS ones only when written in caps
const JARGON = [
  /\b(?:PRE-MORTEM|STEELMAN|BLAST RADIUS|FRONTIER|SEAM|FOG OF WAR|TRACER BULLET)\b/g,
  /\b[A-Z]{3,}(?:-[A-Z]{3,})+\b/g,
  /\bverdicts?\b/gi,
];

const EMOJI = /(?![©®™])\p{Extended_Pictographic}|(?<![\w:]):[a-z][a-z0-9_+-]*:(?![\w:])/gu;

module.exports = { WORD_SWAPS, PHRASES, LABEL, BOLD_LABEL, JARGON, EMOJI };
