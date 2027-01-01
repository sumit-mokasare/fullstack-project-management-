import mongoose from 'mongoose';
import { Project } from '../models/project.models.js';
import { ProjectMember } from '../models/projectmember.models.js';
import { apiError } from '../utils/api-error.js';
import { asyncHandler } from '../utils/async-handler.js';
import { subscribeToProject } from '../utils/project-events.js';

const streamProjectEvents = asyncHandler(async (req, res) => {
  const { projectId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(projectId)) {
    throw new apiError(400, 'Invalid project ID');
  }

  const project = await Project.exists({ _id: projectId, deletedAt: null });
  if (!project) throw new apiError(404, 'Project not found');

  const membership = await ProjectMember.exists({
    project: projectId,
    user: req.user._id,
  });
  if (!membership) throw new apiError(403, 'You are not a member of this project');

  res.status(200);
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders();
  res.write('event: connected\ndata: {}\n\n');

  const unsubscribe = subscribeToProject(projectId, req.user._id, res);
  const heartbeat = setInterval(() => res.write(': keep-alive\n\n'), 25_000);
  heartbeat.unref();

  req.on('close', () => {
    clearInterval(heartbeat);
    unsubscribe();
  });
});

export { streamProjectEvents };
