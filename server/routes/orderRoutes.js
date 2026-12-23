import { Router } from 'express';
import { authorize, protect } from '../middleware/auth.js';
import {
  assignOrder,
  cancelOrder,
  createOrder,
  getOrderById,
  getOrderHistory,
  getOrders,
  updateOrderStatus,
} from '../controllers/orderController.js';

const router = Router();

router.use(protect);
router.post('/', authorize('user'), createOrder);
router.get('/', getOrders);
router.get('/:id/history', getOrderHistory);
router.get('/:id', getOrderById);
router.patch('/:id/assign', authorize('admin'), assignOrder);
router.patch('/:id/status', authorize('agent', 'admin'), updateOrderStatus);
router.patch('/:id/cancel', authorize('user', 'admin'), cancelOrder);

export default router;
