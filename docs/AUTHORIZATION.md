# Authorization matrix

REST authorization is enforced by the route middleware and controller ownership checks. Socket rooms are joined only after checking order ownership.

| REST route | Allowed roles | Ownership / restrictions |
|---|---|---|
| `POST /api/auth/register` | Public | Creates a `user`; role and account state are server-assigned. |
| `POST /api/auth/login` | Public | Active accounts only; failures share one response. |
| `GET /api/auth/me` | Authenticated | Returns the current account only. |
| `POST /api/orders` | `user` | Creates for the authenticated customer only. |
| `GET /api/orders` | `user`, `agent`, `admin` | Users see own orders; agents see assigned orders; admins see all. |
| `GET /api/orders/:id` | `user`, `agent`, `admin` | Customer, assigned agent, or admin. |
| `GET /api/orders/:id/history` | `user`, `agent`, `admin` | Customer, assigned agent, or admin. |
| `PATCH /api/orders/:id/assign` | `admin` | Assigns an active, available agent to an unassigned `PLACED` order. |
| `PATCH /api/orders/:id/status` | `agent`, `admin` | Agent must own assignment; only configured transitions are accepted. |
| `PATCH /api/orders/:id/cancel` | `user`, `admin` | User may cancel own `PLACED`/`ASSIGNED` orders; admin may cancel non-final orders. |
| `PATCH /api/orders/:id/rate` | `user` | Customer may rate own delivered order once. |
| `GET /api/admin/users` | `admin` | Lists accounts; passwords are excluded. |
| `GET /api/admin/agents` | `admin` | Lists agents and aggregate active-order counts. |
| `PATCH /api/admin/users/:id/active` | `admin` | May change another account's active state; cannot deactivate self. |
| `POST /api/admin/agents` | `admin` | Creates an agent; role is assigned by the server. |
| `PATCH /api/agents/me/availability` | `agent` | Changes only the authenticated agent's availability. |
| `GET /api/reports/summary` | `admin` | Aggregate report; no account-level row ownership. |
| `GET /api/reports/orders-per-day` | `admin` | Aggregate report; no account-level row ownership. |
| `GET /api/reports/agents` | `admin` | Aggregate report; no account-level row ownership. |
| `GET /api/reports/recent-activity` | `admin` | Recent global status log. |
| `GET /api/health` | Public | Reports only server and database availability. |

| Socket event | Allowed roles | Ownership / restrictions |
|---|---|---|
| `order:join` | Authenticated | Customer, currently assigned agent, or admin for that order. |
| `order:leave` | Authenticated | Leaves the named room; no data is disclosed. |
| `agent:location` | `agent` | Agent must be assigned to an order in `PICKED_UP` or `IN_TRANSIT`; coordinates are range-validated and rate-limited. |
| `location:update` (server outbound) | Joined order room and admins | Contains the active order's current location. |
| `order:status` (server outbound) | Joined order room and admins | Contains status changes. |
| `order:new` (server outbound) | Admins | Contains a newly created order summary. |
| `notification` (server outbound) | Relevant customer or agent | Emitted for status changes and assignments. |

Every REST request requires a valid, active account except public routes. Socket tokens are checked at connection and active-account state is rechecked on every client event.
