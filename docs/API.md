# REST API reference

Base path: `/api`. JSON request bodies are limited to 10 KB. Routes are protected by a general API rate limit; `POST /auth/login` and `POST /auth/register` also share a stricter 10-attempt-per-15-minute IP limit. Authenticated calls use `Authorization: Bearer <access-token>`. The token is an HS256 JWT; inactive accounts are rejected.

## Standard responses and errors

Successful responses use JSON with `success: true`, generally also a `message` and a route-specific result:

```json
{
  "success": true,
  "message": "Example completed",
  "result": {}
}
```

Failures use:

```json
{
  "success": false,
  "message": "Explanation"
}
```

Common statuses:

| Status | Meaning / common message |
|---|---|
| `400` | Invalid field, query, ID, or state transition; examples include `Request contains an invalid field name`, `Invalid ID`, and route-specific validation text. |
| `401` | Missing/invalid/expired token (`Not authorized`) or invalid login (`Invalid email or password`). |
| `403` | Role/ownership denied (`Forbidden` or a route-specific message). |
| `404` | Missing record (`Order not found`, `User not found`) or unknown route (`Not found: <path>`). |
| `409` | Concurrent order change (`Order status has already changed`) or duplicate-key fallback (`A record with this value already exists`). Some known duplicate-email handlers return `400` with `Email is already registered`. |
| `413` | Request body exceeds 10 KB (`Request body must not exceed 10kb`). |
| `429` | Rate limit. Auth routes return `Too many authentication attempts. Try again in 15 minutes.` |
| `500` | Internal error. Production hides internal error messages as `Internal server error`. |
| `503` | Health endpoint when MongoDB is unavailable (`Database unavailable`). |

Unsafe keys beginning with `$` or containing `.` are rejected in body, query, and params. Unsupported object keys are not an invitation to rely on mass assignment; handlers select their accepted fields.

## Auth

### `POST /auth/register`

**Who:** Public.

**Body:** `name` non-empty string (trimmed); `email` valid email (trimmed/lowercased); `password` at least 8 characters and includes an ASCII letter and digit; optional `phone` string (trimmed). The server creates a `user` account.

```json
{
  "name": "Sample Customer",
  "email": "<your-email>",
  "password": "<your-password>",
  "phone": "<optional-phone>"
}
```

**Success `201`:** `{ "success": true, "token": "<access-token>", "user": { "id": "<user-id>", "name": "Sample Customer", "email": "<your-email>", "role": "user", "isAvailable": true } }`

**Errors:** `400` validation failure (`name: Name is required`, `email: A valid email is required`, or password constraint text); `400 Email is already registered`; `429` auth limiter.

### `POST /auth/login`

**Who:** Public.

**Body:** `email` valid email; `password` non-empty string. Email is normalized to lowercase.

```json
{ "email": "<your-email>", "password": "<your-password>" }
```

**Success `200`:** Same token and basic user shape as register, with the account's actual role and availability.

**Errors:** `400` validation failure; `401 Invalid email or password` for unknown account, wrong password, or inactive account; `429` auth limiter.

### `GET /auth/me`

**Who:** Any authenticated active account.

**Body/query:** None.

**Success `200`:** `{ "success": true, "user": { "id": "<user-id>", "name": "Sample User", "email": "<your-email>", "phone": "<optional-phone>", "role": "user", "isActive": true, "isAvailable": true, "currentLocation": null } }`. `currentLocation` can contain numeric `lat`, `lng`, and `updatedAt`.

**Errors:** `401 Not authorized`.

## Orders

All order routes require an active authenticated account. Valid `:id` values are 24-hex-character Mongo ObjectIds; invalid IDs return `400 Invalid ID`.

### `POST /orders`

**Who:** `user`.

**Body:** `pickup` and `drop` objects, each with a non-empty `address` string and finite numeric `lat` in `[-90, 90]` and `lng` in `[-180, 180]`; optional `packageDetails` of any JSON value. Customer, agent, rating, and status are assigned by the server.

```json
{
  "pickup": { "address": "Sample pickup", "lat": 19.076, "lng": 72.8777 },
  "drop": { "address": "Sample drop-off", "lat": 19.08, "lng": 72.89 },
  "packageDetails": "Sample parcel"
}
```

**Success `201`:** `{ "success": true, "message": "Order created", "order": { "_id": "<order-object-id>", "orderId": "ORD-000001", "status": "PLACED", "customer": { "name": "Sample Customer", "email": "<your-email>", "phone": "<optional-phone>" }, "agent": null, "pickup": {}, "drop": {} } }`

**Errors:** `400` body validation or unsafe-key rejection; `401`; `403` for non-users; `413`.

### `GET /orders`

**Who:** Any authenticated role. Users see only their own orders; agents see only orders assigned to them; admins see all.

**Query:** Optional `status` in `PLACED | ASSIGNED | PICKED_UP | IN_TRANSIT | DELIVERED | CANCELLED`; `page` positive integer (default `1`); `limit` positive integer, maximum `50` (default `10`); `search` trimmed string, maximum `100` characters (searched against order code as escaped, case-insensitive literal text).

**Success `200`:** `{ "success": true, "message": "Orders retrieved", "orders": [], "page": 1, "totalPages": 0, "total": 0 }`. Each order may include populated customer (`name email phone`) and agent (`name phone`).

**Errors:** `400` invalid query or unsafe key; `401`.

### `GET /orders/:id`

**Who:** Order customer, assigned agent, or admin.

**Body/query:** None.

**Success `200`:** `{ "success": true, "message": "Order retrieved", "order": { "_id": "<order-object-id>", "orderId": "ORD-000001", "status": "PLACED", "pickup": {}, "drop": {}, "customer": {}, "agent": null } }`

**Errors:** `400 Invalid ID`; `401`; `403 Forbidden`; `404 Order not found`.

### `GET /orders/:id/history`

**Who:** Order customer, assigned agent, or admin.

**Body/query:** None.

**Success `200`:** `{ "success": true, "message": "Order history retrieved", "history": [{ "order": "<order-object-id>", "status": "PLACED", "changedBy": { "name": "Sample User", "role": "user" }, "timestamp": "<ISO-date>" }], "locations": [] }`. Up to the newest 100 location records are returned oldest-to-newest.

**Errors:** `400 Invalid ID`; `401`; `403 Forbidden`; `404 Order not found`.

### `PATCH /orders/:id/assign`

**Who:** Admin.

**Body:** `agentId` string containing a 24-hex-character Mongo ObjectId.

```json
{ "agentId": "<agent-object-id>" }
```

The order must still be `PLACED` and unassigned; the selected account must be an active, available agent.

**Success `200`:** `{ "success": true, "message": "Order assigned", "order": { "_id": "<order-object-id>", "status": "ASSIGNED", "agent": { "name": "Sample Agent", "phone": "<optional-phone>" } } }`

**Errors:** `400` invalid ID/body, order not `PLACED` (`Only PLACED orders can be assigned`), or agent unavailable (`Agent must be active and available`); `401`; `403`; `404 Order not found`; `409 Order has already been assigned or changed`.

### `PATCH /orders/:id/status`

**Who:** Assigned agent or admin. Agent must be assigned to this order; admin may operate across orders.

**Body:** `status` one of the defined order statuses; optional `note` trimmed string up to 1000 characters. Only the next legal lifecycle transition is accepted.

```json
{ "status": "PICKED_UP", "note": "Sample note" }
```

**Success `200`:** `{ "success": true, "message": "Order status updated", "order": { "_id": "<order-object-id>", "status": "PICKED_UP" } }`

**Errors:** `400` invalid ID/body or `Invalid status transition from <current> to <requested>`; `401`; `403 You may update only orders assigned to you`; `404 Order not found`; `409 Order status has already changed`.

### `PATCH /orders/:id/cancel`

**Who:** Customer (own order) or admin.

**Body:** Optional `reason` trimmed string, up to 1000 characters.

```json
{ "reason": "Sample cancellation reason" }
```

Customers can cancel only `PLACED` or `ASSIGNED`; admins can cancel any non-final order. `DELIVERED` and `CANCELLED` are final.

**Success `200`:** `{ "success": true, "message": "Order cancelled", "order": { "_id": "<order-object-id>", "status": "CANCELLED" } }`

**Errors:** `400` invalid body, `You may cancel only your own orders`, or `Order in <status> status cannot be cancelled`; `401`; `403` for other roles; `404 Order not found`; `409 Order status has already changed`.

### `PATCH /orders/:id/rate`

**Who:** Customer who owns the order.

**Body:** `rating` integer from 1 through 5.

```json
{ "rating": 5 }
```

The order must be `DELIVERED`; rating is accepted once.

**Success `200`:** `{ "success": true, "message": "Order rated", "order": { "_id": "<order-object-id>", "status": "DELIVERED", "rating": 5 } }`

**Errors:** `400` invalid rating, `You may rate only your own orders`, `Only delivered orders can be rated`, or `Order has already been rated`; `401`; `403` for non-users; `404 Order not found`.

## Admin

All `/admin` routes require an active admin.

### `GET /admin/users`

**Query:** Optional `role` in `user | agent | admin`; `page` positive integer default `1`; `limit` positive integer max `50`, default `10`.

**Success `200`:** `{ "success": true, "message": "Users retrieved", "users": [], "page": 1, "totalPages": 0, "total": 0 }`. Password is excluded.

**Errors:** `400` invalid query/unsafe key; `401`; `403`.

### `GET /admin/agents`

**Query/body:** None. Returns all agent users, sorted by name, with `activeOrders` (count of orders in `ASSIGNED`, `PICKED_UP`, or `IN_TRANSIT`); password is excluded.

**Success `200`:** `{ "success": true, "message": "Agents retrieved", "agents": [{ "_id": "<agent-object-id>", "name": "Sample Agent", "role": "agent", "activeOrders": 1 }] }`

**Errors:** `401`; `403`.

### `PATCH /admin/users/:id/active`

**Body:** `isActive` boolean.

```json
{ "isActive": false }
```

Cannot deactivate the caller's own account.

**Success `200`:** `{ "success": true, "message": "User active status updated", "user": { "_id": "<user-id>", "isActive": false } }`

**Errors:** `400 Invalid ID`, invalid boolean, or `You cannot deactivate your own account`; `401`; `403`; `404 User not found`.

### `POST /admin/agents`

**Body:** `name` non-empty string; valid `email`; `password` at least 8 characters including a letter and digit; required non-empty `phone`. Server assigns role `agent`.

```json
{ "name": "Sample Agent", "email": "<your-email>", "password": "<your-password>", "phone": "<your-phone>" }
```

**Success `201`:** `{ "success": true, "message": "Agent created", "agent": { "_id": "<agent-id>", "name": "Sample Agent", "email": "<your-email>", "role": "agent" } }`

**Errors:** `400` validation or `Email is already registered`; `401`; `403`.

## Agents

### `PATCH /agents/me/availability`

**Who:** Agent.

**Body:** `isAvailable` boolean; it changes the caller's own availability.

```json
{ "isAvailable": true }
```

**Success `200`:** `{ "success": true, "message": "Availability updated", "isAvailable": true }`

**Errors:** `400 isAvailable must be a boolean`; `401`; `403`.

## Reports

All report routes require an active admin.

**Shared query:** Optional `from` and `to` valid ISO date strings (`YYYY-MM-DD` or a timestamp with timezone). Defaults are 30 days before the current time through now. A date-only `to` includes that entire UTC day. `from` after `to` returns `400 from must be less than or equal to to`. The range filters orders by `placedAt`.

### `GET /reports/summary`

**Success `200`:** `{ "success": true, "message": "Report summary retrieved", "totalOrders": 2, "ordersByStatus": { "PLACED": 0, "ASSIGNED": 0, "PICKED_UP": 0, "IN_TRANSIT": 0, "DELIVERED": 1, "CANCELLED": 1 }, "activeDeliveries": 0, "deliveredCount": 1, "cancelledCount": 1, "onTimeDeliveryRate": 100, "averageDeliveryMinutes": 45, "averageRating": 5, "ratingCount": 1 }`

`onTimeDeliveryRate`, `averageDeliveryMinutes`, or `averageRating` can be `null` when not computable.

**Errors:** `400` invalid dates or date order; `401`; `403`.

### `GET /reports/orders-per-day`

**Success `200`:** `{ "success": true, "message": "Daily order counts retrieved", "ordersPerDay": [{ "date": "2025-01-01", "count": 2 }] }`. Dates in the inclusive range are emitted with zero counts when empty.

**Errors:** `400` invalid dates or date order; `401`; `403`.

### `GET /reports/agents`

**Success `200`:** `{ "success": true, "message": "Agent reports retrieved", "agents": [{ "name": "Sample Agent", "deliveredCount": 1, "activeCount": 0, "onTimeRate": 100, "averageDeliveryMinutes": 45, "averageRating": 5 }] }`. Rates/averages can be `null` when there are no qualifying deliveries/ratings.

**Errors:** `400` invalid dates or date order; `401`; `403`.

### `GET /reports/recent-activity`

**Query/body:** None. Returns the latest 20 status log entries; order code and actor name can be `null` if the referenced document is absent.

**Success `200`:** `{ "success": true, "message": "Recent activity retrieved", "recentActivity": [{ "orderCode": "ORD-000001", "status": "PLACED", "changedBy": "Sample Customer", "timestamp": "<ISO-date>" }] }`

**Errors:** `401`; `403`.

## Health

### `GET /health`

**Who:** Public. No body or query.

**Success `200`:** `{ "message": "Server is healthy", "database": "connected" }`

**Errors:** `503 { "message": "Database unavailable", "database": "not connected" }`.

## Order status transitions

```text
New order -> PLACED
PLACED -> ASSIGNED (admin assignment)
ASSIGNED -> PICKED_UP
PICKED_UP -> IN_TRANSIT
IN_TRANSIT -> DELIVERED
PLACED or ASSIGNED -> CANCELLED (customer or admin rules apply)
Any non-final status -> CANCELLED (admin)
```

Only the three forward transitions are accepted by `PATCH /orders/:id/status`. Cancellation uses its own endpoint; `DELIVERED` and `CANCELLED` are final. See [database state machine](DATABASE.md#order-status-state-machine).
