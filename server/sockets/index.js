import { Server } from 'socket.io';
import { z } from 'zod';
import Location from '../models/Location.js';
import Order from '../models/Order.js';
import User from '../models/User.js';
import socketAuth from './socketAuth.js';

const activeLocationStatuses = ['PICKED_UP', 'IN_TRANSIT'];
const persistedLocationAt = new Map();
const locationSchema = z.object({
  orderId: z.string().regex(/^[a-f\d]{24}$/i),
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
});

let io;

function acknowledge(callback, response) {
  if (typeof callback === 'function') callback(response);
}

function isValidOrderId(orderId) {
  return typeof orderId === 'string' && /^[a-f\d]{24}$/i.test(orderId);
}

export function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL,
    },
  });
  io.use(socketAuth);

  io.on('connection', (socket) => {
    const user = socket.data.user;
    socket.join(`user:${user.id}`);
    if (user.role === 'admin') socket.join('admins');

    socket.on('order:join', async (payload, callback) => {
      const orderId = payload?.orderId;
      if (!isValidOrderId(orderId)) {
        return acknowledge(callback, { success: false, message: 'Invalid order ID' });
      }

      try {
        const order = await Order.findById(orderId).select('customer agent');
        if (!order) {
          return acknowledge(callback, { success: false, message: 'Order not found' });
        }

        const userIsCustomer = order.customer.toString() === user.id;
        const userIsAssignedAgent = order.agent?.toString() === user.id;
        if (user.role !== 'admin' && !userIsCustomer && !userIsAssignedAgent) {
          return acknowledge(callback, { success: false, message: 'Forbidden' });
        }

        socket.join(`order:${order._id}`);
        return acknowledge(callback, { success: true, message: 'Joined order room' });
      } catch {
        return acknowledge(callback, { success: false, message: 'Unable to join order room' });
      }
    });

    socket.on('order:leave', (payload, callback) => {
      const orderId = payload?.orderId;
      if (!isValidOrderId(orderId)) {
        return acknowledge(callback, { success: false, message: 'Invalid order ID' });
      }

      socket.leave(`order:${orderId.toLowerCase()}`);
      return acknowledge(callback, { success: true, message: 'Left order room' });
    });

    socket.on('agent:location', async (payload, callback) => {
      const parsed = locationSchema.safeParse(payload);
      if (!parsed.success) {
        return acknowledge(callback, { success: false, message: 'Invalid location coordinates or order ID' });
      }
      if (user.role !== 'agent') {
        return acknowledge(callback, { success: false, message: 'Only agents may send locations' });
      }

      const { orderId: rawOrderId, lat, lng } = parsed.data;
      const orderId = rawOrderId.toLowerCase();

      try {
        const order = await Order.findById(orderId).select('agent status');
        if (!order || order.agent?.toString() !== user.id || !activeLocationStatuses.includes(order.status)) {
          return acknowledge(callback, { success: false, message: 'Agent is not assigned to an active order' });
        }

        const now = Date.now();
        const previousSocketUpdate = socket.data.lastLocationUpdateAt || 0;
        if (now - previousSocketUpdate < 3000) return;
        socket.data.lastLocationUpdateAt = now;

        const previousOrderSave = persistedLocationAt.get(orderId) || 0;
        const shouldPersist = now - previousOrderSave >= 10000;
        if (shouldPersist) persistedLocationAt.set(orderId, now);

        try {
          const updatedAgent = await User.findByIdAndUpdate(user._id, {
            currentLocation: { lat, lng, updatedAt: new Date(now) },
          });
          if (!updatedAgent) {
            if (shouldPersist) persistedLocationAt.delete(orderId);
            socket.data.lastLocationUpdateAt = previousSocketUpdate;
            return acknowledge(callback, { success: false, message: 'Agent account not found' });
          }

          if (shouldPersist) {
            await Location.create({ order: order._id, agent: user._id, lat, lng, timestamp: new Date(now) });
          }
        } catch {
          if (shouldPersist && persistedLocationAt.get(orderId) === now) {
            if (previousOrderSave) persistedLocationAt.set(orderId, previousOrderSave);
            else persistedLocationAt.delete(orderId);
          }
          socket.data.lastLocationUpdateAt = previousSocketUpdate;
          console.error('Agent location update failed');
          return acknowledge(callback, { success: false, message: 'Unable to update location' });
        }

        const timestamp = new Date(now).toISOString();
        try {
          io.to(`order:${orderId}`).to('admins').emit('location:update', {
            orderId,
            agentId: user.id,
            lat,
            lng,
            timestamp,
          });
        } catch {
          console.error('Location broadcast failed');
        }

        return acknowledge(callback, { success: true, message: 'Location updated' });
      } catch {
        return acknowledge(callback, { success: false, message: 'Unable to update location' });
      }
    });

    socket.on('disconnect', () => {
      if (user.role === 'agent') console.log('Agent socket disconnected');
    });
  });

  return io;
}

export function getIO() {
  if (!io) throw new Error('Socket.IO has not been initialized');
  return io;
}
