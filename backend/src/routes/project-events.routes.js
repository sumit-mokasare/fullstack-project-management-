import { Router } from 'express';
import { streamProjectEvents } from '../controller/project-events.controller.js';
import { verifyJwt } from '../middlewares/auth.middleswares.js';

const router = Router();

router.get('/:projectId', verifyJwt, streamProjectEvents);

export default router;
