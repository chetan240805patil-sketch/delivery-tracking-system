import mongoose from 'mongoose';
import { STATUSES } from './Order.js';

const statusLogSchema = new mongoose.Schema({
  order: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Order',
    required: true,
  },
  status: {
    type: String,
    enum: STATUSES,
    required: true,
  },
  changedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },
  note: String,
  timestamp: {
    type: Date,
    default: Date.now,
  },
});

statusLogSchema.index({ order: 1, timestamp: 1 });

const StatusLog = mongoose.models.StatusLog || mongoose.model('StatusLog', statusLogSchema);

export default StatusLog;
