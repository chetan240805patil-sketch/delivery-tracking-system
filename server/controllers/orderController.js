import { z } from 'zod';
import Location from '../models/Location.js';
import Order from '../models/Order.js';
import StatusLog from '../models/StatusLog.js';
import User from '../models/User.js';
import { getIO } from '../sockets/index.js';
import logStatus from '../utils/logStatus.js';
import { ORDER_STATUS_TRANSITIONS } from '../utils/orderStatus.js';

const addressSchema = z.object({
  address: z.string().trim().min(1, 'Address is required'),
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
});

const createOrderSchema = z.object({
  pickup: addressSchema,
  drop: addressSchema,
  packageDetails: z.unknown().optional(),
});

const statusSchema = z.object({
  status: z.enum(['PLACED', 'ASSIGNED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED', 'CANCELLED']),
  note: z.string().trim().max(1000).optional(),
});

const cancelSchema = z.object({
  reason: z.string().trim().max(1000).optional(),
});

const assignSchema = z.object({
  agentId: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid agent ID'),
});

const ratingSchema = z.object({
  rating: z.number().int().min(1).max(5),
});

const orderPopulate = [
  { path: 'customer', select: 'name email phone' },
  { path: 'agent', select: 'name phone' },
];

const statusMessages = {
  ASSIGNED: 'has been assigned to a delivery agent',
  PICKED_UP: 'has been picked up',
  IN_TRANSIT: 'is in transit',
  DELIVERED: 'has been delivered',
  CANCELLED: 'has been cancelled',
};

function emitSafely(rooms, event, payload) {
  try {
    let target = getIO();
    for (const room of rooms) target = target.to(room);
    target.emit(event, payload);
  } catch {
    console.error('Socket event emission failed');
  }
}

function emitOrderStatus(order, status) {
  const orderId = order._id.toString();
  const timestamp = new Date().toISOString();
  emitSafely(['order:' + orderId, 'admins'], 'order:status', {
    orderId,
    orderCode: order.orderId,
    status,
    timestamp,
  });
  emitSafely([`user:${order.customer}`], 'notification', {
    type: 'order_status',
    message: `Your order ${order.orderId} ${statusMessages[status]}`,
    orderId,
    timestamp,
  });
}

function validId(id) {
  return /^[a-f\d]{24}$/i.test(id);
}

function validationMessage(error) {
  return error.issues.map((issue) => `${issue.path.join('.') || 'query'}: ${issue.message}`).join('; ');
}

async function findAccessibleOrder(req, res) {
  if (!validId(req.params.id)) {
    res.status(400).json({ success: false, message: 'Invalid order ID' });
    return null;
  }

  const order = await Order.findById(req.params.id);
  if (!order) {
    res.status(404).json({ success: false, message: 'Order not found' });
    return null;
  }

  const ownsOrder = order.customer.toString() === req.user.id;
  const assignedAgent = order.agent?.toString() === req.user.id;
  if (req.user.role !== 'admin' && !ownsOrder && !assignedAgent) {
    res.status(403).json({ success: false, message: 'Forbidden' });
    return null;
  }

  return order;
}

// Users create orders for themselves; customer identity is never accepted from the request body.
export async function createOrder(req, res, next) {
  try {
    const parsed = createOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, message: validationMessage(parsed.error) });
    }

    const order = await Order.create({
      ...parsed.data,
      customer: req.user._id,
      status: 'PLACED',
    });
    await logStatus({ order: order._id, status: 'PLACED', changedBy: req.user._id });
    const timestamp = new Date().toISOString();
    emitSafely(['admins'], 'order:new', {
      orderId: order._id.toString(),
      orderCode: order.orderId,
      customerId: req.user.id,
      status: order.status,
      timestamp,
    });

    return res.status(201).json({
      success: true,
      message: 'Order created',
      order: await Order.findById(order._id).populate(orderPopulate),
    });
  } catch (error) {
    return next(error);
  }
}

// All authenticated roles may list orders, scoped to their role.
export async function getOrders(req, res, next) {
  try {
    const querySchema = z.object({
      status: z.enum(['PLACED', 'ASSIGNED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED', 'CANCELLED']).optional(),
      page: z.coerce.number().int().positive().default(1),
      limit: z.coerce.number().int().positive().max(50).default(10),
      search: z.string().trim().max(100).optional(),
    });
    const parsed = querySchema.safeParse(req.query);
    if (!parsed.success) {
      return res.status(400).json({ success: false, message: validationMessage(parsed.error) });
    }

    const { status, page, limit, search } = parsed.data;
    const filter = {};
    if (status) filter.status = status;
    if (req.user.role === 'user') filter.customer = req.user._id;
    if (req.user.role === 'agent') filter.agent = req.user._id;
    if (search) {
      const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.orderId = { $regex: escapedSearch, $options: 'i' };
    }

    const [orders, total] = await Promise.all([
      Order.find(filter)
        .populate(orderPopulate)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Order.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      message: 'Orders retrieved',
      orders,
      page,
      totalPages: Math.ceil(total / limit),
      total,
    });
  } catch (error) {
    return next(error);
  }
}

// An order's customer, assigned agent, or an admin may read it.
export async function getOrderById(req, res, next) {
  try {
    const order = await findAccessibleOrder(req, res);
    if (!order) return;

    return res.json({
      success: true,
      message: 'Order retrieved',
      order: await Order.findById(order._id).populate(orderPopulate),
    });
  } catch (error) {
    return next(error);
  }
}

// Admins assign available active agents to orders that are still PLACED.
export async function assignOrder(req, res, next) {
  try {
    if (!validId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid order ID' });
    }
    const parsed = assignSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, message: validationMessage(parsed.error) });
    }

    const existingOrder = await Order.findById(req.params.id);
    if (!existingOrder) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }
    if (existingOrder.status !== 'PLACED' || existingOrder.agent) {
      return res.status(400).json({ success: false, message: 'Only PLACED orders can be assigned' });
    }

    const agent = await User.findOne({
      _id: parsed.data.agentId,
      role: 'agent',
      isActive: true,
      isAvailable: true,
    });
    if (!agent) {
      return res.status(400).json({ success: false, message: 'Agent must be active and available' });
    }

    const order = await Order.findOneAndUpdate(
      { _id: req.params.id, status: 'PLACED', agent: null },
      {
        $set: {
          agent: agent._id,
          status: 'ASSIGNED',
          estimatedDelivery: new Date(Date.now() + 60 * 60 * 1000),
        },
      },
      { new: true, runValidators: true },
    );
    if (!order) {
      return res.status(409).json({ success: false, message: 'Order has already been assigned or changed' });
    }
    await logStatus({ order: order._id, status: 'ASSIGNED', changedBy: req.user._id });
    emitOrderStatus(order, 'ASSIGNED');
    emitSafely([`user:${agent.id}`], 'notification', {
      type: 'order_assigned',
      message: `Order ${order.orderId} has been assigned to you`,
      orderId: order._id.toString(),
      timestamp: new Date().toISOString(),
    });

    return res.json({
      success: true,
      message: 'Order assigned',
      order: await Order.findById(order._id).populate(orderPopulate),
    });
  } catch (error) {
    return next(error);
  }
}

// The assigned agent or an admin may advance an order through the defined transitions.
export async function updateOrderStatus(req, res, next) {
  try {
    if (!validId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid order ID' });
    }
    const parsed = statusSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, message: validationMessage(parsed.error) });
    }

    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }
    if (req.user.role === 'agent' && order.agent?.toString() !== req.user.id) {
      return res.status(403).json({ success: false, message: 'You may update only orders assigned to you' });
    }

    const { status, note } = parsed.data;
    if (!ORDER_STATUS_TRANSITIONS[order.status]?.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status transition from ${order.status} to ${status}`,
      });
    }

    const filter = { _id: order._id, status: order.status };
    if (req.user.role === 'agent') filter.agent = req.user._id;
    const changes = { status };
    if (status === 'DELIVERED') changes.deliveredAt = new Date();
    const updatedOrder = await Order.findOneAndUpdate(
      filter,
      { $set: changes },
      { new: true, runValidators: true },
    );
    if (!updatedOrder) {
      return res.status(409).json({ success: false, message: 'Order status has already changed' });
    }
    await logStatus({ order: updatedOrder._id, status, changedBy: req.user._id, note });
    emitOrderStatus(updatedOrder, status);

    return res.json({
      success: true,
      message: 'Order status updated',
      order: await Order.findById(updatedOrder._id).populate(orderPopulate),
    });
  } catch (error) {
    return next(error);
  }
}

// Users may cancel their own PLACED/ASSIGNED orders; admins may cancel any non-final order.
export async function cancelOrder(req, res, next) {
  try {
    if (!validId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid order ID' });
    }
    const parsed = cancelSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, message: validationMessage(parsed.error) });
    }

    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }
    if (req.user.role === 'user' && order.customer.toString() !== req.user.id) {
      return res.status(403).json({ success: false, message: 'You may cancel only your own orders' });
    }

    const cancellable = req.user.role === 'admin'
      ? !['DELIVERED', 'CANCELLED'].includes(order.status)
      : ['PLACED', 'ASSIGNED'].includes(order.status);
    if (!cancellable) {
      return res.status(400).json({ success: false, message: `Order in ${order.status} status cannot be cancelled` });
    }

    const filter = { _id: order._id, status: order.status };
    if (req.user.role === 'user') filter.customer = req.user._id;
    else filter.status = { $eq: order.status, $nin: ['DELIVERED', 'CANCELLED'] };
    const cancelledOrder = await Order.findOneAndUpdate(
      filter,
      { $set: { status: 'CANCELLED' } },
      { new: true, runValidators: true },
    );
    if (!cancelledOrder) {
      return res.status(409).json({ success: false, message: 'Order status has already changed' });
    }
    await logStatus({
      order: cancelledOrder._id,
      status: 'CANCELLED',
      changedBy: req.user._id,
      note: parsed.data.reason,
    });
    emitOrderStatus(cancelledOrder, 'CANCELLED');

    return res.json({
      success: true,
      message: 'Order cancelled',
      order: await Order.findById(cancelledOrder._id).populate(orderPopulate),
    });
  } catch (error) {
    return next(error);
  }
}

// An order's customer, assigned agent, or an admin may read its status and location history.
export async function getOrderHistory(req, res, next) {
  try {
    const order = await findAccessibleOrder(req, res);
    if (!order) return;

    const [history, newestLocations] = await Promise.all([
      StatusLog.find({ order: order._id })
        .populate('changedBy', 'name role')
        .sort({ timestamp: 1, _id: 1 }),
      Location.find({ order: order._id }).sort({ timestamp: -1, _id: -1 }).limit(100),
    ]);

    return res.json({
      success: true,
      message: 'Order history retrieved',
      history,
      locations: newestLocations.reverse(),
    });
  } catch (error) {
    return next(error);
  }
}

// Customers may rate their own delivered orders once.
export async function rateOrder(req, res, next) {
  try {
    if (!validId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid order ID' });
    }
    const parsed = ratingSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, message: validationMessage(parsed.error) });
    }

    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }
    if (order.customer.toString() !== req.user.id) {
      return res.status(400).json({ success: false, message: 'You may rate only your own orders' });
    }
    if (order.status !== 'DELIVERED') {
      return res.status(400).json({ success: false, message: 'Only delivered orders can be rated' });
    }
    if (order.rating !== undefined && order.rating !== null) {
      return res.status(400).json({ success: false, message: 'Order has already been rated' });
    }

    const updatedOrder = await Order.findOneAndUpdate(
      {
        _id: order._id,
        customer: req.user._id,
        status: 'DELIVERED',
        rating: null,
      },
      { $set: { rating: parsed.data.rating } },
      { new: true, runValidators: true },
    );
    if (!updatedOrder) {
      return res.status(400).json({ success: false, message: 'Order has already been rated' });
    }

    return res.json({
      success: true,
      message: 'Order rated',
      order: updatedOrder,
    });
  } catch (error) {
    return next(error);
  }
}
