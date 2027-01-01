import { Router } from 'express';
import { searchProjectsAndTasks } from '../controller/search.controller.js';
import { verifyJwt } from '../middlewares/auth.middleswares.js';

const router = Router();

router.get('/', verifyJwt, searchProjectsAndTasks);

export default router;
