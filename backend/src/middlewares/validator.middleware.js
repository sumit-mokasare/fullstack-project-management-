import { apiError } from '../utils/api-error.js';

export const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body ?? {});

  if (!result.success) {
    const fieldErrors = {};
    for (const issue of result.error.issues) {
      const field = issue.path.join('.') || '_';
      if (!fieldErrors[field]) fieldErrors[field] = issue.message;
    }
    return next(new apiError(400, 'Request validation failed', fieldErrors));
  }

  req.body = result.data;
  return next();
};

export default validate;
