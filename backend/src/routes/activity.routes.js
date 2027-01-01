import { Router } from 'express';
import { getActivity } from '../controller/activity.controller.js';
import { isProjctAdmin, verifyJwt } from '../middlewares/auth.middleswares.js';
import { AvailableUserRoles } from '../utils/constants.js';

const router = Router();

router.use(verifyJwt);
router.get('/:projectId', isProjctAdmin(AvailableUserRoles), getActivity);

export default router;
