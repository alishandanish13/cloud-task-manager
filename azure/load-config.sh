# shellcheck shell=bash
# Shared by the Azure scripts. It is loaded with "source", not run on its own.

config_file="$(dirname "${BASH_SOURCE[0]}")/config.env"
if [ ! -f "$config_file" ]; then
  echo "Missing azure/config.env. Copy azure/config.example.env to azure/config.env and fill it in." >&2
  exit 1
fi
# shellcheck source=/dev/null
source "$config_file"

# Stops the script if a setting is empty.
require() {
  local name
  for name in "$@"; do
    if [ -z "${!name:-}" ]; then
      echo "Set ${name} in azure/config.env" >&2
      exit 1
    fi
  done
}

# Stops the script if you are not signed in to Azure.
require_login() {
  if ! az account show --query name --output tsv >/dev/null 2>&1; then
    echo "Sign in first:  az login" >&2
    exit 1
  fi
  echo "Azure subscription: $(az account show --query name --output tsv)"
}
