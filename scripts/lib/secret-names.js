/**
 * Names that mark a credential: an environment variable, a Dockerfile ENV or
 * ARG, or a JSON field read from a file.
 */

const SECRET_NAME = /token|secret|password|passwd|credential|api_?key|access_?key|private_?key/i;

module.exports = { SECRET_NAME };
