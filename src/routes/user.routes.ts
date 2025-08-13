import { Router } from 'express';
import { UserController } from '@/controllers/user.controller';
import { validate } from '@/middlewares/validation.middleware';
import { 
  authMiddleware, 
  requireAdmin, 
  requireManagerOrAdmin,
  authorizeOwnerOrRole 
} from '@/middlewares/auth.middleware';
import { UserRole } from '@prisma/client';
import {
  createUserSchema,
  updateUserSchema,
  updateProfileSchema,
  getUsersSchema,
  userParamsSchema,
  searchUsersSchema
} from '@/validators/user.validator';

const router = Router();
const userController = new UserController();

/**
 * @route   GET /api/v1/users/stats
 * @desc    Get user statistics
 * @access  Private (Admin only)
 */
router.get(
  '/stats',
  authMiddleware,
  requireAdmin,
  userController.getUserStats
);

/**
 * @route   GET /api/v1/users
 * @desc    Get all users with filtering and pagination
 * @access  Private (Manager+ or Admin)
 */
router.get(
  '/',
  authMiddleware,
  requireManagerOrAdmin,
  validate(getUsersSchema),
  userController.getUsers
);

/**
 * @route   POST /api/v1/users
 * @desc    Create a new user
 * @access  Private (Admin only)
 */
router.post(
  '/',
  authMiddleware,
  requireAdmin,
  validate(createUserSchema),
  userController.createUser
);

/**
 * @route   GET /api/v1/users/search
 * @desc    Search users
 * @access  Private (Manager+ or Admin)
 */
router.get(
  '/search',
  authMiddleware,
  requireManagerOrAdmin,
  validate(searchUsersSchema),
  userController.getUsers // Reuse getUsers with search functionality
);

/**
 * @route   GET /api/v1/users/:id
 * @desc    Get user by ID
 * @access  Private (Owner, Manager+, or Admin)
 */
router.get(
  '/:id',
  authMiddleware,
  validate(userParamsSchema),
  authorizeOwnerOrRole(UserRole.MANAGER, UserRole.ADMIN)((req) => req.params.id),
  userController.getUserById
);

/**
 * @route   PUT /api/v1/users/:id
 * @desc    Update user
 * @access  Private (Owner for limited fields, Admin for all fields)
 */
router.put(
  '/:id',
  authMiddleware,
  validate(userParamsSchema),
  validate(updateUserSchema),
  authorizeOwnerOrRole(UserRole.ADMIN)((req) => req.params.id),
  userController.updateUser
);

/**
 * @route   PATCH /api/v1/users/:id/profile
 * @desc    Update user profile (limited fields for self-update)
 * @access  Private (Owner or Admin)
 */
router.patch(
  '/:id/profile',
  authMiddleware,
  validate(userParamsSchema),
  validate(updateProfileSchema),
  authorizeOwnerOrRole(UserRole.ADMIN)((req) => req.params.id),
  userController.updateUser
);

/**
 * @route   PATCH /api/v1/users/:id/status
 * @desc    Activate/Deactivate user
 * @access  Private (Admin only)
 */
router.patch(
  '/:id/status',
  authMiddleware,
  requireAdmin,
  validate(userParamsSchema),
  userController.updateUserStatus
);

/**
 * @route   PATCH /api/v1/users/:id/role
 * @desc    Update user role
 * @access  Private (Admin only)
 */
router.patch(
  '/:id/role',
  authMiddleware,
  requireAdmin,
  validate(userParamsSchema),
  userController.updateUserRole
);

/**
 * @route   DELETE /api/v1/users/:id
 * @desc    Delete user (soft delete)
 * @access  Private (Admin only)
 */
router.delete(
  '/:id',
  authMiddleware,
  requireAdmin,
  validate(userParamsSchema),
  userController.deleteUser
);

export default router;