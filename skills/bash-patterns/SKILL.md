---
name: bash-patterns
description: Bash judgment for script structure, inputs, output routing, and CLI wrapping. Use when writing or reviewing a shell script, a hook script, or a CI step that runs bash.
user-invocable: false
---

# Bash Scripting Patterns

Enforced by lint on every bash script edit, so this skill does not restate them: `sh/env-bash`, `sh/strict-mode`, `sh/no-trap-return`, `sh/double-brackets`, `sh/unset-test`, `sh/mktemp-cleanup`, `sh/errors-to-stderr`, `sh/local-vars`, and ShellCheck (quoting, `$(ls)` loops, and the rest) when it is installed. POSIX `sh` scripts and sourced files with no shebang are left alone.

What follows needs judgment.

- Put the logic in `main() { ...; }` and end the file with `main "$@"`, so bash reads the whole file before it runs any of it
- Check arguments and environment at the top: a usage line on stderr and `exit 2` for bad arguments; `"${VAR:?VAR must be set}"` for a required variable, `"${VAR:-}"` for an optional one
- A function returns one value on stdout (`count=$(get_count)`). For several values, set UPPERCASE globals the caller reads, and keep every other variable local
- Every message that is not the script's data goes to stderr, not only errors: progress lines too, so `./script.sh | jq .` keeps working
- To read a CLI's stderr (an HTTP code) while its stdout flows on, send stderr to a temp file and parse that file. Do not swap file descriptors (`2>&1 1>&3`)
- In a sourced library, clean up a temp file on every return path; `trap ... EXIT` belongs to the script that owns the process
- Write long options in scripts (`grep --recursive --line-number`): the next reader does not know the short flags
- Run ShellCheck in the repo's CI as well, so scripts edited outside an agent session are checked too
