# Socket.IO events

The client connects to `VITE_SOCKET_URL` and sends its JWT as `auth.token` in the Socket.IO handshake. The server verifies HS256 and expiry, then loads the user and rejects missing/inactive accounts. Before each client event, it checks that the account is still active; an inactive/missing account is disconnected.

Socket CORS uses the configured `CLIENT_URL` origin list. Incoming event payloads are limited to 10 KB (`maxHttpBufferSize`). Every socket is limited to 30 incoming events per rolling window of 10 seconds. Payload schemas are strict and reject extra fields.

Every connection automatically joins `user:<user-id>`. Admin accounts also join `admins`. A client can join `order:<order-id>` only after it is confirmed as that order's customer, assigned agent, or an admin.

## Client to server

| Event | Payload | Allowed caller / rules | Acknowledgement and throttling |
|---|---|---|---|
| `order:join` | `{ "orderId": "<24-hex-order-object-id>" }` | Any authenticated active user; order owner, assigned agent, or admin only. | `{ "success": true, "message": "Joined order room" }`; errors include `Invalid order ID`, `Order not found`, `Forbidden`, or `Unable to join order room`. Counts toward socket event limit. |
| `order:leave` | `{ "orderId": "<24-hex-order-object-id>" }` | Any authenticated active user. Leaves the named room if joined; no order data is returned. | `{ "success": true, "message": "Left order room" }` or `{ "success": false, "message": "Invalid order ID" }`. Counts toward socket event limit. |
| `agent:location` | `{ "orderId": "<24-hex-order-object-id>", "lat": 19.076, "lng": 72.8777 }` | Agent only; must be assigned to that order while status is `PICKED_UP` or `IN_TRANSIT`. Latitude/longitude must be finite numbers in `[-90,90]` / `[-180,180]`. | Ack `{ "success": true, "message": "Location updated" }`. Per socket, an update less than 3 seconds after the previous accepted update is rejected with `Location update rate limit exceeded`. Counts toward the global socket event limit. |

Malformed payloads receive the route-specific invalid-payload acknowledgement when the event handler is reached. More than 30 events in 10 seconds calls Socket.IO middleware `next(new Error("Event rate limit exceeded"))`.

The browser agent client watches GPS only after explicit opt-in, while connected and in an eligible status, and sends at most about once every four seconds. The server updates the agent's `currentLocation`, persists a `Location` sample no more often than once per order every 10 seconds per server process, and broadcasts accepted coordinates.

## Server to client

| Event | Payload shape | Receivers |
|---|---|---|
| `order:new` | `{ "orderId": "<mongo-object-id>", "orderCode": "ORD-000001", "customerId": "<user-id>", "status": "PLACED", "timestamp": "<ISO-date>" }` | `admins` room. |
| `order:status` | `{ "orderId": "<mongo-object-id>", "orderCode": "ORD-000001", "status": "IN_TRANSIT", "timestamp": "<ISO-date>" }` | The order room and `admins`. A client must join the order room to receive that order's updates unless it is an admin. |
| `location:update` | `{ "orderId": "<mongo-object-id>", "agentId": "<agent-id>", "lat": 19.076, "lng": 72.8777, "timestamp": "<ISO-date>" }` | The order room and `admins`. |
| `notification` (status) | `{ "type": "order_status", "message": "Your order ORD-000001 is in transit", "orderId": "<mongo-object-id>", "timestamp": "<ISO-date>" }` | Order customer user room. |
| `notification` (assignment) | `{ "type": "order_assigned", "message": "Order ORD-000001 has been assigned to you", "orderId": "<mongo-object-id>", "timestamp": "<ISO-date>" }` | Assigned agent user room. |

Socket outbound events are server-emitted; clients cannot impersonate them by sending an event with the same name.

## Live tracking sequence

```mermaid
sequenceDiagram
  participant Agent as Agent browser
  participant Server as Socket.IO server
  participant DB as MongoDB
  participant OrderRoom as Authorized order room
  participant Admins as Admin sockets
  Agent->>Server: agent:location(orderId, lat, lng)
  Server->>Server: Verify active account, role, payload, and rate
  Server->>DB: Verify assignment and active order status
  Server->>DB: Update currentLocation; periodically append Location
  Server-->>Agent: Acknowledge location update
  Server-->>OrderRoom: location:update
  Server-->>Admins: location:update
```

See [REST API](API.md), [authorization matrix](AUTHORIZATION.md), and [architecture](ARCHITECTURE.md).
