import { Router } from 'express';
import {
  createComment,
  deleteComment,
  getComments,
  updateComment,
} from '../controller/comment.controller.js';
import { isProjctAdmin, verifyJwt } from '../middlewares/auth.middleswares.js';
import validate from '../middlewares/validator.middleware.js';
import { AvailableUserRoles, UserRolesEnum } from '../utils/constants.js';
import { commentSchema } from './comment.schemas.js';

const router = Router();

router.use(verifyJwt);

router
  .route('/:projectId/:taskId')
  .get(isProjctAdmin(AvailableUserRoles), getComments)
  .post(isProjctAdmin(AvailableUserRoles), validate(commentSchema), createComment);

router
  .route('/:projectId/comment/:commentId')
  .put(isProjctAdmin(AvailableUserRoles), validate(commentSchema), updateComment)
  .delete(isProjctAdmin(AvailableUserRoles), deleteComment);

export default router;
