#!/usr/bin/env bash
# Lets GitHub Actions sign in to Azure with OpenID Connect (no password is stored).
# It creates a managed identity that trusts only the "main" branch of your repository.
set -euo pipefail
# shellcheck source=load-config.sh
source "$(dirname "$0")/load-config.sh"

require AZURE_RESOURCE_GROUP AZURE_WEBAPP_NAME GITHUB_REPOSITORY
require_login

identity="id-github-cloud-task-manager"
subject="${GITHUB_OIDC_SUBJECT:-}"

if [ -z "$subject" ]; then
  # Repositories created, renamed or moved after 15 July 2026 include ID numbers in the
  # subject. We read them from GitHub's public API (this works for public repositories).
  echo "Reading repository details from GitHub"
  subject="$(curl --fail --silent --show-error "https://api.github.com/repos/${GITHUB_REPOSITORY}" |
    node -e '
      const repo = JSON.parse(require("fs").readFileSync(0, "utf8"));
      const [owner, name] = repo.full_name.split("/");
      const isNew = repo.created_at >= "2026-07-15";
      console.log(isNew
        ? `repo:${owner}@${repo.owner.id}/${name}@${repo.id}:ref:refs/heads/main`
        : `repo:${owner}/${name}:ref:refs/heads/main`);
    ')"
fi
echo "Trusted subject: ${subject}"

echo "== Managed identity =="
az identity create --name "$identity" --resource-group "$AZURE_RESOURCE_GROUP" --output none

echo "== Trust GitHub =="
az identity federated-credential create \
  --name github-main --identity-name "$identity" --resource-group "$AZURE_RESOURCE_GROUP" \
  --issuer https://token.actions.githubusercontent.com \
  --subject "$subject" \
  --audiences api://AzureADTokenExchange \
  --output none

echo "== Allow it to manage web apps in this resource group only =="
principal_id="$(az identity show --name "$identity" --resource-group "$AZURE_RESOURCE_GROUP" \
  --query principalId --output tsv)"
scope="$(az group show --name "$AZURE_RESOURCE_GROUP" --query id --output tsv)"
az role assignment create \
  --assignee-object-id "$principal_id" --assignee-principal-type ServicePrincipal \
  --role "Website Contributor" --scope "$scope" --output none

echo
echo "DONE. In GitHub: Settings > Secrets and variables > Actions"
echo
echo "Secrets:"
echo "  AZURE_CLIENT_ID       = $(az identity show --name "$identity" --resource-group "$AZURE_RESOURCE_GROUP" --query clientId --output tsv)"
echo "  AZURE_TENANT_ID       = $(az account show --query tenantId --output tsv)"
echo "  AZURE_SUBSCRIPTION_ID = $(az account show --query id --output tsv)"
echo "Variables:"
echo "  AZURE_RESOURCE_GROUP  = ${AZURE_RESOURCE_GROUP}"
echo "  AZURE_WEBAPP_NAME     = ${AZURE_WEBAPP_NAME}"
echo
echo "If GitHub later shows error AADSTS700213, copy the subject from that error and run:"
echo "  GITHUB_OIDC_SUBJECT='paste-it-here' bash azure/02-github-oidc.sh"
