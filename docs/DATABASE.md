# Database schema

The application uses Mongoose models in `server/models/`. MongoDB also contains an `orderCounters` collection used by the Order pre-save hook to allocate sequential display codes; it is not one of the four Mongoose models shown below.

```mermaid
erDiagram
  USER ||--o{ ORDER : customer
  USER o|--o{ ORDER : agent
  ORDER ||--o{ STATUS_LOG : history
  USER o|--o{ STATUS_LOG : changedBy
  ORDER ||--o{ LOCATION : locations
  USER ||--o{ LOCATION : agent
  USER {
    ObjectId _id
    String name
    String email
    String password
    String phone
    String role
    Boolean isActive
    Boolean isAvailable
    Object currentLocation
    Date createdAt
    Date updatedAt
  }
  ORDER {
    ObjectId _id
    String orderId
    ObjectId customer
    ObjectId agent
    Object pickup
    Object drop
    Mixed packageDetails
    String status
    Date placedAt
    Date estimatedDelivery
    Date deliveredAt
    Number rating
    Date createdAt
    Date updatedAt
  }
  STATUS_LOG {
    ObjectId _id
    ObjectId order
    String status
    ObjectId changedBy
    String note
    Date timestamp
  }
  LOCATION {
    ObjectId _id
    ObjectId order
    ObjectId agent
    Number lat
    Number lng
    Date timestamp
  }
```

Mongoose creates `_id` automatically for each document. `User` and `Order` enable timestamps (`createdAt`, `updatedAt`). The other two schemas do not enable automatic timestamps.

## User collection

| Field | Type | Required | Notes |
|---|---|---:|---|
| `name` | String | Yes | Trimmed. |
| `email` | String | Yes | Lowercase, trimmed, unique. |
| `password` | String | Yes | Select-hidden; model minimum length is 6. Public registration/admin-agent APIs enforce 8+ plus letter and number. Pre-save hashes modified passwords with bcrypt. |
| `phone` | String | No | Trimmed. |
| `role` | String | No | Enum `user`, `agent`, `admin`; default `user`. |
| `isActive` | Boolean | No | Default `true`. |
| `isAvailable` | Boolean | No | Default `true`. |
| `currentLocation` | Embedded object | No | Optional `lat`, `lng`, `updatedAt`; latest agent position is stored here. |
| `createdAt`, `updatedAt` | Date | Generated | Mongoose timestamps. |

## Order collection

| Field | Type | Required | Notes |
|---|---|---:|---|
| `orderId` | String | No (generated on save) | Unique; generated as `ORD-` plus a zero-padded sequence using `orderCounters`. |
| `customer` | ObjectId ref `User` | Yes | Assigned from the authenticated user during creation. |
| `agent` | ObjectId ref `User` | No | Defaults to `null`; admin assignment sets it. |
| `pickup` | Embedded address | Yes | `address` required trimmed String; `lat` and `lng` required Numbers. API validation bounds coordinates. |
| `drop` | Embedded address | Yes | Same address schema as pickup. |
| `packageDetails` | Mixed | No | Optional arbitrary Mongoose Mixed value. |
| `status` | String | No | Enum `PLACED`, `ASSIGNED`, `PICKED_UP`, `IN_TRANSIT`, `DELIVERED`, `CANCELLED`; defaults to `PLACED`. |
| `placedAt` | Date | No | Defaults to current date/time. |
| `estimatedDelivery` | Date | No | Set on assignment (one hour from assignment time). |
| `deliveredAt` | Date | No | Set when a transition to `DELIVERED` succeeds. |
| `rating` | Number | No | Minimum 1, maximum 5; rating API requires integer and customer ownership. |
| `createdAt`, `updatedAt` | Date | Generated | Mongoose timestamps. |

## StatusLog collection

| Field | Type | Required | Notes |
|---|---|---:|---|
| `order` | ObjectId ref `Order` | Yes | Order whose timeline this records. |
| `status` | String | Yes | Same enum as Order status. |
| `changedBy` | ObjectId ref `User` | No | Actor, where available. |
| `note` | String | No | Optional status note. |
| `timestamp` | Date | No | Defaults to current date/time. |

## Location collection

| Field | Type | Required | Notes |
|---|---|---:|---|
| `order` | ObjectId ref `Order` | Yes | Associated order. |
| `agent` | ObjectId ref `User` | Yes | Agent whose coordinates were received. |
| `lat` | Number | Yes | API requires finite value from -90 through 90. |
| `lng` | Number | Yes | API requires finite value from -180 through 180. |
| `timestamp` | Date | No | Defaults to current date/time; TTL retention is seven days. |

## Indexes

| Collection | Index | Purpose / behavior |
|---|---|---|
| `User` | `{ email: 1 }` unique | Enforces unique account email. |
| `User` | `{ role: 1 }` | Role-based lookups. |
| `Order` | `{ orderId: 1 }` unique | Unique human-readable code. |
| `Order` | `{ status: 1 }`, `{ customer: 1 }`, `{ agent: 1 }`, `{ placedAt: 1 }`, `{ deliveredAt: 1 }` | Status, ownership, and date queries. |
| `Order` | `{ status: 1, placedAt: -1 }`, `{ customer: 1, placedAt: -1 }`, `{ agent: 1, placedAt: -1 }` | Common filtered, newest-first order listings. |
| `StatusLog` | `{ order: 1, timestamp: 1 }` | Chronological per-order history. |
| `Location` | `{ order: 1, timestamp: 1 }` | Per-order location history. |
| `Location` | `{ timestamp: 1 }` with `expireAfterSeconds: 604800` | MongoDB TTL index, deleting expired records asynchronously. |

MongoDB's implicit `_id` index applies to each collection. Index creation/updates depend on the Mongoose deployment configuration; the schema declarations are the source definitions.

## Order status state machine

```mermaid
stateDiagram-v2
  [*] --> PLACED: Customer creates order
  PLACED --> ASSIGNED: Admin assigns available agent
  ASSIGNED --> PICKED_UP: Agent or admin advances
  PICKED_UP --> IN_TRANSIT: Agent or admin advances
  IN_TRANSIT --> DELIVERED: Agent or admin advances
  PLACED --> CANCELLED: Customer owner or admin
  ASSIGNED --> CANCELLED: Customer owner or admin
  PICKED_UP --> CANCELLED: Admin
  IN_TRANSIT --> CANCELLED: Admin
  DELIVERED --> [*]
  CANCELLED --> [*]
```

The status update endpoint accepts only `ASSIGNED -> PICKED_UP -> IN_TRANSIT -> DELIVERED`. Cancellation is a separate endpoint. A customer can cancel own `PLACED`/`ASSIGNED` orders; an admin can cancel any non-final order. `DELIVERED` and `CANCELLED` are final.

See [KPI formulas](KPIs.md) and [REST API](API.md).
