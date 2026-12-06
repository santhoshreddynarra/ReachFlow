# ReachFlow

ReachFlow is an independent outreach platform with a React/Vite client and an Express API.

## Requirements

- Node.js 22.12 or newer
- PostgreSQL 13 or newer

## PostgreSQL setup

Install PostgreSQL and make sure its service is running. Create a dedicated role and database (replace the database administration details with your local setup):

```sql
CREATE ROLE reachflow_user LOGIN;
\password reachflow_user
CREATE DATABASE reachflow OWNER reachflow_user;
```

Copy `.env.example` to `.env` in the project root and set `DATABASE_URL` to the connection URI for the role and database you created. Do not commit `.env`:

```sh
DATABASE_URL=postgresql://reachflow_user:<password>@localhost:5432/reachflow
```

URL-encode any reserved characters in the password. The example file contains no credentials.

Install dependencies and apply pending migrations from the project root:

```sh
npm install
npm run db:migrate
```

The migration runner applies numbered SQL files in `server/migrations` once, records them in `schema_migrations`, and runs each migration transactionally. `GET /api/health/database` checks PostgreSQL connectivity; it returns a clear unavailable response if `DATABASE_URL` is missing or the database cannot be reached. `GET /api/health` only checks the API process.

## Authentication

Set `JWT_SECRET` in the project-root `.env` to a randomly generated value of at least 32 bytes. Generate one locally with:

```sh
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

Set `CLIENT_ORIGIN` to the frontend origin allowed to make credentialed API requests. It defaults to `http://localhost:5173`; multiple trusted origins can be comma-separated. The API uses an HttpOnly, SameSite=Lax cookie, and adds the Secure attribute when `NODE_ENV=production`. JWTs expire after 15 minutes. Active sessions are recorded in `auth_sessions` so logout revokes the token server-side; the migration adds this table without changing or deleting existing users.

Authentication endpoints:

- `POST /api/auth/register` — validates and creates a user, returning a password-free profile.
- `POST /api/auth/login` — verifies credentials, issues the HttpOnly cookie and returns a profile.
- `POST /api/auth/logout` — revokes the current session and clears the cookie.
- `GET /api/auth/me` — returns the authenticated profile or `401`.

Auth endpoints are rate-limited per process. Multi-instance deployments should configure a shared rate-limit store before scaling out.

## Lead management

Apply the pending migrations with `npm run db:migrate` before using lead management. Migration `003_lead_management.sql` adds first and last name, industry, location, and status columns without removing the existing lead name or changing existing rows. Existing names are backfilled where possible, and per-user case-insensitive email uniqueness remains enforced by PostgreSQL.

All lead endpoints require the authenticated HttpOnly session cookie:

- `GET /api/leads?page=1&limit=25&search=...` — list the current user's leads; search matches name, email, and company. Page size defaults to 25 and is capped at 100.
- `GET /api/leads/:id` — retrieve one owned lead.
- `POST /api/leads` — create a lead with first name, last name, and email; company, job title, website, industry, location, and notes are optional.
- `PUT /api/leads/:id` — replace a lead's editable fields.
- `DELETE /api/leads/:id` — delete an owned lead.
- `POST /api/leads/import` — import a multipart CSV file using the `file` field.

CSV files must be UTF-8, no larger than 5 MB, and contain at most 2,000 data rows. Required headers are `First Name`, `Last Name`, and `Email`; optional headers are `Company`, `Job Title`, `Website`, `Industry`, `Location`, and `Notes`. Header matching ignores case, spaces, underscores, and hyphens. The response includes imported, skipped, and failed counts plus row-level reasons. Duplicate emails are skipped per user, and invalid rows are reported without preventing valid rows from importing. Lead status currently defaults to `new`.

## Campaign management

Apply migrations with `npm run db:migrate` before using campaigns. Migration `004_campaign_management.sql` adds the campaign subject and body fields, supports the `scheduled` status, and adds indexes for user-owned campaign and recipient listings. It is additive and preserves existing campaigns; `archived` remains readable for legacy records.

All campaign endpoints require the authenticated session cookie and are scoped to the logged-in user:

- `GET /api/campaigns?page=1&limit=25&search=...&status=draft` — list campaigns with optional name search and status filter.
- `GET /api/campaigns/:id` — retrieve an owned campaign and its recipient count.
- `POST /api/campaigns` — create a campaign with a name, subject, body, and optional description/status.
- `PUT /api/campaigns/:id` — update an owned campaign.
- `DELETE /api/campaigns/:id` — delete an owned campaign and its recipient selections.
- `POST /api/campaigns/:id/recipients` — add 1–100 owned lead IDs. Existing and repeated recipients are skipped, and the response reports added, skipped, and total recipient counts.
- `GET /api/campaigns/:id/recipients?page=1&limit=25&search=...` — list and search an owned campaign's recipients.
- `DELETE /api/campaigns/:id/recipients/:recipientId` — remove a recipient from an owned campaign.

The campaign workspace supports draft editing, status filtering, lead search/selection, recipient removal, and campaign deletion. Status values are organizational metadata only: ReachFlow does not send emails or perform scheduling or automated follow-ups.

## Integration tests

The integration suite uses a real PostgreSQL database, not a mock. Create a dedicated test database whose name contains `test`, apply migrations to it, then set `AUTH_TEST_DATABASE_URL` and `AUTH_TEST_JWT_SECRET`. The suite refuses database names without `test` and deletes only the unique test users it creates. Tests cover authentication and lead CRUD, ownership isolation, search, pagination, CSV row reporting, malformed uploads, upload size limits, campaign CRUD, status/search pagination, recipient selection and removal, duplicate handling, and persistence across server listener restarts.

PowerShell example:

```powershell
$env:AUTH_TEST_DATABASE_URL = "postgresql://reachflow_test:<password>@localhost:5432/reachflow_test"
$env:DATABASE_URL = $env:AUTH_TEST_DATABASE_URL
$env:AUTH_TEST_JWT_SECRET = (node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))")
npm run db:migrate
npm test
```

## Development

In one terminal, start the API:

```sh
npm run dev:server
```

In a second terminal, start the client:

```sh
npm run dev:client
```

The Vite development server proxies `/api` requests to `http://localhost:3000`.

## Production

Build the client and start the API server from the project root:

```sh
npm run build
npm start
```

The server serves the built client from `client/dist` and handles API requests under `/api`.

## Project structure

- `client/` — React, TypeScript, Vite, and Tailwind CSS frontend
- `server/migrations/` — versioned SQL schema migrations
- `server/src/config/` — PostgreSQL connection pool configuration
- `server/src/controllers/` — HTTP request handlers
- `server/src/middleware/` — API error and not-found handling
- `server/src/routes/` — Express route definitions
- `server/src/scripts/` — database migration command
- `server/src/services/` — PostgreSQL-backed application services
