/**
 * Infra commands that change something: any kubectl, terraform, helm, or aws
 * call whose verb is not a known read. An allow list of reads, because a deny
 * list of writes always misses one. Destroying verbs are denied earlier by
 * guard-patterns.js; this asks before the rest.
 *
 * Words are tokenized, not matched by regex: a backtracking regex can read a
 * flag value (`-n prod`) as the verb and ask before a plain read.
 */

const { simpleCommands } = require('./command-words');

const words = text => text.trim().split(/\s+/).filter(Boolean);
const baseName = token => (token || '').split('/').pop();

// Every verb each tool knows, so a boolean flag before the verb is never read as taking it as its value
const TOOLS = {
  kubectl: {
    reads: 'get describe logs top explain version api-resources api-versions cluster-info config diff auth wait port-forward proxy completion kustomize plugin events',
    writes: 'create apply delete edit patch replace set label annotate expose run exec attach cp scale autoscale rollout drain cordon uncordon taint debug certificate',
    subReads: { rollout: 'status history' },
  },
  terraform: {
    reads: 'init plan show validate fmt output providers version graph console get metadata',
    writes: 'apply destroy import refresh taint untaint force-unlock login logout test state workspace',
    subReads: { state: 'list show pull', workspace: 'list show select' },
  },
  helm: {
    reads: 'list ls status get history show inspect template lint search repo version env dependency dep package pull fetch verify plugin completion create',
    writes: 'install upgrade rollback uninstall delete test push registry',
    subReads: {},
  },
  eksctl: { reads: 'get utils info version completion', writes: 'create delete upgrade scale drain set unset enable register deregister update', subReads: {} },
  terragrunt: { reads: 'init plan show validate fmt output providers version graph console get metadata hclfmt render-json graph-dependencies', writes: 'apply destroy import refresh run-all', subReads: { 'run-all': 'plan validate output show init' } },
  cdk: { reads: 'diff synth ls list doctor docs version context notices metadata acknowledge', writes: 'deploy destroy bootstrap import watch migrate', subReads: {} },
  sam: { reads: 'build validate local logs list init traces', writes: 'deploy delete sync package publish', subReads: {} },
  pulumi: { reads: 'preview whoami about version logs config plugin', writes: 'up destroy refresh import cancel stack', subReads: { stack: 'ls output select history export' } },
};
// OpenTofu is Terraform under another name
TOOLS.tofu = TOOLS.terraform;
Object.assign(TOOLS, {
  serverless: { reads: 'print info package invoke logs metrics plugin config doctor', writes: 'deploy remove rollback', subReads: {} },
  sst: { reads: 'dev diff build version secret', writes: 'deploy remove', subReads: {} },
  amplify: { reads: 'status pull env', writes: 'publish push delete', subReads: {} },
  helmfile: { reads: 'diff template lint build list deps repos status', writes: 'apply sync destroy delete', subReads: {} },
  argocd: { reads: 'version context', writes: 'app cluster proj repo account login logout', subReads: { app: 'get list diff history logs manifests resources', cluster: 'list get', proj: 'list get', repo: 'list get' } },
  vercel: { reads: 'ls list inspect logs whoami env pull dev build domains', writes: 'deploy remove rm promote rollback alias', subReads: {} },
  wrangler: { reads: 'dev whoami tail types', writes: 'deploy publish delete secret rollback', subReads: {} },
  firebase: { reads: 'projects:list emulators:start serve use', writes: 'deploy hosting:disable', subReads: {} },
});
TOOLS.sls = TOOLS.serverless;
const NO_VERB_DEPLOYS = new Set(['vercel']);
// gcloud and az nest commands in groups (`gcloud run services delete`): a read word anywhere in the command is a read
const GROUPED = new Set(['gcloud', 'az']);
const GROUPED_READS = new Set(['list', 'describe', 'get', 'show', 'info', 'version', 'get-credentials', 'get-value', 'list-locations', 'tail', 'logs', 'read']);

/** A gcloud or az call that is not a read, or '' */
function groupedChange(tokens) {
  if (!GROUPED.has(baseName(tokens[0]))) return '';
  const words = tokens.slice(1).filter(token => !token.startsWith('-')).slice(0, 5);
  return words.length === 0 || words.some(word => GROUPED_READS.has(word)) ? '' : `${tokens[0]} ${words.join(' ')}`;
}
// A dry run renders or validates without changing anything
const DRY_RUN = /^--dry-run(?:=(?:client|server))?$/;

/** The verb after `name`, skipping its flags; null when there is none */
function verbAfter(tokens, start, known) {
  for (let i = start; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (!token.startsWith('-')) return { verb: token, next: tokens[i + 1] };
    const next = tokens[i + 1];
    if (!token.includes('=') && next && !next.startsWith('-') && !known.has(next)) i += 1;
  }
  return null;
}

/** A kubectl, terraform, or helm call that is not a read, or '' */
function toolChange(tokens) {
  const index = 0;
  const name = baseName(tokens[index]);
  if (!Object.hasOwn(TOOLS, name)) return '';
  // A client-side dry run renders locally and never reaches the cluster
  if (['kubectl', 'helm'].includes(name) && tokens.some(token => DRY_RUN.test(token))) return '';
  const spec = TOOLS[name];
  const reads = new Set(words(spec.reads));
  const found = verbAfter(tokens, index + 1, new Set([...reads, ...words(spec.writes)]));
  // Some tools deploy when given no verb at all: `vercel`, `vercel --prod`
  if (!found) return NO_VERB_DEPLOYS.has(name) ? `${name} (deploy)` : '';
  const subReads = spec.subReads[found.verb];
  if (subReads ? words(subReads).includes(found.next) : reads.has(found.verb)) return '';
  return `${name} ${found.verb}`;
}

const AWS_BOOLEAN_FLAGS = new Set(['--debug', '--no-verify-ssl', '--no-paginate', '--no-cli-pager', '--no-sign-request', '--version', '--cli-auto-prompt', '--no-cli-auto-prompt']);
const AWS_READ_OP = /^(?:describe|list|get|head|batch-get|scan|query|lookup|search|filter|tail|wait|validate|ls|presign|help)(?:-|$)/;
const AWS_READ_CALLS = new Set(['sts assume-role', 'sso login', 'sso logout', 'configure list', 'configure get', 'logs tail', 'eks update-kubeconfig', 'codeartifact login', 'ecr get-login-password']);

/** The service and operation of an aws call, skipping global flags and their values */
function awsCall(tokens, start) {
  const rest = [];
  for (let i = start; i < tokens.length && rest.length < 2; i += 1) {
    const token = tokens[i];
    if (!token.startsWith('-')) rest.push(token);
    else if (AWS_BOOLEAN_FLAGS.has(token)) {
      if (token === '--version') return null;
    } else if (!token.includes('=')) i += 1;
  }
  return rest.length === 2 ? { service: rest[0], op: rest[1], index: tokens.indexOf(rest[1], start) } : null;
}

/** An aws call that is not a read, or '' */
function awsChange(tokens) {
  const index = 0;
  if (baseName(tokens[index]) !== 'aws') return '';
  const call = awsCall(tokens, index + 1);
  if (!call) return '';
  const { service, op } = call;
  if (service === 's3' && ['cp', 'sync'].includes(op)) {
    const targets = tokens.slice(call.index + 1).filter(token => !token.startsWith('-'));
    return targets.length > 1 && targets[targets.length - 1].startsWith('s3://') ? `aws s3 ${op} to S3` : '';
  }
  if (AWS_READ_OP.test(op) || AWS_READ_CALLS.has(`${service} ${op}`) || service === 'configure') return '';
  return `aws ${service} ${op}`;
}

/** The first infra change in the shell text, as `<tool> <verb>`, or '' */
function infraChange(executable) {
  for (const { tokens } of simpleCommands(executable, process.cwd())) {
    const change = toolChange(tokens) || awsChange(tokens) || groupedChange(tokens);
    if (change) return change;
  }
  return '';
}

module.exports = { infraChange };
