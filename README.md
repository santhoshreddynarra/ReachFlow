# ReachFlow

ReachFlow is an independent outreach platform with a React/Vite client and an Express API.

## Requirements

- Node.js 22.12 or newer
- PostgreSQL for features that access the database

## Development

Install dependencies from the project root:

```sh
npm install
```

In one terminal, start the API:

```sh
npm run dev:server
```

In a second terminal, start the client:

```sh
npm run dev:client
```

The Vite development server proxies `/api` requests to `http://localhost:3000`. Check the API at `http://localhost:3000/api/health`.

To configure PostgreSQL, copy `.env.example` to `.env` and set the connection values for your local database. The health endpoint checks that the API is running; it does not require a database connection.

## Production

Build the client and start the API server from the project root:

```sh
npm run build
npm start
```

The server serves the built client from `client/dist` and handles API requests under `/api`.

## Project structure

- `client/` — React, TypeScript, Vite, and Tailwind CSS frontend
- `server/src/config/` — PostgreSQL connection pool configuration
- `server/src/controllers/` — HTTP request handlers
- `server/src/middleware/` — API error and not-found handling
- `server/src/routes/` — Express route definitions
- `server/src/services/` — Reserved for real application services as features are added
