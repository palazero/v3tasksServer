import { Router } from 'express';
import { HealthController } from '@/controllers/health.controller';
import { authMiddleware, requireAdmin } from '@/middlewares/auth.middleware';

const router = Router();
const healthController = new HealthController();

/**
 * @route   GET /api/v1/metrics
 * @desc    Get application metrics
 * @access  Private (Admin only)
 */
router.get('/metrics', authMiddleware, requireAdmin, healthController.getMetrics);

/**
 * @route   GET /api/v1/info
 * @desc    Get system information
 * @access  Public
 */
router.get('/info', healthController.getSystemInfo);

export default router;