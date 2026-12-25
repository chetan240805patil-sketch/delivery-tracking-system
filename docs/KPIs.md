# KPI definitions

Reports are implemented in [server/controllers/reportController.js](../server/controllers/reportController.js) and are filtered by `Order.placedAt`. Unless specified otherwise, a selected date range applies to the order's placed date, not the timestamp at which it was delivered.

| KPI | Code calculation | Fields and caveats |
|---|---|---|
| On-time delivery rate | `round((onTimeCount / deliveredCount) * 100, 1)`; `onTimeCount` counts orders whose `status` is `DELIVERED` and whose `deliveredAt <= estimatedDelivery`. | `Order.status`, `Order.deliveredAt`, `Order.estimatedDelivery`. Denominator is all delivered orders in the placed-date range, including delivered rows missing estimate/timestamp; missing required comparison fields do not count as on-time. Returns `null` when no delivered orders. Agent report uses the same formula per agent. |
| Average delivery duration | MongoDB average of `(deliveredAt - placedAt) / 60000`, rounded to one decimal minute. | `Order.status`, `Order.deliveredAt`, `Order.placedAt`. Only delivered orders with non-null `deliveredAt` and `placedAt` contribute. `null` when none qualify. |
| Active deliveries | Count of orders in `ASSIGNED`, `PICKED_UP`, or `IN_TRANSIT` in the selected placed-date range. | `Order.status`. The admin agent list's `activeOrders` count uses these same three statuses, without a date range. |
| Customer satisfaction score | `averageRating` is MongoDB's average of non-null `Order.rating`, rounded to one decimal on a 1–5 scale. `ratingCount` counts non-null ratings. | `Order.rating`; API allows a customer to rate their own delivered order once. This is a mean rating, not a separately weighted or sentiment-derived score. |
| Tracking accuracy | No accuracy KPI is computed by the reporting controller. | The agent UI in [LocationShareToggle.jsx](../client/src/components/LocationShareToggle.jsx) displays browser-provided GPS `coords.accuracy` in meters and warns above 100 m; [useLocationSharing.js](../client/src/hooks/useLocationSharing.js) sends only `orderId`, `lat`, and `lng`. The server stores coordinates, not reported accuracy. The admin map labels location age/staleness, not positional accuracy. |

Other report fields include total orders, status counts, delivered/cancelled counts, zero-filled daily order counts, and per-agent delivered/active counts. Aggregation logic and rounding are in `reportController.js`; model fields are defined in [database documentation](DATABASE.md).
