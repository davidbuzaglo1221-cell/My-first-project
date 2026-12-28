#!/usr/bin/env bash
# Starts Postiz on this computer from the official Docker Compose files. Then open http://localhost:4007
set -euo pipefail
cd "$(dirname "$0")"
[ -d official ] || { git clone -q https://github.com/gitroomhq/postiz-docker-compose official; git -C official checkout -q dd4969e5e694cd009619a0d53cff14c21104580b; }
cp docker-compose.override.yaml official/
[ -f official/.env ] || { umask 077; echo "JWT_SECRET=$(openssl rand -hex 32)" > official/.env; }
cd official && docker compose up -d
