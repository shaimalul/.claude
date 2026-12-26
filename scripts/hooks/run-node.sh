#!/bin/sh
# Hooks are spawned through `/bin/sh` with a non-login PATH, so an nvm-managed
# `node` is invisible to them. Resolve an interpreter, then delegate.
set -eu

script_dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
config_dir="${AGENT_CONFIG_DIR:-$(CDPATH= cd -- "$script_dir/../.." && pwd)}"
nvm_dir="${NVM_DIR:-${HOME:-/nonexistent}/.nvm}"

pinned=""
if [ -r "$config_dir/.nvmrc" ]; then
  pinned=$(tr -d ' \t\r\n' <"$config_dir/.nvmrc")
  case "$pinned" in
    v*) ;;
    ?*) pinned="v$pinned" ;;
  esac
fi

node_bin=""
if [ -n "$pinned" ] && [ -x "$nvm_dir/versions/node/$pinned/bin/node" ]; then
  node_bin="$nvm_dir/versions/node/$pinned/bin/node"
elif command -v node >/dev/null 2>&1; then
  node_bin=$(command -v node)
else
  for candidate in "$nvm_dir"/versions/node/*/bin/node /opt/homebrew/bin/node /usr/local/bin/node; do
    if [ -x "$candidate" ]; then
      node_bin="$candidate"
      break
    fi
  done
fi

if [ -z "$node_bin" ]; then
  hook_name=$(basename -- "${1:-hook}")
  echo "config hooks: no node interpreter found; skipping $hook_name" >&2
  # A guard that cannot run must deny, not wave the tool call through
  case "$hook_name" in
    config-edit-guard.js|git-guardrails.js|edit-content-guard.js) exit 2 ;;
  esac
  exit 0
fi

PATH="$(dirname -- "$node_bin"):$PATH"
export PATH

# A guard's crash must deny: some hosts treat any exit but 2 as a warning and run the tool
case "$(basename -- "${1:-}")" in
  config-edit-guard.js|git-guardrails.js|edit-content-guard.js)
    set +e
    "$node_bin" "$@"
    status=$?
    if [ "$status" -ne 0 ] && [ "$status" -ne 2 ]; then
      echo "config hooks: $(basename -- "$1") exited $status; denying the tool call" >&2
      status=2
    fi
    exit "$status"
    ;;
esac

exec "$node_bin" "$@"
