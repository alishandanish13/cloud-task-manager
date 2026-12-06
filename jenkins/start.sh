#!/usr/bin/env bash
# Builds and starts Jenkins.  Usage: bash jenkins/start.sh
set -euo pipefail
cd "$(dirname "$0")"

# On Linux, Jenkins needs the number of the "docker" group to use Docker.
# Docker Desktop (Windows, macOS) uses group 0.
DOCKER_GID="$(getent group docker 2>/dev/null | cut -d: -f3 || true)"
export DOCKER_GID="${DOCKER_GID:-0}"

docker compose up --detach --build

echo
echo "Jenkins is starting: http://localhost:8080"
echo "First-time password:"
echo "  docker exec jenkins cat /var/jenkins_home/secrets/initialAdminPassword"
echo "Stop Jenkins later with:  docker stop jenkins"
