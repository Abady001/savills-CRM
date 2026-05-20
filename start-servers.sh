#!/bin/bash
# Start both Mall CRM servers
cd /home/z/my-project/mini-services/crm-api
CRM_DATABASE_URL="file:./prisma/dev.db" bun index.ts &
CRM_PID=$!

cd /home/z/my-project
bun run dev &
NEXT_PID=$!

echo "CRM API PID: $CRM_PID (port 3001)"
echo "Next.js PID: $NEXT_PID (port 3000)"

# Keep script running to maintain processes
wait
