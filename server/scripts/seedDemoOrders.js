import dotenv from 'dotenv';
import mongoose from 'mongoose';
import Location from '../models/Location.js';
import Order from '../models/Order.js';
import StatusLog from '../models/StatusLog.js';
import User from '../models/User.js';

dotenv.config({ quiet: true });

const demoStatuses = [
  'PLACED',
  'ASSIGNED',
  'PICKED_UP',
  'IN_TRANSIT',
  'DELIVERED',
  'DELIVERED',
  'CANCELLED',
  'ASSIGNED',
  'DELIVERED',
  'PLACED',
];

const statusHistory = {
  PLACED: ['PLACED'],
  ASSIGNED: ['PLACED', 'ASSIGNED'],
  PICKED_UP: ['PLACED', 'ASSIGNED', 'PICKED_UP'],
  IN_TRANSIT: ['PLACED', 'ASSIGNED', 'PICKED_UP', 'IN_TRANSIT'],
  DELIVERED: ['PLACED', 'ASSIGNED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED'],
  CANCELLED: ['PLACED', 'ASSIGNED', 'CANCELLED'],
};

const demoFilter = { packageDetails: { $regex: '^\\[DEMO\\]' } };

function createAddress(index, pointOffset) {
  const lat = 19.076 + ((index + pointOffset) % 8) * 0.008;
  const lng = 72.8777 + ((index * 2 + pointOffset) % 8) * 0.009;
  return {
    address: `Mumbai demo stop ${index + 1}`,
    lat,
    lng,
  };
}

async function clearDemoOrders() {
  const demoOrders = await Order.find(demoFilter).select('_id');
  const orderIds = demoOrders.map((order) => order._id);
  if (orderIds.length) {
    await Promise.all([
      StatusLog.deleteMany({ order: { $in: orderIds } }),
      Location.deleteMany({ order: { $in: orderIds } }),
      Order.deleteMany({ _id: { $in: orderIds } }),
    ]);
  }
  console.log(`Cleared ${orderIds.length} demo orders`);
}

async function seedDemoOrders() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Demo seeding is disabled in production');
  }
  if (!process.env.MONGO_URI) {
    throw new Error('Database configuration is unavailable');
  }

  await mongoose.connect(process.env.MONGO_URI);
  if (process.argv.includes('--clear')) {
    await clearDemoOrders();
    return;
  }

  const [customers, agents, admin] = await Promise.all([
    User.find({ role: 'user' }).select('_id'),
    User.find({ role: 'agent' }).select('_id'),
    User.findOne({ role: 'admin' }).select('_id'),
  ]);
  if (!customers.length || !agents.length) {
    throw new Error('Existing customer and agent accounts are required');
  }

  const now = Date.now();
  const createdOrders = [];
  const statusLogs = [];

  for (let index = 0; index < 30; index += 1) {
    const customer = customers[index % customers.length];
    const status = demoStatuses[index % demoStatuses.length];
    const hasAgent = status !== 'PLACED';
    const agent = hasAgent ? agents[index % agents.length] : null;
    const minutesAgo = Math.floor((index / 29) * (14 * 24 * 60 - 1));
    const placedAt = new Date(now - minutesAgo * 60 * 1000);
    const estimatedDelivery = hasAgent ? new Date(placedAt.getTime() + 60 * 60 * 1000) : undefined;
    const isDelivered = status === 'DELIVERED';
    const deliveredAt = isDelivered
      ? new Date(placedAt.getTime() + (index % 2 === 0 ? 45 : 90) * 60 * 1000)
      : undefined;
    const rating = isDelivered && index % 3 === 0 ? 3 + (Math.floor(index / 3) % 3) : undefined;

    const order = await Order.create({
      customer: customer._id,
      agent: agent?._id ?? null,
      pickup: createAddress(index, 0),
      drop: createAddress(index, 3),
      packageDetails: `[DEMO] Mumbai parcel ${index + 1}`,
      status,
      placedAt,
      estimatedDelivery,
      deliveredAt,
      rating,
    });
    createdOrders.push(order._id);

    const timeline = statusHistory[status];
    for (const [step, loggedStatus] of timeline.entries()) {
      let changedBy = customer._id;
      if (loggedStatus === 'ASSIGNED') changedBy = admin?._id ?? customer._id;
      if (['PICKED_UP', 'IN_TRANSIT', 'DELIVERED'].includes(loggedStatus)) {
        changedBy = agent?._id ?? customer._id;
      }

      const offsetMinutes = loggedStatus === 'PLACED'
        ? 0
        : loggedStatus === 'ASSIGNED'
          ? 5
          : loggedStatus === 'PICKED_UP'
            ? 15
            : loggedStatus === 'IN_TRANSIT'
              ? 30
              : loggedStatus === 'DELIVERED'
                ? (deliveredAt.getTime() - placedAt.getTime()) / 60000
                : 45 + step * 5;
      statusLogs.push({
        order: order._id,
        status: loggedStatus,
        changedBy,
        timestamp: new Date(placedAt.getTime() + offsetMinutes * 60 * 1000),
      });
    }
  }

  await StatusLog.insertMany(statusLogs);
  console.log(`Created ${createdOrders.length} demo orders`);
}

seedDemoOrders()
  .catch(() => {
    console.error('Demo order operation failed');
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  });
