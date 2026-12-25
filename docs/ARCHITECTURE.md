# System architecture

```mermaid
flowchart TB
  subgraph Browser["Browser: React and Vite"]
    Pages["Role-based pages"]
    ClientState["Auth, API, toast, and socket contexts"]
    MapUI["Leaflet maps and charts"]
    Pages --> ClientState
    Pages --> MapUI
  end
  subgraph NodeService["Node.js service"]
    Express["Express routes and middleware"]
    Controllers["REST controllers"]
    SocketIO["Socket.IO handlers"]
    Schemas["Mongoose models"]
    Express --> Controllers
    Controllers --> Schemas
    SocketIO --> Schemas
  end
  Database[("MongoDB")]
  Tiles["OpenStreetMap tiles"]
  Search["Nominatim address search"]
  ClientState -->|HTTPS JSON and bearer JWT| Express
  ClientState <-->|Socket.IO handshake JWT and events| SocketIO
  Schemas --> Database
  MapUI --> Tiles
  MapUI --> Search
```

## Components

- **React/Vite client:** role-separated user, agent, and admin routes; shared login state, toasts, Axios API client, and Socket.IO connection.
- **Express API:** JSON-only REST surface with authentication/role middleware, request-size cap, input safety middleware, rate limits, CORS allowlist, and centralized errors.
- **Controllers:** apply validation, ownership checks, business rules, database writes, and event emission.
- **Socket.IO:** handshake authentication, user/admin/order rooms, order subscription authorization, active-user rechecks, and throttled location events.
- **Mongoose models:** `User`, `Order`, `StatusLog`, and `Location` are persisted in MongoDB. Order creation allocates a readable order code using the `orderCounters` collection.
- **Map providers:** Leaflet displays maps; the browser queries public Nominatim for text address lookup and OpenStreetMap tile servers for tiles.

## Request and real-time data flow

1. The client sends REST JSON to `/api` with its bearer JWT (except registration/login/health).
2. Express applies Helmet, CORS, body-size checks, NoSQL key rejection, and API rate limiting.
3. Route middleware authenticates an active account and checks role; controller validation and ownership checks scope the operation.
4. Mongoose reads/writes MongoDB. The API returns JSON and emits relevant order/notification events when appropriate.
5. Socket clients authenticate with the handshake JWT. On `agent:location`, the server validates the agent/order/status and coordinates, updates current agent position, periodically stores a historical point, then emits to the authorized order room and admins.

## End-to-end order flow

```mermaid
sequenceDiagram
  actor User
  actor Admin
  actor Agent
  participant API as Express and Socket.IO
  participant DB as MongoDB
  User->>API: Place order with pickup and drop coordinates
  API->>DB: Create PLACED order and first status log
  Admin->>API: Assign available agent
  API->>DB: Conditional update from PLACED to ASSIGNED
  Agent->>API: Mark PICKED_UP
  Agent->>API: Mark IN_TRANSIT
  Agent->>API: Send opt-in GPS coordinates
  API->>DB: Update agent position and append periodic location
  API-->>User: Live location and status in authorized order room
  API-->>Admin: Live location and status in admins room
  Agent->>API: Mark DELIVERED
  API->>DB: Store deliveredAt and status log
  User->>API: Optionally rate delivered order
```

## Scalability and operations

- Order listing and user listing use page/limit pagination; order list page size is capped at 50. Admin live-monitor UI pages through active orders in batches.
- Compound indexes support status/customer/agent plus recent placed-order listing. See [database indexes](DATABASE.md#indexes).
- `Location` history uses an order/timestamp index and a seven-day MongoDB TTL index. TTL deletion is asynchronous and is not an exact-time purge guarantee.
- Socket.IO rooms keep customer/agent/order broadcasts scoped. For multiple server instances, configure a shared Socket.IO adapter such as Redis; sticky sessions may also be needed depending on transport/load-balancer setup. The current repository does not install or configure Redis.
- Socket event counters and location-persistence throttling currently live in process memory, so each instance tracks its own limits. Use shared distributed state for consistent multi-instance limits.
- No deployment manifests are present. Refer to the Render/Vercel/Atlas deployment targets in the [root README](../README.md).

## Design decisions

- **Socket.IO:** enables authenticated, bidirectional updates and room-targeted fan-out without polling the order endpoint continuously.
- **MongoDB/Mongoose:** document-shaped order/address/location data maps to the schemas, while refs connect accounts, orders, and status history. This does not imply a cross-document transaction for lifecycle operations.
- **Location TTL:** bounds historical coordinate retention in the collection; current agent location is separately stored on the User document.
- **Throttling:** limits auth/API abuse, socket event volume, accepted agent location updates, and historical location writes to reduce avoidable work and storage.

See [API reference](API.md), [Socket.IO events](SOCKETS.md), and [database](DATABASE.md).
