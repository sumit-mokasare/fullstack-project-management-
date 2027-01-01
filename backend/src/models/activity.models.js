import { Schema, model } from 'mongoose';

export const activityActions = [
  'task_created',
  'task_updated',
  'status_changed',
  'task_assigned',
  'task_deleted',
  'member_added',
  'member_removed',
  'comment_added',
];

const activitySchema = new Schema(
  {
    project: { type: Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    task: { type: Schema.Types.ObjectId, ref: 'Task', default: null },
    actor: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    action: { type: String, enum: activityActions, required: true },
    meta: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

activitySchema.index({ project: 1, createdAt: -1, _id: -1 });

export const Activity = model('Activity', activitySchema);
