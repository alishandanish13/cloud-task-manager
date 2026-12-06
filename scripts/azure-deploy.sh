#!/usr/bin/env bash
# Tells the Azure web app to run a given Docker Hub image. Both pipelines use this script.
# You must already be signed in to Azure.
# Usage: bash scripts/azure-deploy.sh DOCKERHUB_USER/cloud-task-manager:TAG
set -euo pipefail

image="${1:?Give the image, for example user/cloud-task-manager:gha-1a2b3c4}"
: "${AZURE_RESOURCE_GROUP:?Set AZURE_RESOURCE_GROUP}"
: "${AZURE_WEBAPP_NAME:?Set AZURE_WEBAPP_NAME}"

echo "Deploying ${image} to the web app ${AZURE_WEBAPP_NAME}"

az webapp config container set \
  --name "$AZURE_WEBAPP_NAME" \
  --resource-group "$AZURE_RESOURCE_GROUP" \
  --container-image-name "docker.io/${image}" \
  --output none

az webapp restart \
  --name "$AZURE_WEBAPP_NAME" \
  --resource-group "$AZURE_RESOURCE_GROUP"

echo "Azure accepted the new image. Verification comes next."
