import express, { json, urlencoded } from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { apiRateLimiter } from './middlewares/rate-limit.middleware.js';
const app = express();

if (process.env.TRUST_PROXY_HOPS !== undefined) {
  const trustProxyHops = Number(process.env.TRUST_PROXY_HOPS);
  if (!Number.isSafeInteger(trustProxyHops) || trustProxyHops < 0) {
    throw new Error('TRUST_PROXY_HOPS must be a non-negative integer');
  }
  app.set('trust proxy', trustProxyHops);
}

// router imports
import healthcheckRouter from './routes/healthcheck.routes.js';
import userRouter from './routes/auth.routes.js';
import { apiResponse } from './utils/api-response.js';
import projectRouter from './routes/project.routes.js';
import noteRouter from './routes/note.routes.js';
import taskRouter from './routes/task.routes.js';
import commentRouter from './routes/comment.routes.js';
import activityRouter from './routes/activity.routes.js';
import notificationRouter from './routes/notification.routes.js';
import dashboardRouter from './routes/dashboard.routes.js';
import projectEventsRouter from './routes/project-events.routes.js';
import searchRouter from './routes/search.routes.js';

// express configuration

app.use(express.urlencoded({ extended: true }));
app.use(express.json({ limit: '16kb' }));
app.use(express.static('public'));
app.use(cookieParser());

// cors configurataion
app.use(
  cors({
    origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
    // origin: 'http://localhost:5173',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// import the routes

app.use('/api/v1', apiRateLimiter);
app.use('/api/v1/healthcheck', healthcheckRouter);
app.use('/api/v1/userAuth', userRouter);
app.use('/api/v1/project', projectRouter);
app.use('/api/v1/note', noteRouter);
app.use('/api/v1/task', taskRouter);
app.use('/api/v1/comment', commentRouter);
app.use('/api/v1/activity', activityRouter);
app.use('/api/v1/notification', notificationRouter);
app.use('/api/v1/notifications', notificationRouter);
app.use('/api/v1/dashboard', dashboardRouter);
app.use('/api/v1/events', projectEventsRouter);
app.use('/api/v1/search', searchRouter);

app.use((err, req, res, next) => {
  const statusCode = err.statusCode || 500;
  const response = new apiResponse(
    statusCode,
    err.errors || [],
    err.message || 'Internal Server Error'
  );

  res.status(statusCode).json(response);
});

export default app;
