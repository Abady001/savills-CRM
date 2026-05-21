# Database Migration Guide: SQLite → PostgreSQL

## Overview
The Property CRM backend is developed using SQLite for sandbox convenience. This guide explains how to migrate to PostgreSQL for production.

## Quick Migration Steps

### 1. Start PostgreSQL
```bash
# Using Docker Compose (recommended)
docker compose up -d

# Or use your own PostgreSQL instance
```

### 2. Switch Prisma Schema
Replace `prisma/schema.prisma` with `prisma/schema.postgresql.prisma`:
```bash
cp prisma/schema.postgresql.prisma prisma/schema.prisma
```

### 3. Configure Environment
```bash
cp .env.example .env
# Edit .env with your PostgreSQL connection string
```

### 4. Generate Prisma Client
```bash
bunx prisma generate
```

### 5. Run Migrations (first time)
```bash
# Create initial migration
bunx prisma migrate dev --name init

# For production:
bunx prisma migrate deploy
```

### 6. Seed Data
```bash
bun run prisma/seed.ts
```

### 7. Verify
```bash
bun run dev
curl -X POST http://localhost:3001/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@propertycrm.com","password":"Admin@123"}'
```

## Schema Differences (SQLite vs PostgreSQL)

| Aspect | SQLite (Sandbox) | PostgreSQL (Production) |
|--------|------------------|------------------------|
| Provider | `sqlite` | `postgresql` |
| ID Strategy | `cuid()` | `uuid()` |
| ID Type | `String` | `@db.Uuid` |
| Port | File-based | TCP 5432 |
| Connection | `file:./prisma/dev.db` | `postgresql://...` |

## Production Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `CRM_DATABASE_URL` | PostgreSQL connection string | Yes |
| `JWT_SECRET` | Strong random string for JWT signing | Yes |
| `JWT_EXPIRATION` | Token expiration (default: 24h) | No |
| `PORT` | Server port (default: 3001) | No |
| `NODE_ENV` | Set to `production` | Recommended |
