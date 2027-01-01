import multer from 'multer';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { apiError } from '../utils/api-error.js';

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, './public/images');
  },
  filename: function (req, file, cb) {
    cb(null, `${randomUUID()}${path.extname(file.originalname).toLowerCase()}`);
  },
});

const avatarUpload = multer({
  storage,
  limits: {
    fileSize: 1 * 1024 * 1024,
  },
});

const allowedTaskFiles = new Map([
  ['.jpg', ['image/jpeg']],
  ['.jpeg', ['image/jpeg']],
  ['.png', ['image/png']],
  ['.gif', ['image/gif']],
  ['.webp', ['image/webp']],
  ['.pdf', ['application/pdf']],
  ['.doc', ['application/msword']],
  ['.docx', ['application/vnd.openxmlformats-officedocument.wordprocessingml.document']],
  ['.txt', ['text/plain']],
]);

const taskFileUpload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 3,
  },
  fileFilter: (req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    if (!allowedTaskFiles.get(extension)?.includes(file.mimetype)) {
      callback(new apiError(400, 'Unsupported attachment type'));
      return;
    }
    callback(null, true);
  },
});

const uploadTaskFiles = (req, res, next) => {
  taskFileUpload.array('files', 3)(req, res, (error) => {
    if (!error) return next();
    if (error instanceof multer.MulterError) {
      const statusCode = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
      return next(new apiError(statusCode, error.message));
    }
    return next(error);
  });
};

export const upload = {
  single: (...args) => avatarUpload.single(...args),
  none: (...args) => avatarUpload.none(...args),
};
export { uploadTaskFiles };
