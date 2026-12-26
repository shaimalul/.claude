---
name: security-patterns
description: Application security judgment for authorization, authentication, sessions, rate limits, headers, safe logging, and untrusted URLs, on top of the OWASP checks the lint enforces. Use when implementing authentication, input validation, secrets management, or reviewing code for security vulnerabilities.
user-invocable: false
---

# Security Patterns

Enforced by lint on every edit, all `claude-rules/`: `no-sql-interpolation` (values spliced into SQL), `no-unsanitized-html` (innerHTML, insertAdjacentHTML, document.write, dangerouslySetInnerHTML without a sanitizer), `no-code-injection` (eval, new Function, shell commands built from values), `jwt-safe-options` (verify without `algorithms`, sign without expiry), `secure-cookie-options`, `no-open-cors` (credentials with any origin), `no-weak-password-hash` (fast digest of a password, bcrypt cost under 10), `no-sensitive-log` (secrets or whole headers in logs), `no-error-detail-in-response`, `validate-request-body`, `no-credentials-in-url`. `edit-content-guard.js` blocks known key formats in any write.

What follows needs judgment.

## Access control

- Check authorization on every request, at the object level: the order, file, or site the id points to belongs to the caller (IDOR). Authentication alone proves nothing about the resource
- Deny by default: a new route is closed until a guard or policy opens it

## Sessions and tokens

- Access tokens live minutes; refresh tokens live days, rotate on use, and sit in an httpOnly cookie, never in localStorage
- Hash passwords with argon2 (or bcrypt cost 12). Compare with the library's verify, never `===`
- Rate-limit login, signup, password reset, and any endpoint that costs money (LLM, email, SMS), tighter than the general API limit

## Headers and transport

- One `helmet()` (or the platform's equivalent) at app setup, plus a Content-Security-Policy written for the app's real script and image sources. HTTPS only, with HSTS

## Logs

- Log ids and counts (`agentId`, `toolsCount`, `promptLength`), never whole config objects, prompts, tool schemas, or API responses: they carry customer data the check cannot recognize by name

## Untrusted URLs

- A URL from an API or the database used as `href`, `location.href`, a redirect target, or clipboard text must pass an https (or allow-listed host) check first, so `javascript:` and open redirects cannot reach the user

## Shell scripts

- A secret never goes in a command's arguments, where `ps` shows it: pass it through a file (`curl -H @"$header_file"`) or stdin
- Encode a value for a URL with `jq -sRr @uri`, never a partial `sed` replacement

## Dependencies

- `npm audit --audit-level=high`, CodeQL, and a secret scan run in CI and block the merge (`cicd-patterns`)
