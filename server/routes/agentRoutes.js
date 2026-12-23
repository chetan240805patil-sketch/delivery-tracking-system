import { Router } from 'express';
import { updateOwnAvailability } from '../controllers/agentController.js';
import { authorize, protect } from '../middleware/auth.js';

const router = Router();

router.patch('/me/availability', protect, authorize('agent'), updateOwnAvailability);

export default router;
