# Real-Time Delivery Tracking & Order Management System

ParcelFlow is a web-based delivery workflow for customers, delivery agents, and administrators. Customers create orders with map-based pickup and drop-off coordinates, admins assign available agents, and agents advance order status while optionally sharing browser GPS coordinates over Socket.IO. Admins can view current active deliveries and date-filtered order reports.

## Live demo

- Frontend: `<frontend-url>`
- Backend: `<backend-url>`
- Demo credentials (placeholders only): User `<demo-user-email>` / `<demo-user-password>`; Agent `<demo-agent-email>` / `<demo-agent-password>`; Admin `<demo-admin-email>` / `<demo-admin-password>`. Create your own accounts and replace these locally; no shared credentials are provided. Use the one-time admin creation script for production admin setup.

## Features by role

### User

- Register and sign in; view own profile.
- Create orders by searching addresses or setting pickup/drop pins on a Leaflet map.
- View, search, filter, paginate, and track own orders; see status history and permitted location history.
- Cancel own orders while `PLACED` or `ASSIGNED`; rate own delivered orders once (1–5).

### Delivery Agent

- View assigned active and completed deliveries; set availability for new assignments.
- Open a delivery, view pickup/drop addresses and directions, and advance only the next allowed status.
- Opt in to browser geolocation sharing while the order is `PICKED_UP` or `IN_TRANSIT`.

### Admin

- View report dashboard, filter order activity by date, and see an active-delivery map.
- Search/filter/paginate orders, assign active available agents, and cancel non-final orders.
- List users and agents, activate/deactivate accounts (not own account), and create agent accounts.
- Review aggregate reports and recent status activity.

## Technology stack

| Area | Technology in this repository |
|---|---|
| Frontend | React, React Router, Vite, Tailwind CSS |
| Backend | Node.js ES modules, Express |
| Database | MongoDB with Mongoose |
| Real-time | Socket.IO and socket.io-client |
| Maps | Leaflet / React Leaflet; OpenStreetMap tiles and Nominatim address search |
| Charts | Recharts |
| Hosting | Deployment targets described below: Vercel (client), Render (server), MongoDB Atlas (database); deployment config is not included in this repository |

## Architecture

```mermaid
flowchart LR
  Browser["React browser app"] -->|REST JSON with JWT| API["Express API"]
  Browser <-->|Socket.IO with JWT| Socket["Socket.IO server"]
  API --> Models["Mongoose models"]
  Socket --> Models
  Models --> DB[("MongoDB")]
  Browser --> Maps["OpenStreetMap tiles and Nominatim"]
```

See [System architecture](docs/ARCHITECTURE.md) for request flows and scaling notes.

## Project structure

```text
client/
  public/
  src/
    api/             Axios API client
    components/      Shared UI, forms, maps, and dialogs
    context/         Authentication, socket, and toast providers
    hooks/           Data fetching, tracking, and location-sharing hooks
    layouts/         Authenticated application shell
    pages/
      admin/         Dashboard, orders, users, monitoring, reports
      agent/         Delivery list and detail
      auth/          Sign-in and registration
      user/          Order creation, list, history, tracking
    utils/           Formatting, routing, storage, and date helpers
server/
  config/            Startup environment configuration
  controllers/       REST request handlers
  middleware/        Authentication, validation, safety, and logging
  models/            User, Order, StatusLog, Location schemas
  routes/            REST route declarations and role guards
  scripts/           Admin creation, seeding, simulation, socket check
  sockets/           Socket.IO authentication and events
  tests/             Vitest/Supertest API tests
  utils/             JWT, status transitions, and status history
docs/                API, architecture, data, testing, and demo guides
```

## Getting started

### Prerequisites

- Node.js compatible with the installed Vite/Vitest versions (Node.js 20+ recommended).
- npm.
- A MongoDB instance, local or hosted.
- A modern browser. GPS sharing requires a secure context (HTTPS or localhost) and user permission.

### Clone and install

```sh
git clone <repository-url>
cd delivery-tracking-system
cd server
npm install
cd ../client
npm install
```

### Environment variables

`server/.env.example` lists the server variable names. Copy it to `server/.env` for local development and fill values in your own environment; never commit `.env` files.

| Variable | Used by | Description |
|---|---|---|
| `MONGO_URI` | Server | MongoDB connection URI and database name. |
| `JWT_SECRET` | Server | JWT signing secret; production requires at least 32 characters. |
| `CLIENT_URL` | Server | Allowed CORS origin(s), comma-separated when using multiple client origins. |
| `PORT` | Server | HTTP listening port, integer 1–65535. |
| `TRUST_PROXY` | Server, optional | `true`, `false`, or a non-negative proxy hop count; configure for the hosting proxy. |
| `VITE_API_URL` | Client build | Backend origin (the client adds `/api` to its request paths). |
| `VITE_SOCKET_URL` | Client build | Socket.IO server origin. |
| `SEED_ADMIN_EMAIL` | `npm run seed` | Email for the local seed administrator. |
| `SEED_ADMIN_PASSWORD` | `npm run seed` | Password for the local seed administrator. |
| `SEED_AGENT_PASSWORD` | `npm run seed` | Password assigned to seed-created agents. |

There is no client `.env.example` in this repository; define the two `VITE_` variables in `client/.env.local` locally or in the client build environment. The production admin script reads `MONGO_URI`, `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` from the process environment only; it does not load dotenv.

For production, provision the first admin once from `server/` with `npm run create-admin` after setting those four values in your own process environment. The script refuses to alter an existing account with the same normalized email.

### Run locally

From `server/`:

```sh
npm run dev
```

From `client/` in another terminal:

```sh
npm run dev
```

Open the Vite URL printed in the client terminal. The API health check is `/api/health`.

### Seed and test

Use `npm run seed` only with a development database and with the seed variables above. It creates a seed admin and agents if absent. `npm run seed:demo` requires existing customer and agent accounts; it creates 30 tagged demo orders and refuses to run in production. To remove only tagged demo orders, run `npm run seed:demo -- --clear`.

For the API suite, configure `MONGO_URI` for a disposable database in the server process environment, then from `server/` run:

```sh
npm test
```

The test setup derives a separate database name by appending `_test` and refuses to connect unless the resulting name ends in `_test`. See [Testing](docs/TESTING.md).

**Common mistake:** npm scripts are folder-specific. Run server commands from `server/` and client commands from `client/`; running `npm run` from the repository root does not select either package.

## Deployment summary

This repository contains no Render, Vercel, or Atlas deployment configuration. These are deployment targets and setup notes, not confirmation that a live instance exists.

- **MongoDB Atlas:** create a database and network/database user; set `MONGO_URI` in Render to the Atlas database URI. Restrict network access appropriately.
- **Render (server):** deploy the `server/` directory as a Node service, with build/install `npm install` and start `npm start`. Set `MONGO_URI`, `JWT_SECRET`, `CLIENT_URL`, `PORT` (Render supplies the port), and optionally `TRUST_PROXY`. Set `CLIENT_URL` to the deployed frontend origin.
- **Vercel (client):** deploy `client/` as a Vite app, build with `npm run build`, output `dist`. Set `VITE_API_URL` to the backend origin and `VITE_SOCKET_URL` to its Socket.IO origin. Configure SPA rewrites to serve the app entry for client routes.
- Configure the client URL and server CORS origins to match. Do not put database credentials or JWT signing secrets in client build variables.

## Security notes

- JWTs are signed as HS256, expire after seven days, and REST/socket authentication checks that the account is active.
- Passwords are stored with bcrypt through the User model's pre-save hook. Registration and admin-created agents require 8+ characters including a letter and number.
- REST routes use role checks and ownership checks; order state changes use conditional database updates.
- Login/register have a 10-attempt-per-15-minute limiter; the API has a separate general limiter.
- Helmet is enabled, CORS is restricted to configured client origins, and JSON request bodies are limited to 10 KB.
- Zod schemas validate supported inputs; unsafe `$`/dot keys are rejected before route handling, and search regex characters are escaped.
- See [Authorization](docs/AUTHORIZATION.md) and [API reference](docs/API.md) for route-specific policy.

## Known limitations and future enhancements

- Browser geolocation requires permission and a secure context; mobile and desktop browsers may throttle or pause GPS when a tab is backgrounded or the device sleeps.
- Address search and map tiles depend on public OpenStreetMap services and network availability.
- A free hosting tier, if selected, may sleep while idle and add cold-start latency; no hosting plan is configured in the repository.
- A tracking accuracy KPI is not computed. The agent UI can display browser-reported GPS accuracy, but the client sends only latitude/longitude and the server does not persist accuracy metadata.
- Payments, cash on delivery, multi-carrier logistics, and route optimization are not implemented.
- No separate phase-by-phase project brief is stored in this repository; phase-specific historical scope should be checked against the original brief rather than inferred from the current routes.
- Future enhancements from the project brief: native mobile apps for agents, AI route optimization, online payments and COD, advanced analytics, and third-party logistics integrations.
- For one-process scaling, current in-memory socket rate/persisted-location bookkeeping is instance-local. Multi-server Socket.IO deployment needs a shared adapter such as Redis and coordinated throttling.

## Screenshots

Add your own screenshots at these paths:

| Screen | Placeholder |
|---|---|
| Login | ![Login](docs/screenshots/login.png) |
| Place order | ![Place order](docs/screenshots/place-order.png) |
| My orders | ![My orders](docs/screenshots/my-orders.png) |
| Live tracking | ![Live tracking](docs/screenshots/live-tracking.png) |
| Agent deliveries | ![Agent deliveries](docs/screenshots/agent-deliveries.png) |
| Agent location sharing | ![Agent location sharing](docs/screenshots/agent-location-sharing.png) |
| Admin dashboard | ![Admin dashboard](docs/screenshots/admin-dashboard.png) |
| Admin orders | ![Admin orders](docs/screenshots/admin-orders.png) |
| Live monitor | ![Live monitor](docs/screenshots/live-monitor.png) |
| Reports | ![Reports](docs/screenshots/reports.png) |

## Documentation

Browse the [documentation index](docs/README.md).
