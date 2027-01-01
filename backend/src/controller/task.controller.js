import { ProjectMember } from '../models/projectmember.models.js';
import { SubTask } from '../models/subtask.models.js';
import { Task } from '../models/task.models.js';
import { Comment } from '../models/comment.models.js';
import { logActivity } from '../utils/log-activity.js';
import { createNotification } from '../utils/notifications.js';
import { User } from '../models/user.models.js';
import { Project } from '../models/project.models.js';
import { apiError } from '../utils/api-error.js';
import { apiResponse } from '../utils/api-response.js';
import { asyncHandler } from '../utils/async-handler.js';
import { deleteFromCloudinary, removeLocalFile, uploadOnCloudinary } from '../utils/cloudinary.js';
import { publishProjectEvent } from '../utils/project-events.js';
import { tasksToCsv } from '../utils/task-csv.js';
import { permanentlyDeleteTask } from '../utils/trash.js';

const createTask = asyncHandler(async (req, res) => {
  const { title, description, status, email, dueDate, labels } = req.body;
  const { projectId } = req.params;
  const files = req.files;
  //   console.log(attachmentFiles);

  const project = await Project.findById(projectId);

  if (!project) {
    throw new apiError(404, 'Project not found');
  }

  const userMember = await User.findOne({ email });

  if (!userMember) {
    throw new apiError(404, 'user not found', false);
  }

  const isMember = await ProjectMember.findOne({
    user: userMember._id,
    project: projectId,
  });

  if (!isMember) {
    throw new apiError(400, 'this user not member of Your project', false);
  }

  const uploadedFile = [];
  try {
    for (const file of files || []) {
      const cloudinaryResult = await uploadOnCloudinary(file.path);
      if (!cloudinaryResult) {
        throw new apiError(502, 'Attachment upload failed. Please try again.');
      }
      uploadedFile.push({
        url: cloudinaryResult.url,
        publicId: cloudinaryResult.public_id,
        mimetype: file.mimetype,
        size: file.size,
      });
    }
  } catch (error) {
    await Promise.all(
      (files || []).map((file) =>
        removeLocalFile(file.path).catch((cleanupError) => {
          console.error('Failed to clean up temporary task upload', cleanupError);
        })
      )
    );
    await Promise.all(
      uploadedFile.map((file) =>
        deleteFromCloudinary(file.publicId).then((result) => {
          if (!result) console.error('Failed to clean up uploaded task attachment', file.publicId);
        })
      )
    );
    throw error;
  }

  let task;
  try {
    const position = await Task.countDocuments({ project: projectId, status, deletedAt: null });
    task = await Task.create({
      title,
      description,
      status,
      position,
      project: projectId,
      assignedBy: req.user._id,
      assignedTo: userMember._id,
      dueDate: dueDate ? new Date(`${dueDate}T00:00:00.000Z`) : null,
      labels,
      attachments: uploadedFile,
    });
  } catch (error) {
    await Promise.all(
      uploadedFile.map((file) =>
        deleteFromCloudinary(file.publicId).then((result) => {
          if (!result) console.error('Failed to clean up uploaded task attachment', file.publicId);
        })
      )
    );
    throw error;
  }

  const populateTask = await Task.findById(task._id)
    .populate('assignedBy', 'fullname username')
    .populate('assignedTo', 'fullname username avatar')
    .populate('project', 'name');

  await logActivity({
    project: projectId,
    task: task._id,
    actor: req.user._id,
    action: 'task_created',
    meta: { title },
  });
  await createNotification({
    userId: userMember._id,
    actorId: req.user._id,
    type: 'task_assigned',
    message: `You were assigned "${title}".`,
    link: `/projects/${projectId}/tasks/${task._id}`,
    email: true,
  });
  publishProjectEvent(projectId, 'task.created');

  return res
    .status(201)
    .json(new apiResponse(201, populateTask, 'Task created successfully', true));
});
const getTasks = asyncHandler(async (req, res) => {
  const { projectId } = req.params;

  const task = await Task.find({
    project: projectId,
    deletedAt: null,
  })
    .sort({ status: 1, position: 1, createdAt: 1, _id: 1 })
    .populate('assignedBy', 'fullname username')
    .populate('assignedTo', 'fullname username avatar')
    .populate('project', 'name');

  if (task.length === 0) {
    throw new apiError(404, 'project task not found', false);
  }

  return res.status(200).json(new apiResponse(200, task, 'tasks fetch successfully', true));
});
const getTasksById = asyncHandler(async (req, res) => {
  const { taskId } = req.params;

  const task = await Task.findOne({ _id: taskId, project: req.params.projectId, deletedAt: null })
    .populate('assignedBy', 'fullname username')
    .populate('assignedTo', 'fullname username avatar')
    .populate('project', 'name');

  if (!task) {
    throw new apiError(404, 'Task not found', false);
  }

  return res.status(200).json(new apiResponse(200, task, 'task fetch successfully', true));
});

const exportTasksCsv = asyncHandler(async (req, res) => {
  const { projectId } = req.params;
  const tasks = await Task.find({ project: projectId, deletedAt: null })
    .sort({ status: 1, position: 1, createdAt: 1, _id: 1 })
    .populate('assignedTo', 'fullname username')
    .populate('assignedBy', 'fullname username');

  res.set({
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="project-tasks-${projectId}.csv"`,
    'Cache-Control': 'private, no-store',
  });
  return res.status(200).send(tasksToCsv(tasks));
});
const updateTask = asyncHandler(async (req, res) => {
  const { title, description, email, dueDate, labels } = req.body;
  const { projectId, taskId } = req.params;

  const user = await User.findOne({ email });

  if (!user) {
    throw new apiError(400, 'User not Exist', false);
  }

  const task = await Task.findOne({ _id: taskId, project: projectId, deletedAt: null });

  const isMember = await ProjectMember.findOne({
    project: projectId,
    user: user._id,
  });

  if (!task || !isMember) {
    throw new apiError(403, 'not authorized', false);
  }

  const update = { title, description, assignedTo: user._id };
  if (Object.hasOwn(req.body, 'dueDate')) {
    update.dueDate = dueDate ? new Date(`${dueDate}T00:00:00.000Z`) : null;
  }
  if (Object.hasOwn(req.body, 'labels')) update.labels = labels;
  const updatedTask = await Task.findByIdAndUpdate(taskId, update, { new: true })
    .populate('assignedBy', 'fullname username')
    .populate('assignedTo', 'fullname username avatar')
    .populate('project', 'name');

  const previousAssignee = task.assignedTo.toString();
  if (previousAssignee !== user._id.toString()) {
    await logActivity({
      project: projectId,
      task: task._id,
      actor: req.user._id,
      action: 'task_assigned',
      meta: { title: task.title, from: previousAssignee, to: user.fullname || user.username },
    });
    await createNotification({
      userId: user._id,
      actorId: req.user._id,
      type: 'task_assigned',
      message: `You were assigned "${title}".`,
      link: `/projects/${projectId}/tasks/${task._id}`,
      email: true,
    });
  }
  if (task.title !== title || task.description !== description) {
    await logActivity({
      project: projectId,
      task: task._id,
      actor: req.user._id,
      action: 'task_updated',
      meta: { title },
    });
  }
  publishProjectEvent(projectId, 'task.updated');

  return res.status(200).json(new apiResponse(200, updatedTask, 'task update successfully', true));
});
const updateTaskStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  const { projectId, taskId } = req.params;

  const task = await Task.findOne({ _id: taskId, project: projectId, deletedAt: null });

  const isMember = await ProjectMember.findOne({
    project: projectId,
    user: req.user._id,
  });

  if (!task || !isMember) {
    throw new apiError(403, 'Not authorized');
  }

  const position =
    task.status === status
      ? (task.position ?? 0)
      : await Task.countDocuments({ project: projectId, status, deletedAt: null });
  const updateStatusTask = await Task.findByIdAndUpdate(
    taskId,
    { status, position },
    { new: true }
  );

  if (!updateStatusTask) {
    throw new apiError(400, 'task not found fiel to update status', false);
  }

  if (task.status !== status) {
    await Task.updateMany(
      {
        project: projectId,
        status: task.status,
        deletedAt: null,
        position: { $gt: task.position ?? 0 },
      },
      { $inc: { position: -1 } }
    );
    await logActivity({
      project: projectId,
      task: task._id,
      actor: req.user._id,
      action: 'status_changed',
      meta: { title: task.title, from: task.status, to: status },
    });

    await createNotification({
      userId: task.assignedTo,
      actorId: req.user._id,
      type: 'status_changed',
      message: `The status of "${task.title}" changed to ${status.replace('_', ' ')}.`,
      link: `/projects/${projectId}/tasks/${task._id}`,
    });
    publishProjectEvent(projectId, 'task.status_changed');
  }

  return res.status(200).json(new apiResponse(200, {}, 'stutus updated', true));
});

const reorderTask = asyncHandler(async (req, res) => {
  const { projectId, taskId } = req.params;
  const { status, position } = req.body;
  const task = await Task.findOne({ _id: taskId, project: projectId, deletedAt: null });
  if (!task) throw new apiError(404, 'Task not found');

  const affectedStatuses = [...new Set([task.status, status])];
  const columns = await Task.find({
    project: projectId,
    deletedAt: null,
    status: { $in: affectedStatuses },
  }).sort({ position: 1, createdAt: 1, _id: 1 });
  const sourceColumn = columns.filter(
    (columnTask) => columnTask.status === task.status && columnTask._id.toString() !== taskId
  );
  const destinationColumn =
    task.status === status
      ? sourceColumn
      : columns.filter((columnTask) => columnTask.status === status);
  const movedTask = { ...task.toObject(), status };
  destinationColumn.splice(Math.min(position, destinationColumn.length), 0, movedTask);

  const sourceUpdates =
    task.status === status
      ? []
      : sourceColumn.map((columnTask, index) => ({
          updateOne: {
            filter: { _id: columnTask._id, project: projectId },
            update: { $set: { position: index } },
          },
        }));
  const updates = [
    ...sourceUpdates,
    ...destinationColumn.map((columnTask, index) => ({
      updateOne: {
        filter: { _id: columnTask._id, project: projectId },
        update: { $set: { status, position: index } },
      },
    })),
  ];
  await Task.bulkWrite(updates);

  if (task.status !== status) {
    await logActivity({
      project: projectId,
      task: task._id,
      actor: req.user._id,
      action: 'status_changed',
      meta: { title: task.title, from: task.status, to: status },
    });
    await createNotification({
      userId: task.assignedTo,
      actorId: req.user._id,
      type: 'status_changed',
      message: `The status of "${task.title}" changed to ${status.replace('_', ' ')}.`,
      link: `/projects/${projectId}/tasks/${task._id}`,
    });
  }
  publishProjectEvent(projectId, 'task.reordered');

  const reorderedTasks = await Task.find({ project: projectId, deletedAt: null })
    .sort({ status: 1, position: 1, createdAt: 1, _id: 1 })
    .populate('assignedBy', 'fullname username')
    .populate('assignedTo', 'fullname username avatar')
    .populate('project', 'name');

  return res
    .status(200)
    .json(new apiResponse(200, reorderedTasks, 'Task order updated successfully'));
});

const deleteTask = asyncHandler(async (req, res) => {
  const { projectId, taskId } = req.params;

  const task = await Task.findOneAndUpdate(
    {
      _id: taskId,
      project: projectId,
      deletedAt: null,
    },
    { $set: { deletedAt: new Date(), deletedBy: req.user._id } },
    { new: true }
  );

  if (!task) {
    throw new apiError(404, 'Task not found');
  }

  await logActivity({
    project: projectId,
    task: task._id,
    actor: req.user._id,
    action: 'task_deleted',
    meta: { title: task.title },
  });

  await Task.updateMany(
    {
      project: projectId,
      status: task.status,
      deletedAt: null,
      position: { $gt: task.position },
    },
    { $inc: { position: -1 } }
  );

  publishProjectEvent(projectId, 'task.deleted');

  return res.status(200).json(new apiResponse(200, {}, 'Task moved to trash'));
});

const getTrashedTasks = asyncHandler(async (req, res) => {
  const tasks = await Task.find({ project: req.params.projectId, deletedAt: { $ne: null } })
    .sort({ deletedAt: -1 })
    .populate('assignedTo', 'fullname username')
    .populate('deletedBy', 'fullname username');
  return res.status(200).json(new apiResponse(200, tasks, 'Trash loaded successfully'));
});

const restoreTask = asyncHandler(async (req, res) => {
  const { projectId, taskId } = req.params;
  const task = await Task.findOne({ _id: taskId, project: projectId, deletedAt: { $ne: null } });
  if (!task) throw new apiError(404, 'Trashed task not found');

  task.deletedAt = null;
  task.deletedBy = null;
  task.position = await Task.countDocuments({
    project: projectId,
    status: task.status,
    deletedAt: null,
  });
  await task.save();
  publishProjectEvent(projectId, 'task.restored');
  return res.status(200).json(new apiResponse(200, task, 'Task restored successfully'));
});

const permanentlyDeleteTrashedTask = asyncHandler(async (req, res) => {
  const task = await Task.findOne({
    _id: req.params.taskId,
    project: req.params.projectId,
    deletedAt: { $ne: null },
  });
  if (!task) throw new apiError(404, 'Trashed task not found');

  await permanentlyDeleteTask(task);
  publishProjectEvent(req.params.projectId, 'task.purged');
  return res.status(200).json(new apiResponse(200, {}, 'Task permanently deleted'));
});

const deleteTaskAttachment = asyncHandler(async (req, res) => {
  const { projectId, taskId, attachmentId } = req.params;
  const task = await Task.findOne({ _id: taskId, project: projectId, deletedAt: null });
  if (!task) throw new apiError(404, 'Task not found');

  const attachment = task.attachments.id(attachmentId);
  if (!attachment) throw new apiError(404, 'Attachment not found');

  const deletion = await deleteFromCloudinary(attachment.publicId);
  if (!deletion) throw new apiError(502, 'Attachment could not be deleted. Please try again.');

  attachment.deleteOne();
  await task.save();
  publishProjectEvent(projectId, 'task.attachment_deleted');

  return res
    .status(200)
    .json(new apiResponse(200, task.attachments, 'Attachment deleted successfully'));
});

const addSubTask = asyncHandler(async (req, res) => {
  const { title, isCompleted } = req.body;
  const { taskId } = req.params;

  console.log(typeof isCompleted);

  const task = await Task.findOne({ _id: taskId, deletedAt: null });

  if (!task) {
    throw new apiError(400, 'task is not found');
  }

  const subTask = await SubTask.create({
    title,
    isCompleted,
    task: task._id,
    createdBy: req.user._id,
  });

  if (!subTask) {
    throw new apiError(400, 'subTask is not created');
  }

  publishProjectEvent(task.project, 'task.subtask_added');
  return res.status(200).json(new apiResponse(200, subTask, 'subtask created successfully', true));
});
const getSubTask = asyncHandler(async (req, res) => {
  const { taskId } = req.params;

  const task = await Task.findOne({ _id: taskId, deletedAt: null });

  if (!task) {
    throw new apiError(400, 'task is not found');
  }

  const subTasks = await SubTask.find({ task: taskId });

  if (subTasks.length === 0) {
    throw new apiError(400, 'subtask is not found');
  }

  return res.status(200).json(new apiResponse(200, subTasks, 'subtask fetched successfully', true));
});
const updateSubTask = asyncHandler(async (req, res) => {
  const { title, isCompleted } = req.body;
  const { taskId, subtaskId } = req.params;

  const subtask = await SubTask.findOne({
    _id: subtaskId,
    task: taskId,
  });

  if (!subtask) {
    throw new apiError(404, 'subtask is not found');
  }

  const updatedSubTask = await SubTask.findByIdAndUpdate(
    subtask._id,
    {
      title,
      isCompleted,
    },
    { new: true }
  ).populate('createdBy', 'avatar username');

  if (!updatedSubTask) {
    throw new apiError(404, 'Field to update subtask ');
  }
  const task = await Task.findOne({ _id: taskId, deletedAt: null }).select('project');
  if (task) publishProjectEvent(task.project, 'task.subtask_updated');

  return res
    .status(200)
    .json(new apiResponse(200, updatedSubTask, 'SubTask update successfully', true));
});

const deleteSubTask = asyncHandler(async (req, res) => {
  const { subtaskId } = req.params;

  const subtask = await SubTask.findByIdAndDelete(subtaskId).populate(
    'createdBy',
    'avatar username'
  );

  if (!subtask) {
    throw new apiError(400, 'for some resone subtask not deleted', false);
  }

  const task = await Task.findOne({ _id: subtask.task, deletedAt: null }).select('project');
  if (task) publishProjectEvent(task.project, 'task.subtask_deleted');
  return res
    .status(200)
    .json(new apiResponse(200, deleteSubTask, 'SubTask delete successfully', true));
});

export {
  createTask,
  updateTask,
  getTasks,
  getTasksById,
  exportTasksCsv,
  deleteTask,
  getTrashedTasks,
  restoreTask,
  permanentlyDeleteTrashedTask,
  deleteTaskAttachment,
  updateTaskStatus,
  reorderTask,
  addSubTask,
  getSubTask,
  updateSubTask,
  deleteSubTask,
};
