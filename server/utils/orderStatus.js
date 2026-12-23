export const ORDER_STATUS_TRANSITIONS = Object.freeze({
  ASSIGNED: Object.freeze(['PICKED_UP']),
  PICKED_UP: Object.freeze(['IN_TRANSIT']),
  IN_TRANSIT: Object.freeze(['DELIVERED']),
});
