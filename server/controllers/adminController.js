import { z } from 'zod';
import Order from '../models/Order.js';
import User from '../models/User.js';

function validationMessage(error) {
  return error.issues.map((issue) => `${issue.path.join('.') || 'query'}: ${issue.message}`).join('; ');
}

function validId(id) {
  return /^[a-f\d]{24}$/i.test(id);
}

// Admins may list users with pagination and an optional role filter.
export async function getUsers(req, res, next) {
  try {
    const querySchema = z.object({
      role: z.enum(['user', 'agent', 'admin']).optional(),
      page: z.coerce.number().int().positive().default(1),
      limit: z.coerce.number().int().positive().max(50).default(10),
    });
    const parsed = querySchema.safeParse(req.query);
    if (!parsed.success) {
      return res.status(400).json({ success: false, message: validationMessage(parsed.error) });
    }

    const { role, page, limit } = parsed.data;
    const filter = role ? { role } : {};
    const [users, total] = await Promise.all([
      User.find(filter)
        .select('-password')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      User.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      message: 'Users retrieved',
      users,
      page,
      totalPages: Math.ceil(total / limit),
      total,
    });
  } catch (error) {
    return next(error);
  }
}

// Admins may view all agents and each agent's active-order count.
export async function getAgents(req, res, next) {
  try {
    const [agents, orderCounts] = await Promise.all([
      User.find({ role: 'agent' }).select('-password').sort({ name: 1 }),
      Order.aggregate([
        { $match: { status: { $in: ['ASSIGNED', 'PICKED_UP', 'IN_TRANSIT'] }, agent: { $ne: null } } },
        { $group: { _id: '$agent', activeOrders: { $sum: 1 } } },
      ]),
    ]);
    const countsByAgentId = new Map(orderCounts.map(({ _id, activeOrders }) => [_id.toString(), activeOrders]));

    return res.json({
      success: true,
      message: 'Agents retrieved',
      agents: agents.map((agent) => ({
        ...agent.toObject(),
        activeOrders: countsByAgentId.get(agent.id) || 0,
      })),
    });
  } catch (error) {
    return next(error);
  }
}

// Admins may activate or deactivate users, except for their own account.
export async function updateUserActive(req, res, next) {
  try {
    if (!validId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID' });
    }
    const parsed = z.object({ isActive: z.boolean() }).safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, message: validationMessage(parsed.error) });
    }
    if (req.params.id.toLowerCase() === req.user.id.toLowerCase() && parsed.data.isActive === false) {
      return res.status(400).json({ success: false, message: 'You cannot deactivate your own account' });
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { isActive: parsed.data.isActive },
      { new: true, runValidators: true },
    ).select('-password');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    return res.json({ success: true, message: 'User active status updated', user });
  } catch (error) {
    return next(error);
  }
}

// Admins may create agent accounts.
export async function createAgent(req, res, next) {
  try {
    const parsed = z.object({
      name: z.string().trim().min(1, 'Name is required'),
      email: z.string().trim().email('A valid email is required').toLowerCase(),
      password: z.string()
        .min(8, 'Password must be at least 8 characters')
        .regex(/[A-Za-z]/, 'Password must include a letter')
        .regex(/[0-9]/, 'Password must include a number'),
      phone: z.string().trim().min(1, 'Phone is required'),
    }).safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, message: validationMessage(parsed.error) });
    }

    const existing = await User.exists({ email: parsed.data.email });
    if (existing) {
      return res.status(400).json({ success: false, message: 'Email is already registered' });
    }

    const agent = await User.create({ ...parsed.data, role: 'agent' });
    return res.status(201).json({
      success: true,
      message: 'Agent created',
      agent: await User.findById(agent._id).select('-password'),
    });
  } catch (error) {
    if (error.code === 11000 && error.keyPattern?.email) {
      return res.status(400).json({ success: false, message: 'Email is already registered' });
    }
    return next(error);
  }
}
