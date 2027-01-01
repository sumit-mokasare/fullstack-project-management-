import { Router } from 'express';
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  deleteAllNotifications,
  deleteNotification,
  updateNotificationPreferences,
} from '../controller/notification.controller.js';
import { verifyJwt } from '../middlewares/auth.middleswares.js';
import validate from '../middlewares/validator.middleware.js';
import { notificationPreferencesSchema } from './notification.schemas.js';

const router = Router();

router.use(verifyJwt);
router.get('/', getNotifications);
router.delete('/', deleteAllNotifications);
router.put('/read-all', markAllNotificationsRead);
router.put('/preferences', validate(notificationPreferencesSchema), updateNotificationPreferences);
router.put('/:notificationId/read', markNotificationRead);
router.delete('/:notificationId', deleteNotification);

export default router;
