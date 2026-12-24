import { Router } from 'express';
import { authorize, protect } from '../middleware/auth.js';
import { validateObjectIdParam } from '../middleware/inputSafety.js';
import {
  assignOrder,
  cancelOrder,
  createOrder,
  getOrderById,
  getOrderHistory,
  getOrders,
  rateOrder,
  updateOrderStatus,
} from '../controllers/orderController.js';

const router = Router();
router.param('id', validateObjectIdParam);

router.use(protect);
router.post('/', authorize('user'), createOrder);
router.get('/', getOrders);
router.get('/:id/history', getOrderHistory);
router.get('/:id', getOrderById);
router.patch('/:id/assign', authorize('admin'), assignOrder);
router.patch('/:id/status', authorize('agent', 'admin'), updateOrderStatus);
router.patch('/:id/cancel', authorize('user', 'admin'), cancelOrder);
router.patch('/:id/rate', authorize('user'), rateOrder);

export default router;
