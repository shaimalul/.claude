# shellcheck shell=bash
# Shared by the review scripts: one way to write and read a run's env file.
# Values are written with %q, so a context with quotes or $ survives sourcing.

env_set() {
  local file="$1" key="$2" value="$3"
  printf '%s=%q\n' "$key" "$value" >> "$file"
}

load_env() {
  local file="${1:-}"
  if [[ -z "$file" || ! -f "$file" ]]; then
    echo "Usage: $(basename "$0") <REVIEW_ENV>" >&2
    exit 64
  fi
  set -a
  # shellcheck source=/dev/null
  . "$file"
  set +a
}
