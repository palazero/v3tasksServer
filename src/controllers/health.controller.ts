import { Request, Response } from 'express';
import { prisma } from '@/utils/prisma-client';
import { asyncHandler } from '@/middlewares/async-handler';
import { ResponseHelper } from '@/utils/response-helper';
import { logger } from '@/utils/logger';

export class HealthController {
  /**
   * Basic health check
   * GET /health
   */
  basicHealthCheck = asyncHandler(async (_req: Request, res: Response) => {
    const healthcheck = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      environment: process.env.NODE_ENV,
      version: process.env.npm_package_version || '1.0.0',
      service: 'v3Tasks API',
    };

    return ResponseHelper.success(res, healthcheck, 'Service is healthy');
  });

  /**
   * Detailed health check with database connection
   * GET /health/detailed  
   */
  detailedHealthCheck = asyncHandler(async (_req: Request, res: Response) => {
    const startTime = Date.now();
    
    const checks = {
      database: { status: 'unknown', responseTime: 0 },
      memory: { status: 'unknown', usage: {} },
      disk: { status: 'unknown' },
    };

    // Database health check
    try {
      const dbStart = Date.now();
      await prisma.$queryRaw`SELECT 1 as health_check`;
      checks.database = {
        status: 'healthy',
        responseTime: Date.now() - dbStart,
      };
    } catch (error) {
      checks.database = {
        status: 'unhealthy',
        responseTime: Date.now() - startTime,
      };
      logger.error('Database health check failed:', error instanceof Error ? error : { message: String(error) });
    }

    // Memory usage check
    const memUsage = process.memoryUsage();
    const memUsageMB = {
      rss: Math.round(memUsage.rss / 1024 / 1024),
      heapTotal: Math.round(memUsage.heapTotal / 1024 / 1024),
      heapUsed: Math.round(memUsage.heapUsed / 1024 / 1024),
      external: Math.round(memUsage.external / 1024 / 1024),
    };

    // Memory status based on heap usage (consider unhealthy if > 512MB)
    checks.memory = {
      status: memUsageMB.heapUsed > 512 ? 'warning' : 'healthy',
      usage: memUsageMB,
    };

    // Overall status
    const allHealthy = Object.values(checks).every(check => 
      check.status === 'healthy' || check.status === 'warning'
    );

    const healthcheck = {
      status: allHealthy ? 'healthy' : 'unhealthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      environment: process.env.NODE_ENV,
      version: process.env.npm_package_version || '1.0.0',
      service: 'v3Tasks API',
      checks,
      responseTime: Date.now() - startTime,
    };

    if (allHealthy) {
      return ResponseHelper.success(res, healthcheck, 'All systems healthy');
    } else {
      return res.status(503).json({
        success: false,
        data: healthcheck,
        message: 'Some systems are unhealthy',
      });
    }
  });

  /**
   * Readiness probe (for Kubernetes)
   * GET /health/ready
   */
  readinessCheck = asyncHandler(async (_req: Request, res: Response) => {
    const checks = [];

    // Check database connectivity
    try {
      await prisma.$queryRaw`SELECT 1 as ready_check`;
      checks.push({ name: 'database', status: 'ready' });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      checks.push({ name: 'database', status: 'not_ready', error: errorMessage });
      logger.error('Database readiness check failed:', error instanceof Error ? error : { message: String(error) });
    }

    // Check if essential services are initialized
    // Add more checks here as needed

    const allReady = checks.every(check => check.status === 'ready');
    
    const readiness = {
      ready: allReady,
      timestamp: new Date().toISOString(),
      checks,
    };

    if (allReady) {
      return ResponseHelper.success(res, readiness, 'Service is ready');
    } else {
      return res.status(503).json({
        success: false,
        data: readiness,
        message: 'Service is not ready',
      });
    }
  });

  /**
   * Liveness probe (for Kubernetes)
   * GET /health/live
   */
  livenessCheck = asyncHandler(async (_req: Request, res: Response) => {
    // Simple check to see if the process is running
    // In a more complex setup, you might check for deadlocks, etc.
    
    const liveness = {
      alive: true,
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      pid: process.pid,
    };

    return ResponseHelper.success(res, liveness, 'Service is alive');
  });

  /**
   * Get application metrics
   * GET /metrics
   */
  getMetrics = asyncHandler(async (_req: Request, res: Response) => {
    const memUsage = process.memoryUsage();
    const cpuUsage = process.cpuUsage();

    // Get database stats
    let dbStats = {};
    try {
      // Get count of main entities
      const [userCount, projectCount, taskCount] = await Promise.all([
        prisma.user.count({ where: { deletedAt: null } }),
        prisma.project.count({ where: { deletedAt: null } }),
        prisma.task.count({ where: { deletedAt: null } }),
      ]);

      dbStats = {
        users: userCount,
        projects: projectCount,
        tasks: taskCount,
      };
    } catch (error) {
      logger.error('Failed to get database stats:', error instanceof Error ? error : { message: String(error) });
      dbStats = { error: 'Unable to retrieve database statistics' };
    }

    const metrics = {
      timestamp: new Date().toISOString(),
      service: {
        name: 'v3Tasks API',
        version: process.env.npm_package_version || '1.0.0',
        environment: process.env.NODE_ENV,
        uptime: process.uptime(),
        pid: process.pid,
      },
      system: {
        memory: {
          rss: memUsage.rss,
          heapTotal: memUsage.heapTotal,
          heapUsed: memUsage.heapUsed,
          external: memUsage.external,
          arrayBuffers: memUsage.arrayBuffers,
        },
        cpu: {
          user: cpuUsage.user,
          system: cpuUsage.system,
        },
        platform: process.platform,
        arch: process.arch,
        nodeVersion: process.version,
      },
      database: dbStats,
    };

    return ResponseHelper.success(res, metrics, 'Metrics retrieved successfully');
  });

  /**
   * Get system information
   * GET /info
   */
  getSystemInfo = asyncHandler(async (_req: Request, res: Response) => {
    const info = {
      name: 'v3Tasks API',
      version: process.env.npm_package_version || '1.0.0',
      description: 'Task management system API',
      environment: process.env.NODE_ENV,
      nodeVersion: process.version,
      platform: process.platform,
      architecture: process.arch,
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
      endpoints: {
        auth: '/api/v1/auth',
        users: '/api/v1/users',
        projects: '/api/v1/projects',
        health: '/api/v1/health',
        metrics: '/api/v1/metrics',
        info: '/api/v1/info',
      },
      features: [
        'User Authentication (JWT)',
        'User Management',
        'Project Management',
        'Role-based Access Control',
        'Soft Delete',
        'Health Monitoring',
        'TypeScript Support',
        'Prisma ORM',
        'API Documentation',
      ],
    };

    return ResponseHelper.success(res, info, 'System information retrieved successfully');
  });
}