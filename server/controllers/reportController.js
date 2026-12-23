import { z } from 'zod';
import Order, { STATUSES } from '../models/Order.js';
import StatusLog from '../models/StatusLog.js';
import User from '../models/User.js';

function isISODate(value) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  }

  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/i.test(value)) {
    return false;
  }

  const datePart = value.slice(0, 10);
  const parsedDatePart = new Date(`${datePart}T00:00:00.000Z`);
  return !Number.isNaN(parsedDatePart.getTime())
    && parsedDatePart.toISOString().slice(0, 10) === datePart
    && !Number.isNaN(Date.parse(value));
}

const reportQuerySchema = z.object({
  from: z.string().refine(isISODate, 'Must be a valid ISO date').optional(),
  to: z.string().refine(isISODate, 'Must be a valid ISO date').optional(),
});

function validationMessage(error) {
  return error.issues
    .map((issue) => `${issue.path.join('.') || 'query'}: ${issue.message}`)
    .join('; ');
}

function getDateRange(query) {
  const parsed = reportQuerySchema.safeParse(query);
  if (!parsed.success) return { error: validationMessage(parsed.error) };

  const now = new Date();
  const parseBound = (value, isEnd) => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return new Date(`${value}T${isEnd ? '23:59:59.999' : '00:00:00.000'}Z`);
    }
    return new Date(value);
  };
  const from = parsed.data.from
    ? parseBound(parsed.data.from, false)
    : new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const to = parsed.data.to ? parseBound(parsed.data.to, true) : now;

  if (from > to) return { error: 'from must be less than or equal to to' };
  return { from, to };
}

function rounded(value) {
  return value === null || value === undefined ? null : Math.round(value * 10) / 10;
}

function isOnTimeExpression() {
  return {
    $and: [
      { $eq: ['$status', 'DELIVERED'] },
      { $ne: [{ $ifNull: ['$deliveredAt', null] }, null] },
      { $ne: [{ $ifNull: ['$estimatedDelivery', null] }, null] },
      { $lte: ['$deliveredAt', '$estimatedDelivery'] },
    ],
  };
}

function deliveredMinutesExpression() {
  return {
    $cond: [
      {
        $and: [
          { $eq: ['$status', 'DELIVERED'] },
          { $ne: [{ $ifNull: ['$deliveredAt', null] }, null] },
          { $ne: [{ $ifNull: ['$placedAt', null] }, null] },
        ],
      },
      { $divide: [{ $subtract: ['$deliveredAt', '$placedAt'] }, 60000] },
      null,
    ],
  };
}

// Admins may view order totals and delivery KPIs for a date range.
export async function getSummary(req, res, next) {
  try {
    const range = getDateRange(req.query);
    if (range.error) {
      return res.status(400).json({ success: false, message: range.error });
    }

    const [result] = await Order.aggregate([
      { $match: { placedAt: { $gte: range.from, $lte: range.to } } },
      {
        $facet: {
          statuses: [
            { $group: { _id: '$status', count: { $sum: 1 } } },
          ],
          metrics: [
            {
              $group: {
                _id: null,
                totalOrders: { $sum: 1 },
                activeDeliveries: {
                  $sum: {
                    $cond: [{ $in: ['$status', ['ASSIGNED', 'PICKED_UP', 'IN_TRANSIT']] }, 1, 0],
                  },
                },
                deliveredCount: { $sum: { $cond: [{ $eq: ['$status', 'DELIVERED'] }, 1, 0] } },
                cancelledCount: { $sum: { $cond: [{ $eq: ['$status', 'CANCELLED'] }, 1, 0] } },
                onTimeCount: { $sum: { $cond: [isOnTimeExpression(), 1, 0] } },
                averageDeliveryMinutes: { $avg: deliveredMinutesExpression() },
                averageRating: { $avg: '$rating' },
                ratingCount: {
                  $sum: {
                    $cond: [{ $ne: [{ $ifNull: ['$rating', null] }, null] }, 1, 0],
                  },
                },
              },
            },
          ],
        },
      },
    ]);

    const metrics = result?.metrics?.[0] || {};
    const deliveredCount = metrics.deliveredCount || 0;
    const ordersByStatus = Object.fromEntries(STATUSES.map((status) => [status, 0]));
    for (const status of result?.statuses || []) {
      ordersByStatus[status._id] = status.count;
    }

    return res.json({
      success: true,
      message: 'Report summary retrieved',
      totalOrders: metrics.totalOrders || 0,
      ordersByStatus,
      activeDeliveries: metrics.activeDeliveries || 0,
      deliveredCount,
      cancelledCount: metrics.cancelledCount || 0,
      onTimeDeliveryRate: deliveredCount
        ? rounded((metrics.onTimeCount / deliveredCount) * 100)
        : null,
      averageDeliveryMinutes: rounded(metrics.averageDeliveryMinutes),
      averageRating: rounded(metrics.averageRating),
      ratingCount: metrics.ratingCount || 0,
    });
  } catch (error) {
    return next(error);
  }
}

// Admins may view zero-filled daily order counts for a date range.
export async function getOrdersPerDay(req, res, next) {
  try {
    const range = getDateRange(req.query);
    if (range.error) {
      return res.status(400).json({ success: false, message: range.error });
    }

    const counts = await Order.aggregate([
      { $match: { placedAt: { $gte: range.from, $lte: range.to } } },
      {
        $group: {
          _id: {
            $dateToString: {
              format: '%Y-%m-%d',
              date: '$placedAt',
              timezone: 'UTC',
            },
          },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);
    const countByDate = new Map(counts.map(({ _id, count }) => [_id, count]));
    const firstDay = Date.UTC(range.from.getUTCFullYear(), range.from.getUTCMonth(), range.from.getUTCDate());
    const lastDay = Date.UTC(range.to.getUTCFullYear(), range.to.getUTCMonth(), range.to.getUTCDate());
    const ordersPerDay = [];

    for (let day = firstDay; day <= lastDay; day += 24 * 60 * 60 * 1000) {
      const date = new Date(day).toISOString().slice(0, 10);
      ordersPerDay.push({ date, count: countByDate.get(date) || 0 });
    }

    return res.json({
      success: true,
      message: 'Daily order counts retrieved',
      ordersPerDay,
    });
  } catch (error) {
    return next(error);
  }
}

// Admins may view performance metrics for every agent, including agents without orders.
export async function getAgentReports(req, res, next) {
  try {
    const range = getDateRange(req.query);
    if (range.error) {
      return res.status(400).json({ success: false, message: range.error });
    }

    const [agents, metrics] = await Promise.all([
      User.find({ role: 'agent' }).select('name').sort({ name: 1 }),
      Order.aggregate([
        {
          $match: {
            placedAt: { $gte: range.from, $lte: range.to },
            agent: { $ne: null },
          },
        },
        {
          $group: {
            _id: '$agent',
            deliveredCount: { $sum: { $cond: [{ $eq: ['$status', 'DELIVERED'] }, 1, 0] } },
            activeCount: {
              $sum: {
                $cond: [{ $in: ['$status', ['ASSIGNED', 'PICKED_UP', 'IN_TRANSIT']] }, 1, 0],
              },
            },
            onTimeCount: { $sum: { $cond: [isOnTimeExpression(), 1, 0] } },
            averageDeliveryMinutes: { $avg: deliveredMinutesExpression() },
            averageRating: { $avg: '$rating' },
          },
        },
      ]),
    ]);
    const metricsByAgent = new Map(metrics.map((entry) => [entry._id.toString(), entry]));

    return res.json({
      success: true,
      message: 'Agent reports retrieved',
      agents: agents.map((agent) => {
        const values = metricsByAgent.get(agent.id);
        const deliveredCount = values?.deliveredCount || 0;
        return {
          name: agent.name,
          deliveredCount,
          activeCount: values?.activeCount || 0,
          onTimeRate: deliveredCount ? rounded((values.onTimeCount / deliveredCount) * 100) : null,
          averageDeliveryMinutes: rounded(values?.averageDeliveryMinutes),
          averageRating: rounded(values?.averageRating),
        };
      }),
    });
  } catch (error) {
    return next(error);
  }
}

// Admins may review the latest status changes across all orders.
export async function getRecentActivity(req, res, next) {
  try {
    const logs = await StatusLog.find()
      .sort({ timestamp: -1, _id: -1 })
      .limit(20)
      .populate('order', 'orderId')
      .populate('changedBy', 'name');

    return res.json({
      success: true,
      message: 'Recent activity retrieved',
      recentActivity: logs.map((entry) => ({
        orderCode: entry.order?.orderId ?? null,
        status: entry.status,
        changedBy: entry.changedBy?.name ?? null,
        timestamp: entry.timestamp,
      })),
    });
  } catch (error) {
    return next(error);
  }
}
