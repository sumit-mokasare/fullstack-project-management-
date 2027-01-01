import { Activity } from '../models/activity.models.js';
import { Comment } from '../models/comment.models.js';
import { SubTask } from '../models/subtask.models.js';
import { Task } from '../models/task.models.js';
import { Project } from '../models/project.models.js';
import { ProjectMember } from '../models/projectmember.models.js';
import { ProjectNote } from '../models/note.models.js';
import { ProjectInvitation } from '../models/project-invitation.models.js';
import { apiError } from './api-error.js';
import { deleteFromCloudinary } from './cloudinary.js';
import { closeProjectSubscribers } from './project-events.js';

export const permanentlyDeleteTask = async (task) => {
  for (const attachment of task.attachments) {
    if (!attachment.publicId) continue;
    const deletion = await deleteFromCloudinary(attachment.publicId);
    if (!deletion) throw new apiError(502, 'Task attachments could not be purged');
  }

  await Promise.all([
    Comment.deleteMany({ task: task._id }),
    SubTask.deleteMany({ task: task._id }),
    Activity.deleteMany({ task: task._id }),
  ]);
  await Task.deleteOne({ _id: task._id });
};

export const permanentlyDeleteProject = async (project) => {
  const tasks = await Task.find({ project: project._id });
  for (const task of tasks) await permanentlyDeleteTask(task);

  await Promise.all([
    ProjectNote.deleteMany({ project: project._id }),
    ProjectInvitation.deleteMany({ project: project._id }),
    Activity.deleteMany({ project: project._id }),
    ProjectMember.deleteMany({ project: project._id }),
  ]);
  await Project.deleteOne({ _id: project._id });
  closeProjectSubscribers(project._id);
};
