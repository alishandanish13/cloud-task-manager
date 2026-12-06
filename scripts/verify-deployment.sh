#!/usr/bin/env bash
# Waits until the running app answers with the expected version.
# Usage: bash scripts/verify-deployment.sh https://APP.azurewebsites.net VERSION
set -euo pipefail

url="${1:?Give the application URL}"
expected="${2:?Give the expected version}"
attempts="${VERIFY_ATTEMPTS:-40}"
delay="${VERIFY_DELAY:-15}"
body=""

for attempt in $(seq 1 "$attempts"); do
  body="$(curl --fail --silent --show-error --max-time 20 "${url%/}/health" 2>/dev/null || true)"
  if grep -q "\"version\":\"${expected}\"" <<<"$body"; then
    echo "Verified: ${url} is running version ${expected}"
    echo "$body"
    exit 0
  fi
  echo "Attempt ${attempt}/${attempts}: not ready. Last answer: ${body:-none}"
  sleep "$delay"
done

echo "Verification FAILED: ${url} did not report version ${expected}."
exit 1
