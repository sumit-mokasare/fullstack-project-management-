import { z } from "zod";

// Keep these rules aligned with backend/src/routes/auth.schemas.js.
export const emailSchema = z.string().trim().email("Enter a valid email address");
export const passwordSchema = z.string().min(8, "Password must be at least 8 characters");

export const loginSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
});
export const resetPasswordSchema = z.object({ password: passwordSchema });

export const registerSchema = z.object({
  fullname: z.string().trim().min(2, "Full name must be at least 2 characters"),
  email: z.string().trim().email("Enter a valid email address"),
  username: z
    .string()
    .trim()
    .min(3, "Username must be at least 3 characters")
    .max(13, "Username must be at most 13 characters")
    .regex(/^[a-zA-Z0-9_]+$/, "Only letters, numbers and underscore allowed"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  avatar: z.any().refine((f) => !f || f.size <= 1_000_000, "Avatar must be under 1MB"),
});

// Keep these rules aligned with backend/src/routes/project.schemas.js.
export const projectSchema = z.object({
  name: z.string().trim().min(3, "Project name must be at least 3 characters"),
  description: z.string().trim().min(5, "Description must be at least 5 characters"),
});

export const projectMemberSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  role: z.enum(["admin", "project_admin", "project_manger", "member"]),
});
export const projectRoleSchema = z.enum(["admin", "project_admin", "project_manger", "member"]);

// Keep these rules aligned with backend/src/routes/task.schemas.js.
const taskFields = {
  title: z.string().trim().min(3, "Title must be at least 3 characters"),
  description: z.string().trim().min(5, "Description must be at least 5 characters"),
  email: z.string().trim().email("Enter a valid assignee email address"),
};
const dueDateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Due date must be a valid date")
  .refine((value) => {
    const [year, month, day] = value.split("-").map(Number);
    const parsed = new Date(Date.UTC(year, month - 1, day));
    return (
      parsed.getUTCFullYear() === year &&
      parsed.getUTCMonth() === month - 1 &&
      parsed.getUTCDate() === day
    );
  }, "Due date must be a real calendar date");
const dueDate = z.union([z.literal(""), dueDateString, z.null()]).optional();
const taskLabels = z.preprocess(
  (value) => {
    if (typeof value === "string") return value.trim() ? value.split(",") : [];
    return value;
  },
  z
    .array(z.string().trim().min(1).max(30, "Labels must be 30 characters or fewer"))
    .max(10, "A task can have at most 10 labels")
    .transform((values) =>
      values.filter(
        (value, index) =>
          values.findIndex((candidate) => candidate.toLowerCase() === value.toLowerCase()) === index,
      ),
    ),
);

export const createTaskSchema = z.object({
  ...taskFields,
  status: z.enum(["todo", "in_progress", "done"]),
  dueDate,
  labels: taskLabels.default([]),
});
export const updateTaskSchema = z.object({ ...taskFields, dueDate, labels: taskLabels.optional() });
export const updateTaskStatusSchema = z.object({
  status: z.enum(["todo", "in_progress", "done"]),
});
export const reorderTaskSchema = z.object({
  status: z.enum(["todo", "in_progress", "done"]),
  position: z.number().int().min(0),
});
export const subtaskSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters"),
  isCompleted: z.boolean(),
});

// Keep this rule aligned with backend/src/routes/note.schemas.js.
export const noteSchema = z.object({
  content: z.string().trim().min(1, "Note content is required"),
});

// Keep this rule aligned with backend/src/routes/comment.schemas.js.
export const commentSchema = z.object({
  content: z.string().trim().min(1, "Comment cannot be empty").max(1000, "Comment must be 1000 characters or fewer"),
});

export function getFirstFieldErrors(issues) {
  const fieldErrors = {};
  for (const issue of issues) {
    const field = issue.path[0];
    if (field && !fieldErrors[field]) fieldErrors[field] = issue.message;
  }
  return fieldErrors;
}

export function getApiFieldErrors(response) {
  const errors = response?.data;
  if (!errors || typeof errors !== "object" || Array.isArray(errors)) return {};
  return Object.fromEntries(
    Object.entries(errors).filter(([, message]) => typeof message === "string"),
  );
}
