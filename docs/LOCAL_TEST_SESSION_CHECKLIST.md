# Local Test Session Checklist — Property CRM

Use this checklist after downloading the project to Ubuntu.

## 1. Install Dependencies

```bash
# Verify Bun is installed
bun --version

# Install frontend dependencies
bun install

# Install backend dependencies
cd mini-services/crm-api
bun install
cd ../..
```

**Pass:** Both `bun install` commands complete without errors.

## 2. Configure Environment

```bash
# Verify backend .env exists
cat mini-services/crm-api/.env
# Should show: CRM_DATABASE_URL, JWT_SECRET, JWT_EXPIRATION, PORT
```

**Pass:** `.env` file exists with all 4 variables.

## 3. Initialize Database

```bash
cd mini-services/crm-api
bunx prisma generate
bun run prisma:push
bun run seed
cd ../..
```

**Pass:** Seed script outputs user credentials and seed data counts without errors.

## 4. Start Backend

```bash
cd mini-services/crm-api
bun run dev &
sleep 3

# Verify backend responds
curl -s -o /dev/null -w "%{http_code}" http://localhost:3001/auth/login
# Expected: 405 (Method Not Allowed — GET on POST endpoint = server is running)
```

**Pass:** Backend responds (any HTTP status confirms server is running).

## 5. Start Frontend

```bash
bun run dev &
sleep 3

# Verify frontend responds
curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/
# Expected: 200
```

**Pass:** Frontend returns HTTP 200.

## 6. Login Test

Open a browser to `http://localhost:3000` and:
1. You should be redirected to `/login`
2. Login with: `admin@propertycrm.com` / `Admin@123`
3. You should be redirected to `/properties`
4. Sidebar should show user name and "Admin" badge

**Pass:** Login works, redirect to dashboard area.

## 7. Run Lint

```bash
bun run lint
```

**Pass:** No errors or warnings.

## 8. Run Full Test Suite

```bash
cd mini-services/crm-api
bun test
```

**Pass:** `302 pass, 0 fail` with summary `Ran 302 tests across 6 files`.

## 9. Verify Dashboard

Login as Admin:
1. Navigate to Dashboard
2. KPI cards should show numbers (property count, unit count, etc.)
3. Occupancy section should show bar chart or status cards
4. No JavaScript errors in browser console

**Pass:** Dashboard loads with data.

## 10. Quick Manual Flow

Login as Sales (`sales@propertycrm.com` / `Sales@123`):
1. Open Leads → verify list loads
2. Open Units → verify list loads with search
3. Open Reservations → verify list loads

**Pass:** All main pages load without errors.

## 11. Record Ubuntu-Specific Issues

If any step fails on Ubuntu, document:
- Ubuntu version (`lsb_release -a`)
- Bun version (`bun --version`)
- Exact error message
- Command that failed

## 12. All Checks Complete

| # | Check | Status |
|---|-------|--------|
| 1 | Dependencies installed | ☐ |
| 2 | Environment configured | ☐ |
| 3 | Database initialized | ☐ |
| 4 | Backend running | ☐ |
| 5 | Frontend running | ☐ |
| 6 | Login works | ☐ |
| 7 | Lint clean | ☐ |
| 8 | 302/302 tests pass | ☐ |
| 9 | Dashboard loads | ☐ |
| 10 | Main pages load | ☐ |
