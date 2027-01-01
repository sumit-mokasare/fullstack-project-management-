import cron from 'node-cron';
import { Task } from '../models/task.models.js';
import { Notification } from '../models/notification.models.js';
import { createNotification } from '../utils/notifications.js';

const getTomorrowRange = (now = new Date()) => {
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const start = new Date(Date.UTC(tomorrow.getFullYear(), tomorrow.getMonth(), tomorrow.getDate()));
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return { start, end };
};

const getTodayRange = () => {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return { start: today, end: new Date(today.getTime() + 24 * 60 * 60 * 1000) };
};

export const sendDueTomorrowNotifications = async () => {
  const { start, end } = getTomorrowRange();
  const today = getTodayRange();
  const tasks = await Task.find({
    deletedAt: null,
    dueDate: { $gte: start, $lt: end },
    status: { $ne: 'done' },
  })
    .select('_id title project assignedTo')
    .populate({ path: 'project', match: { deletedAt: null }, select: '_id' });

  for (const task of tasks) {
    if (!task.project) continue;
    const link = `/projects/${task.project}/tasks/${task._id}`;
    const alreadySent = await Notification.exists({
      user: task.assignedTo,
      type: 'due_tomorrow',
      link,
      createdAt: { $gte: today.start, $lt: today.end },
    });
    if (alreadySent) continue;

    await createNotification({
      userId: task.assignedTo,
      type: 'due_tomorrow',
      message: `Task "${task.title}" is due tomorrow.`,
      link,
      email: true,
    });
  }
};

export const startNotificationJobs = () => {
  cron.schedule('0 9 * * *', () => {
    sendDueTomorrowNotifications().catch((error) => {
      console.error('Due date reminder job failed', error);
    });
  });
};
