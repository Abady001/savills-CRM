#!/bin/bash
# Start both Property CRM servers.
# Run from anywhere — uses the script's own directory as the repo root.
REPO_ROOT="$(cd "$(dirname "$0")" && pwd)"

cd "$REPO_ROOT/mini-services/crm-api"
bun run dev &
CRM_PID=$!

cd "$REPO_ROOT"
bun run dev &
NEXT_PID=$!

echo "CRM API PID: $CRM_PID (port 3001)"
echo "Next.js PID: $NEXT_PID (port 3000)"

# Keep script running until Ctrl-C or both processes exit
wait
