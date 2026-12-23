import { Router } from 'express';
import { authorize, protect } from '../middleware/auth.js';
import {
  getAgentReports,
  getOrdersPerDay,
  getRecentActivity,
  getSummary,
} from '../controllers/reportController.js';

const router = Router();

router.use(protect, authorize('admin'));
router.get('/summary', getSummary);
router.get('/orders-per-day', getOrdersPerDay);
router.get('/agents', getAgentReports);
router.get('/recent-activity', getRecentActivity);

export default router;
