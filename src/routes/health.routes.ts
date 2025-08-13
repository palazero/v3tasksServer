import { Router } from 'express';
import { HealthController } from '@/controllers/health.controller';

const router = Router();
const healthController = new HealthController();

/**
 * @route   GET /api/v1/health
 * @desc    Basic health check
 * @access  Public
 */
router.get('/', healthController.basicHealthCheck);

/**
 * @route   GET /api/v1/health/detailed
 * @desc    Detailed health check with database and system checks
 * @access  Public
 */
router.get('/detailed', healthController.detailedHealthCheck);

/**
 * @route   GET /api/v1/health/ready
 * @desc    Readiness probe (for Kubernetes)
 * @access  Public
 */
router.get('/ready', healthController.readinessCheck);

/**
 * @route   GET /api/v1/health/live
 * @desc    Liveness probe (for Kubernetes)
 * @access  Public
 */
router.get('/live', healthController.livenessCheck);

export default router;