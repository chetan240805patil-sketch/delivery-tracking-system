import StatusLog from '../models/StatusLog.js';

export default function logStatus({ order, status, changedBy, note }) {
  return StatusLog.create({
    order,
    status,
    changedBy,
    ...(note ? { note } : {}),
  });
}
