# Testing and manual verification

## Automated API tests

From `server/`:

```sh
npm test
```

The script runs Vitest and Supertest integration tests. The test URI is derived from `MONGO_URI` by appending `_test` to the database name. The test harness refuses to connect if no database name is present or if the resulting database name does not end in `_test`. It clears test collections between cases and drops the derived test database when the suite ends. Configure `MONGO_URI` to a MongoDB instance/database you are authorized to use; never point the base URI at a database named for production data.

The test imports the Express app, whose environment config calls dotenv. Explicitly set `MONGO_URI` in the test process to a disposable database/cluster with permission to create and drop the derived `_test` database; do not rely on an unspecified local environment file. The harness will drop only the derived `_test` database.

The suite covers auth registration/login and validation, role/ownership guards, order validation and lifecycle, invalid transitions, concurrent assignment, cancellation/rating rules, NoSQL operator rejection, health, and report totals.

`npm run test:socket` is a separate manual socket smoke script. It reads `SERVER_URL`, `ORDER_ID`, `USER_TOKEN`, `ADMIN_TOKEN`, and `AGENT_TOKEN` from the process environment; use only a disposable order with appropriate customer/admin/assigned-agent accounts.

## Manual checklist by role

### User

- Register with a valid email and password of at least 8 characters that includes a letter and digit; log out and back in.
- Place an order with pickup/drop addresses and coordinates; confirm the created order starts `PLACED`.
- Search/filter/paginate My Orders; open **View / Track** and confirm the status timeline and map load.
- Verify another user's order cannot be opened, rated, or canceled.
- Cancel an own `PLACED`/`ASSIGNED` test order; verify a delivered order cannot be canceled.
- Rate an own delivered order once; verify a second rating attempt is rejected.

### Delivery agent

- Set availability in **My Deliveries** and confirm it is reflected for admin assignment.
- Open an order assigned to this agent; try to open an order assigned to someone else and confirm access is denied.
- Advance in order: **Mark as picked up** → **Start delivery** → **Mark as delivered**.
- After pickup, enable **Share live location** on HTTPS or localhost and allow browser GPS; verify a location reaches the user order view/admin monitor. Disable sharing and verify no new browser position is emitted.
- Verify availability can be changed only for the signed-in agent.

### Admin

- View dashboard report cards, charts, activity, and a date range with no data.
- Filter orders to **Needs assignment**, assign an available active agent to a `PLACED` order, and verify a simultaneous/second assignment does not replace it.
- Cancel a non-final order; verify delivered/cancelled orders do not offer admin cancellation.
- Create an agent with a valid password; toggle another account active state and verify self-deactivation is blocked.
- Open **Live Monitor** and **Reports**, verify active order markers/refresh and CSV exports.

## Thunder Client or Postman: lifecycle walkthrough

Set collection variables locally. Keep credentials and issued tokens in your own private environment; do not save them in an exported/shared collection.

| Variable | Meaning |
|---|---|
| `baseUrl` | Backend origin followed by `/api`. |
| `userToken` | Token returned by customer registration/login. |
| `adminToken` | Token for an existing admin account. |
| `agentToken` | Token for an active agent account. |
| `agentId` | Agent Mongo ObjectId, available from admin agents response. |
| `orderId` | Mongo ObjectId from order creation response. |

Use the following requests in sequence:

1. **Register customer** — `POST {{baseUrl}}/auth/register`, JSON `{ "name": "Sample Customer", "email": "<your-email>", "password": "<your-password>" }`. Replace placeholders locally with your own values; capture `token` as `userToken`.
2. **Create order** — `POST {{baseUrl}}/orders`, `Authorization: Bearer {{userToken}}`, body:

   ```json
   {
     "pickup": { "address": "Sample pickup", "lat": 19.076, "lng": 72.8777 },
     "drop": { "address": "Sample drop-off", "lat": 19.08, "lng": 72.89 },
     "packageDetails": "Sample parcel"
   }
   ```

   Capture response `order._id` as `orderId`; note `order.orderId` is the human-readable order code.
3. **Assign agent** — `PATCH {{baseUrl}}/orders/{{orderId}}/assign`, `Authorization: Bearer {{adminToken}}`, body `{ "agentId": "{{agentId}}" }`.
4. **Advance status** — with `Authorization: Bearer {{agentToken}}`, call `PATCH {{baseUrl}}/orders/{{orderId}}/status` three times with bodies `{ "status": "PICKED_UP" }`, `{ "status": "IN_TRANSIT" }`, and `{ "status": "DELIVERED" }`, in that order.
5. **Read history** — `GET {{baseUrl}}/orders/{{orderId}}/history`, `Authorization: Bearer {{userToken}}`.
6. **Rate delivery** — `PATCH {{baseUrl}}/orders/{{orderId}}/rate`, `Authorization: Bearer {{userToken}}`, body `{ "rating": 5 }`.
7. **Inspect report** — `GET {{baseUrl}}/reports/summary`, `Authorization: Bearer {{adminToken}}`, optionally with valid `from`/`to` ISO dates.

Errors use `{ "success": false, "message": "<message>" }`; see the detailed [API reference](API.md).

## Agent location simulator

The simulator fetches an existing order through the API, linearly generates GPS-like points between pickup and drop coordinates, and emits `agent:location`. The order must be assigned to the supplied agent and have status `PICKED_UP` or `IN_TRANSIT`. It defaults to 40 steps and 3000 ms between steps; `INTERVAL_MS` cannot reduce the effective interval below 3000 ms.

From `server/`, set `ORDER_ID`, `AGENT_TOKEN`, and optionally `API_URL` in the process environment, then run:

```sh
npm run simulate:agent
```

`API_URL` defaults to the local API base. Keep tokens out of source files, screenshots, shared command history, and logs. Stop with Ctrl+C; the script disconnects its socket and exits.

See the [demo script](DEMO_SCRIPT.md) for a browser-based walkthrough.
