import cron from 'node-cron';
import { Project } from '../models/project.models.js';
import { Task } from '../models/task.models.js';
import { permanentlyDeleteProject, permanentlyDeleteTask } from '../utils/trash.js';

const retentionMilliseconds = 30 * 24 * 60 * 60 * 1000;

export const getTrashPurgeCutoff = (now = new Date()) =>
  new Date(now.getTime() - retentionMilliseconds);

export const purgeExpiredTrashedTasks = async (now = new Date()) => {
  const tasks = await Task.find({ deletedAt: { $lte: getTrashPurgeCutoff(now) } });
  let purgedCount = 0;

  for (const task of tasks) {
    try {
      await permanentlyDeleteTask(task);
      purgedCount += 1;
    } catch (error) {
      console.error(`Could not purge trashed task ${task._id}`, error);
    }
  }

  return purgedCount;
};

export const purgeExpiredTrashedProjects = async (now = new Date()) => {
  const projects = await Project.find({ deletedAt: { $lte: getTrashPurgeCutoff(now) } });
  let purgedCount = 0;

  for (const project of projects) {
    try {
      await permanentlyDeleteProject(project);
      purgedCount += 1;
    } catch (error) {
      console.error(`Could not purge trashed project ${project._id}`, error);
    }
  }

  return purgedCount;
};

export const startTrashPurgeJob = () => {
  cron.schedule('0 2 * * *', () => {
    Promise.all([purgeExpiredTrashedTasks(), purgeExpiredTrashedProjects()]).catch((error) => {
      console.error('Trash purge job failed', error);
    });
  });
};
