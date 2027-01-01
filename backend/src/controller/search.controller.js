import { Project } from '../models/project.models.js';
import { ProjectMember } from '../models/projectmember.models.js';
import { Task } from '../models/task.models.js';
import { apiError } from '../utils/api-error.js';
import { apiResponse } from '../utils/api-response.js';
import { asyncHandler } from '../utils/async-handler.js';

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const searchProjectsAndTasks = asyncHandler(async (req, res) => {
  const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';

  if (query.length < 2 || query.length > 100) {
    throw new apiError(400, 'Search text must be between 2 and 100 characters');
  }

  const memberProjectIds = await ProjectMember.distinct('project', { user: req.user._id });

  const projectIds = await Project.find({
    _id: { $in: memberProjectIds },
    deletedAt: null,
  }).distinct('_id');

  const expression = new RegExp(escapeRegex(query), 'i');

  const [projects, tasks] = await Promise.all([
    Project.find({ _id: { $in: projectIds }, name: expression })
      .select('name description')
      .limit(10),
    Task.find({
      project: { $in: projectIds },
      deletedAt: null,
      $or: [{ title: expression }, { description: expression }],
    })
      .sort({ updatedAt: -1, _id: -1 })
      .limit(10)
      .select('title description project status dueDate')
      .populate('project', 'name'),
  ]);

  return res.status(200).json(
    new apiResponse(
      200,
      {
        projects: projects.map((project) => ({
          id: project._id,
          title: project.name,
          description: project.description,
          url: `/projects/${project._id}`,
        })),
        tasks: tasks.map((task) => ({
          id: task._id,
          title: task.title,
          description: task.description,
          projectName: task.project?.name,
          url: `/projects/${task.project?._id}/tasks/${task._id}`,
        })),
      },
      'Search results loaded successfully'
    )
  );
});

export { searchProjectsAndTasks };
