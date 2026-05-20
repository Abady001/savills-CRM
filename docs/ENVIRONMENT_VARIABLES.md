# Environment Variables — Mall CRM

## Backend Variables

**File:** `mini-services/crm-api/.env`

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `CRM_DATABASE_URL` | Yes | — | Database connection URL. Dev: `file:./prisma/dev.db` (SQLite). Production: PostgreSQL connection string. |
| `JWT_SECRET` | Yes | `crm-super-secret-jwt-key-change-in-production` | Secret for JWT token signing. **Must be overridden in production.** |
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
CRM_DATABASE_URL=postgresql://user:password@host:5432/mallcrm
```
Then switch the Prisma provider in `schema.prisma` from `sqlite` to `postgresql` and update ID fields to `@default(uuid())`.

## Frontend Variables

**File:** Project root `.env` (or system environment)

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `NEXT_PUBLIC_API_URL` | No | (empty) | Base URL for API requests. When set, requests go directly to this URL. When unset, requests route through the Caddy sandbox gateway with `?XTransformPort=3001`. |

### Transport Modes
- **Sandbox (default):** `NEXT_PUBLIC_API_URL` is not set. Frontend appends `?XTransformPort=3001` to all API calls. Caddy gateway routes to the NestJS backend.
- **Production:** Set `NEXT_PUBLIC_API_URL=https://api.your-domain.com`. API calls go directly to the backend. No Caddy gateway or XTransformPort needed.

## Root `.env`

The project root `.env` contains `DATABASE_URL=file:/home/z/my-project/db/custom.db`. This is used by the Next.js Prisma setup (not the CRM backend) and is not relevant to the CRM application's data layer.

## Security Notes
- Never commit real JWT secrets to version control
- The `.env` files contain dev-only values and should NOT be used in production
- Production secrets should be managed via environment injection or a secrets manager
