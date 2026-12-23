import { Router } from 'express';
import { authorize, protect } from '../middleware/auth.js';
import {
  createAgent,
  getAgents,
  getUsers,
  updateUserActive,
} from '../controllers/adminController.js';

const router = Router();

router.use(protect, authorize('admin'));
router.get('/users', getUsers);
router.get('/agents', getAgents);
router.patch('/users/:id/active', updateUserActive);
router.post('/agents', createAgent);

export default router;
