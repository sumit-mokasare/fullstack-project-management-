import { z } from 'zod';
import { AvailableUserRoles } from '../utils/constants.js';

const projectFields = {
  name: z.string().trim().min(3, 'Project name must be at least 3 characters'),
  description: z.string().trim().min(5, 'Description must be at least 5 characters'),
};

const email = z.string().trim().email('Enter a valid email address');
const role = z.enum(AvailableUserRoles, { message: 'Select a valid role' });

export const createProjectSchema = z.object(projectFields);
export const updateProjectSchema = z.object(projectFields);
export const archiveProjectSchema = z.object({ archived: z.boolean() });
export const addProjectMemberSchema = z.object({ email, role });
export const projectInvitationSchema = z.object({ email, role });
export const acceptProjectInvitationSchema = z.object({
  token: z.string().regex(/^[a-f0-9]{64}$/i, 'Invitation token is invalid'),
});
export const replaceProjectMemberSchema = z.object({ email });
export const updateMemberRoleSchema = z.object({ role });
