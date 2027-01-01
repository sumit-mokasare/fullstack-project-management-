import { z } from 'zod';
import { availableTaskStatuses } from '../utils/constants.js';

const taskFields = {
  title: z.string().trim().min(3, 'Title must be at least 3 characters'),
  description: z.string().trim().min(5, 'Description must be at least 5 characters'),
  email: z.string().trim().email('Enter a valid assignee email address'),
};

const status = z.string().refine((value) => availableTaskStatuses.includes(value), {
  message: 'Select a valid task status',
});
const dueDateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Due date must be a valid date')
  .refine((value) => {
    const [year, month, day] = value.split('-').map(Number);
    const parsed = new Date(Date.UTC(year, month - 1, day));
    return (
      parsed.getUTCFullYear() === year &&
      parsed.getUTCMonth() === month - 1 &&
      parsed.getUTCDate() === day
    );
  }, 'Due date must be a real calendar date');
const dueDate = dueDateString.optional().nullable();
const labels = z.preprocess(
  (value) => {
    if (typeof value === 'string') {
      return value.trim() ? value.split(',') : [];
    }
    return value;
  },
  z
    .array(z.string().trim().min(1).max(30, 'Labels must be 30 characters or fewer'))
    .max(10, 'A task can have at most 10 labels')
    .transform((values) =>
      values.filter(
        (value, index) =>
          values.findIndex((candidate) => candidate.toLowerCase() === value.toLowerCase()) === index
      )
    )
);

export const createTaskSchema = z.object({ ...taskFields, status, dueDate, labels: labels.default([]) });
export const updateTaskSchema = z.object({ ...taskFields, dueDate, labels: labels.optional() });
export const updateTaskStatusSchema = z.object({ status });
export const reorderTaskSchema = z.object({
  status,
  position: z.number().int().min(0),
});
export const subtaskSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters'),
  isCompleted: z.preprocess(
    (value) => (value === 'true' ? true : value === 'false' ? false : value),
    z.boolean({ message: 'Completion must be true or false' })
  ),
});
