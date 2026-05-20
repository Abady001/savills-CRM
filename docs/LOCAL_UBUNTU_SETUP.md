# Local Ubuntu Setup Guide

## Prerequisites

- **Bun** (v1.3+) — [bun.sh](https://bun.sh)
- **Git**
- No PostgreSQL required — development uses SQLite (file-based, zero config)

## Clone the Project

```bash
git clone <repository-url> mall-crm
cd mall-crm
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
The backend already has a `.env` file at `mini-services/crm-api/.env`:
```
CRM_DATABASE_URL=file:./prisma/dev.db
JWT_SECRET=mallcrm-super-secret-key-2024
JWT_EXPIRATION=24h
PORT=3001
```

**Do NOT change `CRM_DATABASE_URL`** for local development (SQLite).

### Frontend
The root `.env` is unused by the CRM app. The frontend uses `NEXT_PUBLIC_API_URL` to determine transport mode:
- **Not set** (default): Routes through Caddy sandbox gateway with `?XTransformPort=3001`
- **Set to URL** (e.g., `https://api.mallcrm.com`): Direct connection to backend (production)

For local development with both services running, leave `NEXT_PUBLIC_API_URL` unset.

## Database Setup

The backend uses SQLite at `mini-services/crm-api/prisma/dev.db`. If the database file does not exist:

```bash
cd mini-services/crm-api

# Generate Prisma client
bunx prisma generate

# Push schema to database (creates tables)
bun run prisma:push

# Seed with test data (users, malls, units, leads, clients, contracts)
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
# Output: 🚀 Mall CRM API running on http://localhost:3001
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
| Next.js Frontend | 3000 | Web application |
| NestJS Backend | 3001 | REST API |

## Seed User Credentials

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@mallcrm.com | Admin@123 |
| Sales | sales@mallcrm.com | Sales@123 |
| Sales Manager | salesmgr@mallcrm.com | SalesMgr@123 |
| Finance | finance@mallcrm.com | Finance@123 |
| Viewer | viewer@mallcrm.com | Viewer@123 |

## Health Verification

```bash
# Check backend is running
curl -s http://localhost:3001/auth/login \
  -X POST -H 'Content-Type: application/json' \
  -d '{"email":"admin@mallcrm.com","password":"Admin@123"}' \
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
Ensure the backend is running on port 3001. The frontend relies on the Caddy gateway for local routing. If running without Caddy (e.g., local Ubuntu), you may need to set `NEXT_PUBLIC_API_URL=http://localhost:3001` in the frontend `.env`.
