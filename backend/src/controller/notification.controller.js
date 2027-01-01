import mongoose from 'mongoose';
import { Notification } from '../models/notification.models.js';
import { User } from '../models/user.models.js';
import { asyncHandler } from '../utils/async-handler.js';
import { apiError } from '../utils/api-error.js';
import { apiResponse } from '../utils/api-response.js';
import { encodePageCursor, getCursorFilter, getPageCursor } from '../utils/pagination.js';

const getNotifications = asyncHandler(async (req, res) => {
  const limit = req.query.limit === undefined ? 20 : Number(req.query.limit);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new apiError(400, 'limit must be an integer between 1 and 100');
  }
  const unreadOnly = req.query.unread === 'true';
  if (req.query.unread !== undefined && !['true', 'false'].includes(req.query.unread)) {
    throw new apiError(400, 'unread must be true or false');
  }
  const filter = { user: req.user._id };
  if (unreadOnly) filter.isRead = false;
  const cursor = getPageCursor(req.query.cursor);
  if (cursor) filter.$and = [getCursorFilter(cursor)];

  const [notifications, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1, _id: -1 }).limit(limit + 1),
    Notification.countDocuments({ user: req.user._id, isRead: false }),
  ]);
  const hasMore = notifications.length > limit;
  const items = notifications.slice(0, limit);
  const nextCursor = hasMore ? encodePageCursor(items[items.length - 1]) : null;

  return res.status(200).json(
    new apiResponse(
      200,
      { notifications: items, unreadCount, nextCursor },
      'Notifications loaded successfully'
    )
  );
});

const markNotificationRead = asyncHandler(async (req, res) => {
  const { notificationId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(notificationId)) {
    throw new apiError(400, 'Invalid notification ID');
  }

  const notification = await Notification.findOneAndUpdate(
    { _id: notificationId, user: req.user._id },
    { isRead: true },
    { new: true }
  );
  if (!notification) throw new apiError(404, 'Notification not found');

  return res.status(200).json(new apiResponse(200, notification, 'Notification marked as read'));
});

const markAllNotificationsRead = asyncHandler(async (req, res) => {
  const result = await Notification.updateMany(
    { user: req.user._id, isRead: false },
    { isRead: true }
  );
  return res.status(200).json(
    new apiResponse(200, { modifiedCount: result.modifiedCount }, 'Notifications marked as read')
  );
});

const deleteAllNotifications = asyncHandler(async (req, res) => {
  const result = await Notification.deleteMany({ user: req.user._id });
  return res.status(200).json(
    new apiResponse(
      200,
      { deletedCount: result.deletedCount },
      'Notifications cleared successfully'
    )
  );
});

const deleteNotification = asyncHandler(async (req, res) => {
  const { notificationId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(notificationId)) {
    throw new apiError(400, 'Invalid notification ID');
  }

  const notification = await Notification.findOneAndDelete({
    _id: notificationId,
    user: req.user._id,
  });
  if (!notification) throw new apiError(404, 'Notification not found');

  return res.status(200).json(
    new apiResponse(200, { deletedId: notification._id }, 'Notification deleted successfully')
  );
});

const updateNotificationPreferences = asyncHandler(async (req, res) => {
  const user = await User.findByIdAndUpdate(
    req.user._id,
    { emailNotifications: req.body.emailNotifications },
    { new: true, runValidators: true }
  ).select('emailNotifications');
  if (!user) throw new apiError(404, 'User not found');

  return res.status(200).json(
    new apiResponse(200, user, 'Notification preferences updated successfully')
  );
});

export {
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  deleteAllNotifications,
  deleteNotification,
  updateNotificationPreferences,
};
