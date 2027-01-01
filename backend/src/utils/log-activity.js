import { Activity, activityActions } from '../models/activity.models.js';

export const logActivity = async ({ project, task = null, actor, action, meta = {} }) => {
  try {
    if (!activityActions.includes(action)) {
      throw new Error(`Unsupported activity action: ${action}`);
    }
    await Activity.create({ project, task, actor, action, meta });
  } catch (error) {
    console.error('Failed to log project activity', error);
  }
};
