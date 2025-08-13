import { Router } from 'express';
import authRoutes from './auth.routes';
import userRoutes from './user.routes';
import projectRoutes from './project.routes';
import healthRoutes from './health.routes';
import monitoringRoutes from './monitoring.routes';
// import taskRoutes from './task.routes'; // Will be created later
// import commentRoutes from './comment.routes'; // Will be created later

const router = Router();

// API Version 1 routes
router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/projects', projectRoutes);
router.use('/health', healthRoutes);
// Monitoring routes (metrics, info) are mounted directly
router.use('/', monitoringRoutes);
// router.use('/tasks', taskRoutes); // Will be added later
// router.use('/comments', commentRoutes); // Will be added later

// Note: Health check routes are handled by /health/* routes above

// API info endpoint
router.get('/', (_req, res) => {
  res.json({
    name: 'v3Tasks API',
    version: '1.0.0',
    description: 'Task management system API',
    endpoints: {
      auth: '/api/v1/auth',
      users: '/api/v1/users',
      projects: '/api/v1/projects',
      // tasks: '/api/v1/tasks', // Will be added later
      // comments: '/api/v1/comments', // Will be added later
    },
    monitoring: {
      health: '/api/v1/health',
      metrics: '/api/v1/metrics', 
      info: '/api/v1/info',
    },
    documentation: {
      openapi: '/api/v1/docs',
    },
  });
});

export default router;