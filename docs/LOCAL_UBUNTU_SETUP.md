# Local Ubuntu Setup Guide

## Prerequisites

- **Bun** (v1.3+) — [bun.sh](https://bun.sh)
- **Git**
- No PostgreSQL required — development uses SQLite (file-based, zero config)

## Clone the Project

```bash
git clone <repository-url> property-crm
cd property-crm
```

## Install Dependencies

```bash
# Frontend (project root)
bun install

# Backend (CRM API)
cd mini-services/crm-api
bun install
cd ../..
```

## Environment Configuration

### Backend
Create `mini-services/crm-api/.env` from the provided example:

```bash
cp mini-services/crm-api/.env.example mini-services/crm-api/.env
```

The default values work for local SQLite development. Do not change `CRM_DATABASE_URL` for local dev.

### Frontend — choose one transport mode

**Option A — Direct access (recommended for local Ubuntu without Caddy)**

Create a `.env.local` at the project root:

```bash
echo "NEXT_PUBLIC_API_URL=http://localhost:3001" > .env.local
```

Then access the app at `http://localhost:3000`.

**Option B — Caddy sandbox gateway**

Leave `NEXT_PUBLIC_API_URL` unset (no `.env.local` needed). The frontend will append
`?XTransformPort=3001` to all API calls and Caddy will route them to the backend.
Access the app at `http://localhost:81`.

> **Note:** Option A is the straightforward choice for a plain Ubuntu local setup.
> Option B requires Caddy to be running and is the default in the sandbox environment.

## Database Setup

The backend uses SQLite at `mini-services/crm-api/prisma/dev.db`. If the database file does not exist:

```bash
cd mini-services/crm-api

# Generate Prisma client
bunx prisma generate

# Push schema to database (creates tables)
bun run prisma:push

# Seed with test data (users, properties, units, leads, clients, contracts)
bun run seed
```

If you need to reset the database:
```bash
rm prisma/dev.db
bun run prisma:push
bun run seed
```

## Start the Services

### Terminal 1 — Backend
```bash
cd mini-services/crm-api
bun run dev
# Output: 🚀 Property CRM API running on http://localhost:3001
```

### Terminal 2 — Frontend
```bash
# From project root
bun run dev
# Output: ✓ Ready on http://localhost:3000
```

## Ports

| Service | Port | Purpose |
|---------|------|---------|
| Next.js Frontend | 3000 | Web application (direct, Option A) |
| NestJS Backend | 3001 | REST API |
| Caddy Gateway | 81 | Proxy for sandbox mode (Option B) |

## Seed User Credentials

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@propertycrm.com | Admin@123 |
| Sales | sales@propertycrm.com | Sales@123 |
| Sales Manager | salesmgr@propertycrm.com | SalesMgr@123 |
| Finance | finance@propertycrm.com | Finance@123 |
| Viewer | viewer@propertycrm.com | Viewer@123 |

## Health Verification

```bash
# Check backend is running
curl -s http://localhost:3001/auth/login \
  -X POST -H 'Content-Type: application/json' \
  -d '{"email":"admin@propertycrm.com","password":"Admin@123"}' \
  | python3 -c "import sys,json; d=json.load(sys.stdin); print('OK' if d.get('data',{}).get('accessToken') else 'FAIL')"

# Check frontend is running
curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/
# Expected: 200
```

## Run Tests

```bash
cd mini-services/crm-api
bun test              # All 302 tests
bun test tests/sprint-5.test.ts  # Specific suite
```

## Run Lint

```bash
bun run lint           # From project root
```

## Common First-Run Issues

### "Server not reachable" (test failures)
The backend must be running before executing tests:
```bash
cd mini-services/crm-api && bun run dev &
sleep 3
bun test
```

### "prisma/dev.db not found"
Run `bun run prisma:push` from the backend directory.

### "Module not found" errors
Run `bun install` in both the project root and `mini-services/crm-api/`.

### Port already in use
Kill existing processes:
```bash
lsof -ti:3000 | xargs kill -9  # Frontend
lsof -ti:3001 | xargs kill -9  # Backend
```

### Frontend API calls return 404
Ensure the backend is running on port 3001. If you are using direct access (Option A), confirm
`NEXT_PUBLIC_API_URL=http://localhost:3001` is set in `.env.local`. If using Caddy (Option B),
confirm Caddy is running on port 81 and access the app at `http://localhost:81`, not port 3000.
