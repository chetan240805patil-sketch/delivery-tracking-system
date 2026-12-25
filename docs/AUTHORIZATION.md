# Authorization matrix

REST roles are enforced by `protect` and `authorize` route middleware plus controller ownership checks. All non-public REST endpoints require a valid JWT belonging to an active account. Order paths validate 24-hex-character ObjectIds.

## REST routes

| Route | Allowed caller | Ownership / restrictions |
|---|---|---|
| `POST /api/auth/register` | Public | Creates a `user`; request cannot choose role/account state. |
| `POST /api/auth/login` | Public | Only active accounts authenticate; unknown email, wrong password, and inactive account share the same 401 message. |
| `GET /api/auth/me` | Any authenticated active role | Returns the caller's profile only. |
| `GET /api/health` | Public | Reveals connected/not-connected state, not DB connection details. |
| `POST /api/orders` | `user` | Creates the order for the caller; server sets initial `PLACED` state. |
| `GET /api/orders` | `user`, `agent`, `admin` | User query is scoped to caller as customer; agent query scoped to caller as agent; admin sees all. |
| `GET /api/orders/:id` | `user`, `agent`, `admin` | Customer, assigned agent, or admin. |
| `GET /api/orders/:id/history` | `user`, `agent`, `admin` | Customer, assigned agent, or admin. |
| `PATCH /api/orders/:id/assign` | `admin` | Target agent must be active and available; order must still be `PLACED` and unassigned. Atomic conditional update prevents competing assignment success. |
| `PATCH /api/orders/:id/status` | `agent`, `admin` | Agent must be assigned to the order; only configured forward transitions are accepted. Conditional update requires the expected prior state. |
| `PATCH /api/orders/:id/cancel` | `user`, `admin` | User must own the order and may cancel only `PLACED`/`ASSIGNED`; admin may cancel any non-final state. |
| `PATCH /api/orders/:id/rate` | `user` | Caller must own a delivered order; rating 1–5 can be submitted once. |
| `GET /api/admin/users` | `admin` | Lists accounts, excluding passwords. |
| `GET /api/admin/agents` | `admin` | Lists agent accounts and computed active-order counts. |
| `PATCH /api/admin/users/:id/active` | `admin` | May change another account's active state; cannot deactivate own account. |
| `POST /api/admin/agents` | `admin` | Creates an agent; role is server-assigned. |
| `PATCH /api/agents/me/availability` | `agent` | Changes only the authenticated agent's availability. |
| `GET /api/reports/summary` | `admin` | Aggregate report over placed-date range. |
| `GET /api/reports/orders-per-day` | `admin` | Aggregate report over placed-date range. |
| `GET /api/reports/agents` | `admin` | Aggregate report over placed-date range. |
| `GET /api/reports/recent-activity` | `admin` | Reads latest 20 status log entries across orders. |

## Socket events

Socket connection requires a valid, unexpired HS256 JWT in `handshake.auth.token` and an active account. Every client event rechecks that account; deactivation is detected on the next client event and then the socket is disconnected. Events sent by the server are room-targeted as below.

| Event | Direction / allowed caller or recipient | Ownership / restrictions |
|---|---|---|
| `order:join` | Client → server; authenticated active user | Must be order customer, currently assigned agent, or admin. Joins `order:<id>`. |
| `order:leave` | Client → server; authenticated active user | Leaves the named room on that socket; the handler returns no order data. |
| `agent:location` | Client → server; `agent` | Must be assigned to order in `PICKED_UP` or `IN_TRANSIT`; bounded finite coordinates and per-socket throttling apply. |
| `order:new` | Server → `admins` room | New-order summary only. |
| `order:status` | Server → authorized `order:<id>` room and `admins` room | Status update summary. |
| `location:update` | Server → authorized `order:<id>` room and `admins` room | Accepted agent coordinates/timestamp. |
| `notification` | Server → customer or agent's `user:<id>` room | Customer receives status notification; assigned agent receives assignment notification. |

Each connection automatically joins its own `user:<id>` room; admins also join `admins`. Active status is rechecked on incoming client events, not continuously on outgoing delivery. See [Socket.IO event shapes, acknowledgements, and rate limits](SOCKETS.md).
