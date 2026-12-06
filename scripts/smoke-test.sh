#!/usr/bin/env bash
# Starts the Docker image, checks that it answers, then removes the container.
# Usage: bash scripts/smoke-test.sh IMAGE EXPECTED_VERSION
set -euo pipefail

image="${1:?Give the image name}"
expected="${2:?Give the expected version}"
name="smoke-${expected}-$$"

cleanup() { docker rm -f "$name" >/dev/null 2>&1 || true; }
trap cleanup EXIT

docker run --detach --name "$name" "$image" >/dev/null

# The check runs inside the container, so it needs no open port.
for _ in $(seq 1 30); do
  body="$(docker exec "$name" wget -qO- http://127.0.0.1:3000/health 2>/dev/null || true)"
  if grep -q "\"version\":\"${expected}\"" <<<"$body"; then
    echo "Smoke test passed: $body"
    exit 0
  fi
  sleep 1
done

echo "Smoke test FAILED. Container logs:"
docker logs "$name"
exit 1
