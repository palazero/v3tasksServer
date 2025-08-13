import { Router } from 'express';
import { ProjectController } from '@/controllers/project.controller';
import { validate } from '@/middlewares/validation.middleware';
import { 
  authMiddleware, 
  authorize
} from '@/middlewares/auth.middleware';
import { UserRole } from '@prisma/client';
import {
  createProjectSchema,
  updateProjectSchema,
  getProjectsSchema,
  projectParamsSchema,
  addMemberSchema,
  updateMemberSchema,
  memberParamsSchema
} from '@/validators/project.validator';

const router = Router();
const projectController = new ProjectController();

/**
 * @route   GET /api/v1/projects
 * @desc    Get all projects with filtering and pagination
 * @access  Private (All authenticated users, filtered by access)
 */
router.get(
  '/',
  authMiddleware,
  validate(getProjectsSchema),
  projectController.getProjects
);

/**
 * @route   POST /api/v1/projects
 * @desc    Create a new project
 * @access  Private (Member+)
 */
router.post(
  '/',
  authMiddleware,
  authorize(UserRole.ADMIN, UserRole.MANAGER, UserRole.MEMBER),
  validate(createProjectSchema),
  projectController.createProject
);

/**
 * @route   GET /api/v1/projects/:id
 * @desc    Get project by ID
 * @access  Private (Project members or Admin)
 */
router.get(
  '/:id',
  authMiddleware,
  validate(projectParamsSchema),
  projectController.getProjectById
);

/**
 * @route   PUT /api/v1/projects/:id
 * @desc    Update project
 * @access  Private (Project owner, Manager in project, or Admin)
 */
router.put(
  '/:id',
  authMiddleware,
  validate(projectParamsSchema),
  validate(updateProjectSchema),
  projectController.updateProject
);

/**
 * @route   DELETE /api/v1/projects/:id
 * @desc    Delete project (soft delete)
 * @access  Private (Project owner or Admin)
 */
router.delete(
  '/:id',
  authMiddleware,
  validate(projectParamsSchema),
  projectController.deleteProject
);

/**
 * @route   GET /api/v1/projects/:id/stats
 * @desc    Get project statistics
 * @access  Private (Project members or Admin)
 */
router.get(
  '/:id/stats',
  authMiddleware,
  validate(projectParamsSchema),
  projectController.getProjectStats
);

// Project Members Management Routes

/**
 * @route   GET /api/v1/projects/:id/members
 * @desc    Get project members
 * @access  Private (Project members or Admin)
 */
router.get(
  '/:id/members',
  authMiddleware,
  validate(projectParamsSchema),
  projectController.getProjectMembers
);

/**
 * @route   POST /api/v1/projects/:id/members
 * @desc    Add member to project
 * @access  Private (Project owner, Manager in project, or Admin)
 */
router.post(
  '/:id/members',
  authMiddleware,
  validate(projectParamsSchema),
  validate(addMemberSchema),
  projectController.addProjectMember
);

/**
 * @route   PATCH /api/v1/projects/:id/members/:userId
 * @desc    Update project member role
 * @access  Private (Project owner, Manager in project, or Admin)
 */
router.patch(
  '/:id/members/:userId',
  authMiddleware,
  validate(memberParamsSchema),
  validate(updateMemberSchema),
  projectController.updateProjectMember
);

/**
 * @route   DELETE /api/v1/projects/:id/members/:userId
 * @desc    Remove member from project
 * @access  Private (Project owner, Manager in project, Admin, or self)
 */
router.delete(
  '/:id/members/:userId',
  authMiddleware,
  validate(memberParamsSchema),
  projectController.removeProjectMember
);

export default router;