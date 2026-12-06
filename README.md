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
