# Six-minute product demo

Use three separate browser windows/profiles so the user, agent, and admin sessions remain distinct. Adjust pacing to fit 5–7 minutes; all accounts and data must be your own disposable demo data.

## Before the demo

- [ ] Start the client and server, or open their deployed URLs.
- [ ] If the chosen free-tier server sleeps, open `<backend-url>/api/health` first and wait for `200` with `"database": "connected"`.
- [ ] Confirm the admin, agent, and customer accounts are ready. If using seed fixtures, use only a non-production database. Optionally run `npm run seed:demo` in development to populate dashboard/report examples; it requires existing customer and agent accounts and is disabled in production.
- [ ] Ensure the agent is active and available for assignment. Prepare one new customer order for the live walkthrough.
- [ ] Open the frontend in three separate windows/profiles; clear site storage in each window before signing in if previous demo sessions may interfere.
- [ ] For actual GPS, use HTTPS or localhost and allow location permission in the agent window. Keep that tab visible and the device awake. Alternatively have the simulator ready with a disposable assigned order ID and agent token set only in a private terminal environment; start it only after the order is `PICKED_UP` or `IN_TRANSIT`.
- [ ] Confirm the map tiles/network and address search can reach OpenStreetMap. Keep fallback sample addresses/coordinates ready if lookup is unavailable.

## Timed walkthrough

### 0:00–0:45 — Introduce the three roles

**User window:** Open the frontend and sign in as the prepared customer. Say: “Customers place and track their own deliveries; agents see assigned work; admins coordinate operations.”

**Agent window:** Sign in as the prepared agent and leave **My Deliveries** open.

**Admin window:** Sign in as admin and leave **Dashboard** open. Point out the orders/status summary and date-range reports.

### 0:45–1:45 — Customer places an order

**User window:**

1. Click **New Order** in the top navigation.
2. Enter a pickup address and click **Search address**; choose a result.
3. Enter a drop address, click **Search address**, and choose a result.
4. If needed, click **Set pickup** or **Set drop** and adjust the corresponding pin on the map.
5. Enter optional package details and click **Place order**.
6. On the order detail screen, note the generated order code and `PLACED` status. Say: “Order creation records the pickup/drop coordinates and starts an auditable status history.”

### 1:45–2:45 — Admin assigns an agent

**Admin window:**

1. Click **Orders** in the navigation.
2. Click **Needs assignment**; find the new order code.
3. Click **Assign agent** on its row.
4. Select the prepared available agent if not already selected; click **Assign order**.
5. Say: “Assignment is limited to an available, active agent and a still-unassigned placed order.”
6. Click **Live Monitor** and point out that the active order is now listed; the moving position appears after the agent starts sharing.

### 2:45–4:45 — Agent starts delivery and shares position

**Agent window:**

1. On **My Deliveries**, find the assigned order and click **Open delivery**.
2. Click **Mark as picked up**, then **Confirm update**.
3. Allow the browser's GPS permission prompt if prompted. Turn on the **Share live location** switch.
4. Click **Start delivery**, then **Confirm update**.
5. Keep the delivery page visible. Say: “Location sharing is opt-in and active only during pickup-to-delivery statuses; the server broadcasts valid coordinates to authorized viewers.”
6. If GPS is unavailable, run the prepared simulator from the private terminal now. It sends a paced sample route; do not paste a token into the demo recording or terminal transcript.

**Admin window:** Return to **Live Monitor**. Select the order in the active-deliveries list to focus its map marker and show location freshness.

**User window:** Click **My Orders** and **View / Track** on the new order. Show the status and route update.

### 4:45–5:45 — Complete and rate

**Agent window:** Click **Mark as delivered**, then **Confirm update**. The order becomes final and the live agent share turns off.

**User window:** Show the delivered timeline and rate the delivery from 1–5 if desired.

**Admin window:** Click **Reports** or **Dashboard** and explain the delivered status, on-time/average metrics, and date-range scope.

Say: “Status history and rated-delivery aggregates support operational follow-up; location-history retention is bounded by the database TTL policy.”

### 5:45–6:00 — Close

Point attendees to [API](API.md), [architecture](ARCHITECTURE.md), [database](DATABASE.md), and [testing](TESTING.md) documentation. Sign out of all demo windows.

## Recovery tips

- If health does not return 200, verify the backend is awake and its database is connected before continuing.
- If no agent is offered, verify its account is active and available, and that it is not blocked by deployment/environment setup.
- If GPS is blocked or stale, keep the agent page visible, check browser location permission, or use the prepared simulator.
- If address search fails, manually enter a sample address and set both pins on the map.
