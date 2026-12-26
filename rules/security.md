# Security Guidelines

## Secrets

`edit-content-guard.js` blocks known key and token formats in any write, and a literal token in `.npmrc`. The lint rules `no-credentials-in-url` and `no-sensitive-log` block a password in a connection string and a secret in a log. A secret no check recognizes (a password, an internal key) follows the same rule: read it from the environment, fail fast when it is missing, and never echo it.

## A Security Issue Found

Stop and report it before continuing; rotate any exposed secret. In a code review the finding itself is the response: report it as `[Blocker]` and finish the review. For OWASP checks and secure patterns, load `security-patterns` or delegate to `security-agent`.
