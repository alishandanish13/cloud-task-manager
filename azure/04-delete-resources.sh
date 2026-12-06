#!/usr/bin/env bash
# Deletes ALL Azure resources of this project, to stop using your credit.
# Run it only after the final demonstration. It cannot be undone.
set -euo pipefail
# shellcheck source=load-config.sh
source "$(dirname "$0")/load-config.sh"

require AZURE_RESOURCE_GROUP
require_login

echo "These resources will be permanently deleted:"
az resource list --resource-group "$AZURE_RESOURCE_GROUP" \
  --query "[].{name:name, type:type}" --output table

read -r -p "Type the resource group name (${AZURE_RESOURCE_GROUP}) to delete it: " answer
if [ "$answer" != "$AZURE_RESOURCE_GROUP" ]; then
  echo "Names do not match. Nothing was deleted."
  exit 1
fi

az group delete --name "$AZURE_RESOURCE_GROUP" --yes
echo "Deleted. The Jenkins service principal is separate; remove it with:"
echo "  az ad sp list --display-name sp-jenkins-cloud-task-manager --query '[].appId' --output tsv"
echo "  az ad sp delete --id APP_ID"
