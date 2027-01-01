import { z } from 'zod';

export const notificationPreferencesSchema = z.object({
  emailNotifications: z.boolean(),
});
