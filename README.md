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

## Authentication tests

The integration suite uses a real PostgreSQL database, not a mock. Create a dedicated test database whose name contains `test`, apply migrations to it, then set `AUTH_TEST_DATABASE_URL` and `AUTH_TEST_JWT_SECRET`. The suite refuses database names without `test` and deletes only the unique test user it creates.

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
- `server/src/services/` — Reserved for real application services as features are added
