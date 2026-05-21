# Environment Variables — Property CRM

## Template Files

| Template | Copy to | Purpose |
|----------|---------|---------|
| `mini-services/crm-api/.env.example` | `mini-services/crm-api/.env` | Backend runtime config |
| `.env.example` | `.env.local` | Frontend transport mode (optional) |

## Backend Variables

**File:** `mini-services/crm-api/.env`
**Template:** `mini-services/crm-api/.env.example`

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `CRM_DATABASE_URL` | Yes | `file:./prisma/dev.db` | Database connection URL. Dev: SQLite file. Production: PostgreSQL connection string. |
| `JWT_SECRET` | Yes | — | Secret for JWT token signing. **Must be set. Use a strong random value in production.** |
| `JWT_EXPIRATION` | No | `24h` | JWT token expiration. |
| `PORT` | No | `3001` | NestJS API listen port. |

### Production JWT Configuration
For production, `JWT_SECRET` must be a cryptographically random string (32+ characters). Generate with:
```bash
openssl rand -base64 32
```

### Production Database
For PostgreSQL, set:
```
CRM_DATABASE_URL=postgresql://user:password@host:5432/propertycrm
```
Then switch the Prisma provider in `schema.prisma` from `sqlite` to `postgresql` and update ID fields to `@default(uuid())`.

## Frontend Variables

**File:** `.env.local` at project root (create if needed; not tracked by git)
**Template:** `.env.example`

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `NEXT_PUBLIC_API_URL` | No | (unset) | Base URL for API requests. When set, requests go directly to this URL. When unset, requests route through the Caddy sandbox gateway with `?XTransformPort=3001`. |

### Transport Modes

**Option A — Direct (recommended for local Ubuntu)**

Set `NEXT_PUBLIC_API_URL=http://localhost:3001` in `.env.local`. The frontend on port 3000 calls
the backend directly. No Caddy required.

**Option B — Caddy sandbox gateway**

Leave `NEXT_PUBLIC_API_URL` unset. The frontend appends `?XTransformPort=3001` to all API calls
and Caddy (port 81) routes them to the backend. Access the app at `http://localhost:81`.

**Option C — Production**

Set `NEXT_PUBLIC_API_URL=https://api.your-domain.com`. API calls go directly to the hosted
backend. No Caddy or XTransformPort used.

## Security Notes
- Never commit real JWT secrets to version control
- `mini-services/crm-api/.env` contains dev-only values — do not use in production
- Production secrets should be managed via environment injection or a secrets manager
