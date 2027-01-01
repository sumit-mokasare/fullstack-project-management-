import mongoose from 'mongoose';
import { Comment } from '../models/comment.models.js';
import { Task } from '../models/task.models.js';
import { asyncHandler } from '../utils/async-handler.js';
import { apiError } from '../utils/api-error.js';
import { apiResponse } from '../utils/api-response.js';
import { UserRolesEnum } from '../utils/constants.js';
import { logActivity } from '../utils/log-activity.js';
import { createNotification } from '../utils/notifications.js';
import { publishProjectEvent } from '../utils/project-events.js';

const commentAuthorFields = 'fullname username avatar';

const findTaskInProject = async (projectId, taskId) => {
  const task = await Task.findOne({
    _id: taskId,
    project: projectId,
    deletedAt: null,
  }).select('_id title assignedTo');
  if (!task) throw new apiError(404, 'Task not found in this project');
  return task;
};

const getComments = asyncHandler(async (req, res) => {
  const { projectId, taskId } = req.params;
  const task = await findTaskInProject(projectId, taskId);
  const comments = await Comment.find({ project: projectId, task: task._id })
    .sort({ createdAt: 1, _id: 1 })
    .populate('author', commentAuthorFields);

  return res.status(200).json(new apiResponse(200, comments, 'Comments loaded successfully'));
});

const createComment = asyncHandler(async (req, res) => {
  const { projectId, taskId } = req.params;
  const task = await findTaskInProject(projectId, taskId);
  const comment = await Comment.create({
    task: task._id,
    project: projectId,
    author: req.user._id,
    content: req.body.content,
  });
  await comment.populate('author', commentAuthorFields);

  await logActivity({
    project: projectId,
    task: task._id,
    actor: req.user._id,
    action: 'comment_added',
    meta: { title: task.title },
  });
  await createNotification({
    userId: task.assignedTo,
    actorId: req.user._id,
    type: 'comment_added',
    message: `A new comment was added to "${task.title}".`,
    link: `/projects/${projectId}/tasks/${task._id}`,
  });
  publishProjectEvent(projectId, 'comment.added');

  return res.status(201).json(new apiResponse(201, comment, 'Comment added successfully'));
});

const updateComment = asyncHandler(async (req, res) => {
  const { projectId, commentId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(commentId)) {
    throw new apiError(400, 'Invalid comment ID');
  }

  const comment = await Comment.findOne({ _id: commentId, project: projectId });
  if (!comment) throw new apiError(404, 'Comment not found');
  if (comment.author.toString() !== req.user._id.toString()) {
    throw new apiError(403, 'Only the comment author can edit this comment');
  }

  comment.content = req.body.content;
  comment.editedAt = new Date();
  await comment.save();
  await comment.populate('author', commentAuthorFields);
  publishProjectEvent(projectId, 'comment.updated');

  return res.status(200).json(new apiResponse(200, comment, 'Comment updated successfully'));
});

const deleteComment = asyncHandler(async (req, res) => {
  const { projectId, commentId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(commentId)) {
    throw new apiError(400, 'Invalid comment ID');
  }

  const comment = await Comment.findOne({ _id: commentId, project: projectId });
  if (!comment) throw new apiError(404, 'Comment not found');

  const isAuthor = comment.author.toString() === req.user._id.toString();
  const isProjectAdmin = [
    UserRolesEnum.ADMIN,
    UserRolesEnum.PROJECT_ADMIN,
  ].includes(req.projectMember.role);
  if (!isAuthor && !isProjectAdmin) {
    throw new apiError(403, 'Only the author or a project admin can delete this comment');
  }

  await comment.deleteOne();
  publishProjectEvent(projectId, 'comment.deleted');
  return res.status(200).json(new apiResponse(200, {}, 'Comment deleted successfully'));
});

export { getComments, createComment, updateComment, deleteComment };
