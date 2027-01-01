import { z } from 'zod';

const email = z.string().trim().email('Enter a valid email address');
const password = z.string().min(8, 'Password must be at least 8 characters');

export const registerSchema = z.object({
  fullname: z.string().trim().min(2, 'Full name must be at least 2 characters'),
  email,
  username: z
    .string()
    .trim()
    .min(3, 'Username must be at least 3 characters')
    .max(13, 'Username must be at most 13 characters')
    .regex(/^[a-zA-Z0-9_]+$/, 'Only letters, numbers and underscore allowed'),
  password,
});

export const loginSchema = z.object({
  email,
  password,
});

export const resendVerificationSchema = z.object({ email });
export const refreshTokenSchema = z.object({ refreshToken: z.string().optional() });
export const changePasswordSchema = z.object({ password });
