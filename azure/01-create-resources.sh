#!/usr/bin/env bash
# Creates the Azure hosting: resource group, App Service plan and web app.
# Run after "az login" and after your image is on Docker Hub.
set -euo pipefail
# shellcheck source=load-config.sh
source "$(dirname "$0")/load-config.sh"

require AZURE_LOCATION AZURE_RESOURCE_GROUP AZURE_APP_PLAN AZURE_PLAN_SKU \
  AZURE_WEBAPP_NAME DOCKERHUB_USERNAME
require_login

echo "== Register the Azure services we use =="
az provider register --namespace Microsoft.Web --wait
az provider register --namespace Microsoft.ManagedIdentity --wait

echo "== Resource group =="
az group create --name "$AZURE_RESOURCE_GROUP" --location "$AZURE_LOCATION" --output table

echo "== App Service plan (Linux, ${AZURE_PLAN_SKU}) =="
az appservice plan create \
  --name "$AZURE_APP_PLAN" --resource-group "$AZURE_RESOURCE_GROUP" \
  --is-linux --sku "$AZURE_PLAN_SKU" --output table

echo "== Web app =="
az webapp create \
  --name "$AZURE_WEBAPP_NAME" --resource-group "$AZURE_RESOURCE_GROUP" \
  --plan "$AZURE_APP_PLAN" \
  --container-image-name "docker.io/${DOCKERHUB_USERNAME}/cloud-task-manager:latest" \
  --output none

echo "== Application settings (environment variables) =="
az webapp config appsettings set \
  --name "$AZURE_WEBAPP_NAME" --resource-group "$AZURE_RESOURCE_GROUP" \
  --settings WEBSITES_PORT=3000 \
             WEBSITES_ENABLE_APP_SERVICE_STORAGE=true \
             DATA_FILE=/home/data/tasks.json \
             APP_ENV=production \
  --output none

echo "== HTTPS only, and container logs on =="
az webapp update --name "$AZURE_WEBAPP_NAME" --resource-group "$AZURE_RESOURCE_GROUP" \
  --https-only true --output none
az webapp log config --name "$AZURE_WEBAPP_NAME" --resource-group "$AZURE_RESOURCE_GROUP" \
  --docker-container-logging filesystem --output none

# "Always on" and the built-in health check are not available on the free plan.
if [ "$AZURE_PLAN_SKU" != "F1" ]; then
  az webapp config set --name "$AZURE_WEBAPP_NAME" --resource-group "$AZURE_RESOURCE_GROUP" \
    --always-on true --generic-configurations '{"healthCheckPath": "/health"}' --output none
fi

host="$(az webapp show --name "$AZURE_WEBAPP_NAME" --resource-group "$AZURE_RESOURCE_GROUP" \
  --query defaultHostName --output tsv)"
echo
echo "DONE. Public URL: https://${host}"
echo "The first start can take a few minutes."
