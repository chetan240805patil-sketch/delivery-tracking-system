import mongoose from 'mongoose';

export const STATUSES = [
  'PLACED',
  'ASSIGNED',
  'PICKED_UP',
  'IN_TRANSIT',
  'DELIVERED',
  'CANCELLED',
];

const addressSchema = new mongoose.Schema(
  {
    address: {
      type: String,
      required: true,
      trim: true,
    },
    lat: {
      type: Number,
      required: true,
    },
    lng: {
      type: Number,
      required: true,
    },
  },
  { _id: false },
);

const orderSchema = new mongoose.Schema(
  {
    orderId: {
      type: String,
      unique: true,
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    agent: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    pickup: {
      type: addressSchema,
      required: true,
    },
    drop: {
      type: addressSchema,
      required: true,
    },
    packageDetails: mongoose.Schema.Types.Mixed,
    status: {
      type: String,
      enum: STATUSES,
      default: 'PLACED',
    },
    placedAt: {
      type: Date,
      default: Date.now,
    },
    estimatedDelivery: Date,
    deliveredAt: Date,
    rating: {
      type: Number,
      min: 1,
      max: 5,
    },
  },
  { timestamps: true },
);

orderSchema.index({ status: 1 });
orderSchema.index({ customer: 1 });
orderSchema.index({ agent: 1 });
orderSchema.index({ placedAt: 1 });
orderSchema.index({ deliveredAt: 1 });
orderSchema.index({ status: 1, placedAt: -1 });
orderSchema.index({ customer: 1, placedAt: -1 });
orderSchema.index({ agent: 1, placedAt: -1 });

orderSchema.pre('save', async function assignOrderId() {
  if (!this.isNew || this.orderId) {
    return;
  }

  const counter = await this.constructor.db.collection('orderCounters').findOneAndUpdate(
    { _id: 'orderId' },
    { $inc: { sequence: 1 } },
    { upsert: true, returnDocument: 'after' },
  );
  const sequence = counter?.value?.sequence ?? counter?.sequence;

  if (!Number.isInteger(sequence)) {
    throw new Error('Unable to generate an order ID');
  }

  this.orderId = `ORD-${String(sequence).padStart(6, '0')}`;
});

const Order = mongoose.models.Order || mongoose.model('Order', orderSchema);

export default Order;
