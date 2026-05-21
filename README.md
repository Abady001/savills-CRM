# Property CRM — Contract Management System

A comprehensive property retail space management system covering inventory, sales CRM, leasing, contracts, payment tracking, approval workflows, floor plans, and dashboards.

## Current Status
- **Milestone:** MVP ready for UAT
- **Test Baseline:** 302/302 automated tests passing
- **Lint:** Clean

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 16 (App Router), TypeScript, Tailwind CSS 4, shadcn/ui |
| Backend | NestJS REST API (port 3001) |
| Database | Prisma ORM, SQLite (dev), PostgreSQL (production target) |
| Auth | JWT, 5 roles (Admin, Sales, Sales Manager, Finance, Viewer) |
| State | Zustand (client) |

## Core Modules
- Inventory: Properties, Floors, Units
- Sales CRM: Leads, Unit Interests, Reservations
- Leasing: Clients, Contracts, Pricing Engine
- Finance: Payment Schedules, Approval Workflow
- Analytics: Dashboard KPIs, Floor Plans

## Quick Start
See [docs/LOCAL_UBUNTU_SETUP.md](docs/LOCAL_UBUNTU_SETUP.md)

## Documentation
- [CLAUDE.md](CLAUDE.md) — AI agent orientation
- [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md)
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- [docs/BUSINESS_WORKFLOWS.md](docs/BUSINESS_WORKFLOWS.md)
- [docs/LOCAL_UBUNTU_SETUP.md](docs/LOCAL_UBUNTU_SETUP.md)
- [docs/TESTING_GUIDE.md](docs/TESTING_GUIDE.md)
- [docs/API_OVERVIEW.md](docs/API_OVERVIEW.md)
- [docs/RBAC_AND_PERMISSIONS.md](docs/RBAC_AND_PERMISSIONS.md)
- [docs/ENVIRONMENT_VARIABLES.md](docs/ENVIRONMENT_VARIABLES.md)
- [docs/UAT_PLAYBOOK.md](docs/UAT_PLAYBOOK.md)
- [docs/KNOWN_ISSUES_AND_HARDENING.md](docs/KNOWN_ISSUES_AND_HARDENING.md)
- [docs/REPO_MAP.md](docs/REPO_MAP.md)
- [docs/LOCAL_TEST_SESSION_CHECKLIST.md](docs/LOCAL_TEST_SESSION_CHECKLIST.md)

## License
Proprietary — All rights reserved.
