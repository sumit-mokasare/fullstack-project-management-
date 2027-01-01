import { Router } from 'express';
import { getDashboard } from '../controller/dashboard.controller.js';
import { verifyJwt } from '../middlewares/auth.middleswares.js';

const router = Router();

router.get('/', verifyJwt, getDashboard);

export default router;
