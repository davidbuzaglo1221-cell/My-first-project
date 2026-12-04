#!/usr/bin/env bash
# Starts the official local Comfy MCP server (Comfy-Org/comfy-mcp) for Claude Code.
# If this container has no studio install yet, run studio/scripts/setup.sh first.
V="${COMFY_ENV_DIR:-/home/user/comfy-env}/venv"
if [ ! -x "$V/bin/comfy-mcp" ]; then
  echo "comfy-mcp not installed: run studio/scripts/setup.sh" >&2
  exit 1
fi
export COMFY_BIN="${COMFY_BIN:-$V/bin/comfy}"
exec "$V/bin/comfy-mcp" "$@"
