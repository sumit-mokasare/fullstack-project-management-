import { Notification } from '../models/notification.models.js';
import { User } from '../models/user.models.js';
import { sentMail } from './mail.js';

export const createNotification = async ({
  userId,
  actorId,
  type,
  message,
  link,
  email = false,
}) => {
  if (actorId && userId.toString() === actorId.toString()) return;

  try {
    const user = await User.findById(userId).select('email username emailNotifications');
    if (!user) return;

    await Notification.create({ user: user._id, type, message, link });
    if (email && user.emailNotifications) {
      await sentMail({
        email: user.email,
        subject: message,
        mailGenContent: {
          body: {
            name: user.username,
            intro: message,
            action: {
              instructions: 'Open the task in your project:',
              button: {
                color: '#2563eb',
                text: 'View task',
                link: `${process.env.FRONTEND_URL}${link}`,
              },
            },
          },
        },
      });
    }
  } catch (error) {
    console.error('Failed to create notification', error);
  }
};
