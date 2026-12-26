/**
 * A credential is never stored in a shell variable (pr-resolver-agent), where
 * later commands, traces, and logs can expose it. Passing it to one command
 * (`NAME="$(gh auth token)" npm view ...`, or as an argument) stays allowed.
 */

const { statementsOf, wordsOf, subshellBody, substitutionsIn } = require('./shell-statements');

const CREDENTIAL_COMMAND = /\bgh\s+auth\s+token\b|\baws\s+configure\s+get\b|\bsecurity\s+find-(?:generic|internet)-password\b|\bop\s+read\b|\bgcloud\s+auth\s+print-(?:access|identity)-token\b|\baz\s+account\s+get-access-token\b|\bvault\s+(?:kv\s+)?(?:get|read)\b/;
const CREDENTIAL_FILE = /\.npmrc\b|\.netrc\b|hosts\.yml\b|\.git-credentials\b|credentials(?:\.json)?\b|(?:^|\/)\.env\b/;
const { SECRET_NAME } = require('./secret-names');

const SECRET_FIELD = new RegExp(`(?:^|[^a-z])(?:\\w+_)?(?:${SECRET_NAME.source})\\b`, 'i');
const EXTRACTOR = /^(?:jq|yq|grep|egrep|cut|sed|awk|cat|head|tail)$/;
const DECLARE = /^(?:export|local|readonly|declare|typeset)$/;
const ASSIGNMENT = /^[A-Za-z_]\w*(?:\[[^\]]*\])?\+?=/;
const REDIRECT = /^\d*(?:[<>]|&>)/;
const READERS = /^(?:read|mapfile|readarray)$/;

/** Whether shell text produces a credential */
function yieldsCredential(text) {
  if (CREDENTIAL_COMMAND.test(text) || CREDENTIAL_FILE.test(text)) return true;
  const words = wordsOf(text);
  const counts = words[0]?.match(/grep$/) && words.some(word => /^-\w*[clq]/.test(word));
  return EXTRACTOR.test(words[0] || '') && !counts && SECRET_FIELD.test(words.slice(1).join(' '));
}

const hasCredentialSubstitution = text => substitutionsIn(text).some(yieldsCredential);

/** One pipeline part stores a credential in a variable */
function partCaptures(part) {
  const words = wordsOf(part);
  let index = 0;
  const declared = DECLARE.test(words[0] || '');
  if (declared) for (index = 1; words[index]?.startsWith('-'); index += 1);
  const assignments = [];
  while (ASSIGNMENT.test(words[index] || '')) assignments.push(words[index++]);
  const rest = words.slice(index);
  const commandFollows = rest.length > 0 && !rest[0].startsWith('#') && !rest.every(word => REDIRECT.test(word) || word === '/dev/null');
  if (assignments.some(hasCredentialSubstitution) && (declared || !commandFollows)) return true;
  const isReader = READERS.test(words[0] || '') || (words[0] === 'printf' && words.includes('-v'));
  return isReader && hasCredentialSubstitution(part);
}

/** A pipeline feeds a credential into read or mapfile */
const pipelineCaptures = parts => parts.some((part, index) => index > 0 && READERS.test(wordsOf(part)[0] || '') && parts.slice(0, index).some(yieldsCredential));

function capturesIn(command, depth = 0) {
  if (depth > 3) return false;
  return statementsOf(command).some(parts => {
    const inner = parts.length === 1 && subshellBody(parts[0]);
    if (inner) return capturesIn(inner, depth + 1);
    const words = wordsOf(parts[0]);
    const script = /^(?:ba|z|da)?sh$/.test(words[0] || '') && words.includes('-c') && words[words.indexOf('-c') + 1];
    if (script) return capturesIn(script.replace(/^(['"])(.*)\1$/s, '$2'), depth + 1);
    return parts.some(partCaptures) || pipelineCaptures(parts);
  });
}

function credentialCapture(command) {
  return capturesIn(command)
    ? 'This stores a credential in a shell variable, where later commands and logs can expose it. Pass it to the one command that needs it: NAME="$(gh auth token)" <command>, or let gh read its own stored credentials.'
    : null;
}

module.exports = { credentialCapture };
