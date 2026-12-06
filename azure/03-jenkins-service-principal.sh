#!/usr/bin/env bash
# Creates the sign-in (service principal) that Jenkins uses for Azure.
# WARNING: it prints a password once. Copy it straight into Jenkins credentials.
# Do not save it in a file, a chat, a screenshot or GitHub.
set -euo pipefail
# shellcheck source=load-config.sh
source "$(dirname "$0")/load-config.sh"

require AZURE_RESOURCE_GROUP
require_login

scope="$(az group show --name "$AZURE_RESOURCE_GROUP" --query id --output tsv)"

echo "Creating the service principal. It may manage web apps in ${AZURE_RESOURCE_GROUP} only."
az ad sp create-for-rbac \
  --name sp-jenkins-cloud-task-manager \
  --role "Website Contributor" \
  --scopes "$scope" \
  --query '{"azure-client-id": appId, "azure-client-secret": password, "azure-tenant-id": tenant}' \
  --output json

echo "azure-subscription-id: $(az account show --query id --output tsv)"
echo
echo "In Jenkins add four 'Secret text' credentials with exactly these IDs."
echo "Then clear this terminal with:  clear"
