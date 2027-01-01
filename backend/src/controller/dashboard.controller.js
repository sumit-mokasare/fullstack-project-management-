import { ProjectMember } from '../models/projectmember.models.js';
import { Project } from '../models/project.models.js';
import { Task } from '../models/task.models.js';
import { apiResponse } from '../utils/api-response.js';
import { asyncHandler } from '../utils/async-handler.js';

const getDashboard = asyncHandler(async (req, res) => {
  const memberships = await ProjectMember.find({ user: req.user._id }).select('project role');
  const activeProjects = await Project.find({
    _id: { $in: memberships.map((membership) => membership.project) },
    deletedAt: null,
  }).select('_id');

  const projectIds = activeProjects.map((project) => project._id);
  const projectIdSet = new Set(projectIds.map((projectId) => projectId.toString()));
  const activeMemberships = memberships.filter((membership) =>
    projectIdSet.has(membership.project.toString())
  );

  const now = new Date();
  const todayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const weekEnd = new Date(todayStart.getTime() + 7 * 24 * 60 * 60 * 1000);
  const taskFilter = {
    assignedTo: req.user._id,
    project: { $in: projectIds },
    deletedAt: null,
  };

  const [statusCounts, overdueTasks, upcomingTasks] = await Promise.all([
    Task.aggregate([{ $match: taskFilter }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    Task.countDocuments({
      ...taskFilter,
      status: { $ne: 'done' },
      dueDate: { $lt: todayStart, $ne: null },
    }),

    Task.find({
      ...taskFilter,
      status: { $ne: 'done' },
      dueDate: { $gte: todayStart, $lt: weekEnd },
    })
      .sort({ dueDate: 1 })
      .limit(10)
      .populate('project', 'name'),
  ]);

  const tasksByStatus = { todo: 0, in_progress: 0, done: 0 };

  for (const status of statusCounts) {
    if (Object.hasOwn(tasksByStatus, status._id)) {
      tasksByStatus[status._id] = status.count;
    }
  }

  return res.status(200).json(
    new apiResponse(
      200,
      {
        projectCount: activeMemberships.length,
        adminProjectCount: activeMemberships.filter((membership) => membership.role === 'admin')
          .length,
        memberProjectCount: activeMemberships.filter((membership) => membership.role !== 'admin')
          .length,
        tasksByStatus,
        overdueTaskCount: overdueTasks,
        upcomingTasks,
      },
      'Dashboard loaded successfully'
    )
  );
});

export { getDashboard };
