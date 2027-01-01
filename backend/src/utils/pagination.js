import mongoose from 'mongoose';
import { apiError } from './api-error.js';

export const getPageCursor = (value) => {
  if (value === undefined) return null;
  if (typeof value !== 'string' || value.length > 512) {
    throw new apiError(400, 'cursor is invalid');
  }

  try {
    const parsed = JSON.parse(Buffer.from(value, 'base64url').toString('utf8'));
    const createdAt = new Date(parsed.createdAt);
    if (
      !mongoose.Types.ObjectId.isValid(parsed.id) ||
      Number.isNaN(createdAt.getTime())
    ) {
      throw new Error('Invalid cursor payload');
    }
    return { createdAt, id: new mongoose.Types.ObjectId(parsed.id) };
  } catch {
    throw new apiError(400, 'cursor is invalid');
  }
};

export const encodePageCursor = (item) =>
  Buffer.from(
    JSON.stringify({ createdAt: item.createdAt.toISOString(), id: item._id.toString() })
  ).toString('base64url');

export const getCursorFilter = ({ createdAt, id }) => ({
  $or: [{ createdAt: { $lt: createdAt } }, { createdAt, _id: { $lt: id } }],
});
