import mongoose from 'mongoose';
import { Activity } from '../models/activity.models.js';
import { asyncHandler } from '../utils/async-handler.js';
import { apiError } from '../utils/api-error.js';
import { apiResponse } from '../utils/api-response.js';
import { encodePageCursor, getCursorFilter, getPageCursor } from '../utils/pagination.js';

const getActivity = asyncHandler(async (req, res) => {
  const { projectId } = req.params;
  const limit = req.query.limit === undefined ? 30 : Number(req.query.limit);
  const { before, taskId } = req.query;
  const cursor = getPageCursor(req.query.cursor);

  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new apiError(400, 'limit must be an integer between 1 and 100');
  }
  if (before && Number.isNaN(Date.parse(before))) {
    throw new apiError(400, 'before must be a valid date');
  }
  if (taskId && !mongoose.Types.ObjectId.isValid(taskId)) {
    throw new apiError(400, 'taskId must be a valid task ID');
  }

  const filter = { project: projectId };
  if (before) filter.createdAt = { $lt: new Date(before) };
  if (taskId) filter.task = taskId;
  if (cursor) filter.$and = [getCursorFilter(cursor)];

  const result = await Activity.find(filter)
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit + 1)
    .populate('actor', 'fullname username avatar')
    .populate('task', 'title');
  const hasMore = result.length > limit;
  const activities = result.slice(0, limit);
  const nextCursor = hasMore ? encodePageCursor(activities[activities.length - 1]) : null;

  return res
    .status(200)
    .json(new apiResponse(200, { items: activities, nextCursor }, 'Activity loaded successfully'));
});

export { getActivity };
