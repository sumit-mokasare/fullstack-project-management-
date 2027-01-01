import { Router } from 'express';
import validate from '../middlewares/validator.middleware.js';
import {
  createTaskSchema,
  reorderTaskSchema,
  subtaskSchema,
  updateTaskSchema,
  updateTaskStatusSchema,
} from './task.schemas.js';
import {
  addSubTask,
  createTask,
  deleteTaskAttachment,
  getTrashedTasks,
  restoreTask,
  permanentlyDeleteTrashedTask,
  exportTasksCsv,
  deleteSubTask,
  deleteTask,
  getSubTask,
  getTasks,
  getTasksById,
  updateSubTask,
  updateTask,
  updateTaskStatus,
  reorderTask,
} from '../controller/task.controller.js';
import { upload, uploadTaskFiles } from '../middlewares/multer.middleware.js';
import { isProjctAdmin, verifyJwt } from '../middlewares/auth.middleswares.js';
import { UserRolesEnum } from '../utils/constants.js';
const router = Router();
router.use(verifyJwt);

router.get(
  '/:projectId/trash',
  isProjctAdmin([UserRolesEnum.ADMIN, UserRolesEnum.PROJECT_ADMIN, UserRolesEnum.PROJECT_MANGER]),
  getTrashedTasks
);
router.post(
  '/:projectId/task/:taskId/restore',
  isProjctAdmin([UserRolesEnum.ADMIN, UserRolesEnum.PROJECT_ADMIN, UserRolesEnum.PROJECT_MANGER]),
  restoreTask
);
router.delete(
  '/:projectId/trash/:taskId',
  isProjctAdmin([UserRolesEnum.ADMIN, UserRolesEnum.PROJECT_ADMIN, UserRolesEnum.PROJECT_MANGER]),
  permanentlyDeleteTrashedTask
);
router.get(
  '/:projectId/export.csv',
  isProjctAdmin([
    UserRolesEnum.ADMIN,
    UserRolesEnum.PROJECT_ADMIN,
    UserRolesEnum.PROJECT_MANGER,
    UserRolesEnum.MEMBER,
  ]),
  exportTasksCsv
);
router
  .route('/:projectId')
  .post(
    isProjctAdmin([UserRolesEnum.ADMIN, UserRolesEnum.PROJECT_ADMIN, UserRolesEnum.PROJECT_MANGER]),
    uploadTaskFiles,
    validate(createTaskSchema),
    createTask
  )
  .get(
    isProjctAdmin([
      UserRolesEnum.ADMIN,
      UserRolesEnum.PROJECT_ADMIN,
      UserRolesEnum.PROJECT_MANGER,
      UserRolesEnum.MEMBER,
    ]),
    getTasks
  );

router
  .route('/:projectId/updateStatus/:taskId')
  .put(
    upload.none(),
    isProjctAdmin([
      UserRolesEnum.ADMIN,
      UserRolesEnum.PROJECT_ADMIN,
      UserRolesEnum.PROJECT_MANGER,
      UserRolesEnum.MEMBER,
    ]),
    validate(updateTaskStatusSchema),
    updateTaskStatus
  );
router
  .route('/:projectId/reorder/:taskId')
  .put(
    upload.none(),
    isProjctAdmin([
      UserRolesEnum.ADMIN,
      UserRolesEnum.PROJECT_ADMIN,
      UserRolesEnum.PROJECT_MANGER,
      UserRolesEnum.MEMBER,
    ]),
    validate(reorderTaskSchema),
    reorderTask
  );

router
  .route('/:projectId/task/:taskId')
  .get(
    isProjctAdmin([
      UserRolesEnum.ADMIN,
      UserRolesEnum.PROJECT_ADMIN,
      UserRolesEnum.PROJECT_MANGER,
      UserRolesEnum.MEMBER,
    ]),
    getTasksById
  )
  .put(
    upload.none(),
    isProjctAdmin([UserRolesEnum.ADMIN, UserRolesEnum.PROJECT_ADMIN, UserRolesEnum.PROJECT_MANGER]),
    validate(updateTaskSchema),
    updateTask
  )
  .delete(
    isProjctAdmin([UserRolesEnum.ADMIN, UserRolesEnum.PROJECT_ADMIN, UserRolesEnum.PROJECT_MANGER]),
    deleteTask
  );
router.delete(
  '/:projectId/task/:taskId/attachments/:attachmentId',
  isProjctAdmin([UserRolesEnum.ADMIN, UserRolesEnum.PROJECT_ADMIN, UserRolesEnum.PROJECT_MANGER]),
  deleteTaskAttachment
);

// subtask routes

router
  .route('/:projectId/subtask/:taskId')
  .post(
    upload.none(),
    isProjctAdmin([UserRolesEnum.ADMIN, UserRolesEnum.PROJECT_ADMIN, UserRolesEnum.PROJECT_MANGER]),
    validate(subtaskSchema),
    addSubTask
  )
  .get(
    isProjctAdmin([
      UserRolesEnum.ADMIN,
      UserRolesEnum.PROJECT_ADMIN,
      UserRolesEnum.PROJECT_MANGER,
      UserRolesEnum.MEMBER,
    ]),
    getSubTask
  );

router
  .route('/:projectId/updatedSubTask/:taskId/:subtaskId')
  .put(
    upload.none(),
    isProjctAdmin([
      UserRolesEnum.ADMIN,
      UserRolesEnum.PROJECT_ADMIN,
      UserRolesEnum.PROJECT_MANGER,
      UserRolesEnum.MEMBER,
    ]),
    validate(subtaskSchema),
    updateSubTask
  )
  .delete(
    isProjctAdmin([UserRolesEnum.ADMIN, UserRolesEnum.PROJECT_ADMIN, UserRolesEnum.PROJECT_MANGER]),
    deleteSubTask
  );
export default router;
