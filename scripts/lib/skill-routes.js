/**
 * Which skills own a file that is about to be written: the single source
 * skill-gate.js reads. A route matches the path, and `when` the new text.
 */

const path = require('path');
const { kindOf, isTestFile, isInProject, CODE_FILE } = require('../lint/file-kinds');

const COMPONENT_FILE = /\.[jt]sx$/;
const HOOK_FILE = /(?:^|\/)use[A-Z]\w*\.[jt]sx?$/;
const STORY_FILE = /\.stories\.[jt]sx?$/;
const BACKEND_LAYER = /\.(?:controller|service|repository|middleware|module|route|routes)\.[cm]?[jt]s$/;
const HTTP_LAYER = /\.(?:controller|route|routes)\.[cm]?[jt]s$/;
const DATA_LAYER = /\.(?:repository|entity|migration)\.[cm]?[jt]s$|\.(?:sql|prisma)$|(?:^|\/)migrations\//;
const TOOL_CONFIG = /\.(?:config|setup)\.[cm]?[jt]s$/;

const DIALOG_OR_FORM = /<(?:dialog|form)\b|role=["'](?:alert)?dialog|<\w*(?:Modal|Dialog|Drawer|Toast|Form)\b/;
const MOCKS = /\b(?:vi|jest)\.(?:mock|fn|spyOn|stubGlobal)\b|\bsetupServer\b|\bnock\(|\bsinon\b/;
const LLM_CLIENT = /["'](?:openai|ai|@ai-sdk\/[\w-]+|@anthropic-ai\/[\w-]+|@aws-sdk\/client-bedrock[\w-]*)["']/;
const AUTH_CODE = /["'](?:jsonwebtoken|jose|bcrypt(?:js)?|argon2|passport[\w-]*|express-session|cookie-session)["']/;

const isComponent = file => COMPONENT_FILE.test(file) && !STORY_FILE.test(file) && !isTestFile(file);
const isSource = file => CODE_FILE.test(file) && !STORY_FILE.test(file) && !TOOL_CONFIG.test(file);

const ROUTES = [
  { skills: ['tdd'], file: isSource },
  { skills: ['testing-patterns'], file: isTestFile, when: MOCKS },
  { skills: ['react-component'], file: file => isComponent(file) || (HOOK_FILE.test(file) && !isTestFile(file)) },
  { skills: ['useeffect-patterns'], file: isSource, when: /\buse(?:Layout)?Effect\(/ },
  { skills: ['interaction-design'], file: isComponent, when: DIALOG_OR_FORM },
  { skills: ['storybook-story'], file: file => STORY_FILE.test(file) },
  { skills: ['js-backend-patterns'], file: file => BACKEND_LAYER.test(file) },
  { skills: ['api-design'], file: file => HTTP_LAYER.test(file) },
  { skills: ['database-patterns'], file: file => DATA_LAYER.test(file) },
  { skills: ['llm-integration'], file: isSource, when: LLM_CLIENT },
  { skills: ['security-patterns'], file: isSource, when: AUTH_CODE },
  { skills: ['styling-rtl', 'ui-taste'], file: file => kindOf(file) === 'css' },
  { skills: ['docker-patterns'], file: file => kindOf(file) === 'dockerfile' },
  { skills: ['cicd-patterns'], file: file => kindOf(file) === 'workflow' },
  { skills: ['terraform-patterns'], file: file => kindOf(file) === 'terraform' },
  { skills: ['bash-patterns'], file: file => kindOf(file) === 'shell' },
];

const ROUTED_SKILLS = [...new Set(ROUTES.flatMap(route => route.skills))];

/** Files a route may claim: project code the lint owns, plus the data files it does not lint */
const isRouted = file => isInProject(file) && Boolean(kindOf(file) || DATA_LAYER.test(file));

/** The skills that own `file` when `text` is written to it */
function skillsFor(file, text) {
  const target = path.resolve(file);
  if (!isRouted(target)) return [];
  const matching = ROUTES.filter(route => route.file(target) && (!route.when || route.when.test(text)));
  return [...new Set(matching.flatMap(route => route.skills))];
}

module.exports = { skillsFor, ROUTED_SKILLS };
