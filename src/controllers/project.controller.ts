import { Request, Response } from 'express';
import { ProjectRepository } from '@/repositories/project.repository';
import { UserRepository } from '@/repositories/user.repository';
import { asyncHandler } from '@/middlewares/async-handler';
import { ResponseHelper } from '@/utils/response-helper';
import { NotFoundError, BadRequestError, ConflictError, ForbiddenError } from '@/utils/app-error';
import { logger } from '@/utils/logger';
import { UserRole } from '@prisma/client';
// Import types are only used for JSDoc and compile-time checking

export class ProjectController {
  private projectRepository: ProjectRepository;
  private userRepository: UserRepository;

  constructor() {
    this.projectRepository = new ProjectRepository();
    this.userRepository = new UserRepository();
  }

  /**
   * Get all projects with optional filtering and pagination
   * GET /api/v1/projects
   */
  getProjects = asyncHandler(async (req: Request, res: Response) => {
    const {
      page: pageParam = '1',
      limit: limitParam = '20',
      search,
      status,
      ownerId,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    const page = parseInt(pageParam as string, 10);
    const limit = parseInt(limitParam as string, 10);

    const currentUserId = req.user?.id;
    const userRole = req.user?.role as UserRole;

    // Build filter conditions based on user role
    let where: Record<string, unknown> = {};

    // If not admin, only show projects user is involved in
    if (userRole !== UserRole.ADMIN) {
      where.OR = [
        { ownerId: currentUserId },
        { members: { some: { userId: currentUserId } } }
      ];
    }

    // Add additional filters
    if (search) {
      where.AND = [
        ...(where.AND as Record<string, unknown>[] || []),
        {
          OR: [
            { name: { contains: search as string, mode: 'insensitive' as const } },
            { description: { contains: search as string, mode: 'insensitive' as const } },
            { code: { contains: search as string, mode: 'insensitive' as const } }
          ]
        }
      ];
    }

    if (status) {
      where.status = status;
    }

    if (ownerId) {
      where.ownerId = ownerId;
    }

    // Get projects with pagination
    const skip = (page - 1) * limit;
    const [projects, total] = await Promise.all([
      this.projectRepository.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy as string]: sortOrder },
        include: {
          owner: {
            select: { id: true, name: true, email: true, avatar: true }
          },
          members: {
            include: {
              user: {
                select: { id: true, name: true, email: true, avatar: true }
              }
            }
          },
          _count: {
            select: { tasks: true, members: true }
          }
        }
      }),
      this.projectRepository.count({ where })
    ]);

    const totalPages = Math.ceil(total / limit);

    const result = {
      projects,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1
      }
    };

    return ResponseHelper.success(res, result, 'Projects retrieved successfully');
  });

  /**
   * Get project by ID
   * GET /api/v1/projects/:id
   */
  getProjectById = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const currentUserId = req.user?.id;
    const userRole = req.user?.role as UserRole;

    const project = await this.projectRepository.findById(id, {
      include: {
        owner: {
          select: { id: true, name: true, email: true, avatar: true }
        },
        members: {
          include: {
            user: {
              select: { id: true, name: true, email: true, avatar: true }
            }
          }
        },
        customFields: true,
        views: {
          where: {
            OR: [
              { isPublic: true },
              { creatorId: currentUserId }
            ]
          }
        },
        _count: {
          select: { tasks: true, members: true }
        }
      }
    });

    if (!project) {
      throw new NotFoundError('Project not found');
    }

    // Check if user has access to this project
    if (userRole !== UserRole.ADMIN) {
      const hasAccess = project.ownerId === currentUserId || 
        await this.projectRepository.isMember(id, currentUserId!);
      
      if (!hasAccess) {
        throw new ForbiddenError('You do not have access to this project');
      }
    }

    return ResponseHelper.success(res, project, 'Project retrieved successfully');
  });

  /**
   * Create new project
   * POST /api/v1/projects
   */
  createProject = asyncHandler(async (req: Request, res: Response) => {
    const projectData = req.body;
    const ownerId = req.user?.id;

    if (!ownerId) {
      throw new BadRequestError('User ID is required');
    }

    // Check if project code already exists
    if (projectData.code) {
      const existingProject = await this.projectRepository.findByCode(projectData.code);
      if (existingProject) {
        throw new ConflictError('Project with this code already exists');
      }
    }

    // Create project
    const project = await this.projectRepository.create({
      ...projectData,
      ownerId
    });

    // Add owner as a member with ADMIN role
    await this.projectRepository.addMember({
      projectId: project.id,
      userId: ownerId,
      role: UserRole.ADMIN
    });

    const projectWithDetails = await this.projectRepository.findById(project.id, {
      include: {
        owner: {
          select: { id: true, name: true, email: true, avatar: true }
        },
        members: {
          include: {
            user: {
              select: { id: true, name: true, email: true, avatar: true }
            }
          }
        }
      }
    });

    logger.info(`New project created: ${project.name}`, {
      projectId: project.id,
      projectCode: project.code,
      ownerId,
      createdBy: req.user?.id
    });

    return ResponseHelper.success(res, projectWithDetails, 'Project created successfully', 201);
  });

  /**
   * Update project
   * PUT /api/v1/projects/:id
   */
  updateProject = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const updateData = req.body;
    const currentUserId = req.user?.id;
    const userRole = req.user?.role as UserRole;

    // Check if project exists
    const existingProject = await this.projectRepository.findById(id);
    if (!existingProject) {
      throw new NotFoundError('Project not found');
    }

    // Check permissions
    if (userRole !== UserRole.ADMIN && existingProject.ownerId !== currentUserId) {
      // Check if user is a manager in this project
      const membership = await this.projectRepository.getMemberRole(id, currentUserId!);
      if (!membership || membership.role !== UserRole.MANAGER) {
        throw new ForbiddenError('You do not have permission to update this project');
      }
    }

    // If code is being updated, check for conflicts
    if (updateData.code && updateData.code !== existingProject.code) {
      const codeExists = await this.projectRepository.findByCode(updateData.code);
      if (codeExists) {
        throw new ConflictError('Project code is already in use');
      }
    }

    // Update project
    const project = await this.projectRepository.update(id, updateData);

    const projectWithDetails = await this.projectRepository.findById(project.id, {
      include: {
        owner: {
          select: { id: true, name: true, email: true, avatar: true }
        },
        members: {
          include: {
            user: {
              select: { id: true, name: true, email: true, avatar: true }
            }
          }
        }
      }
    });

    logger.info(`Project updated: ${project.name}`, {
      projectId: project.id,
      updatedBy: req.user?.id,
      updatedFields: Object.keys(updateData)
    });

    return ResponseHelper.success(res, projectWithDetails, 'Project updated successfully');
  });

  /**
   * Delete project (soft delete)
   * DELETE /api/v1/projects/:id
   */
  deleteProject = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const currentUserId = req.user?.id;
    const userRole = req.user?.role as UserRole;

    // Check if project exists
    const existingProject = await this.projectRepository.findById(id);
    if (!existingProject) {
      throw new NotFoundError('Project not found');
    }

    // Only admin or project owner can delete
    if (userRole !== UserRole.ADMIN && existingProject.ownerId !== currentUserId) {
      throw new ForbiddenError('Only project owner or admin can delete this project');
    }

    // Soft delete project
    await this.projectRepository.delete(id);

    logger.info(`Project deleted: ${existingProject.name}`, {
      projectId: id,
      deletedBy: req.user?.id
    });

    return ResponseHelper.success(res, null, 'Project deleted successfully');
  });

  /**
   * Get project members
   * GET /api/v1/projects/:id/members
   */
  getProjectMembers = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const currentUserId = req.user?.id;
    const userRole = req.user?.role as UserRole;

    // Check if project exists and user has access
    const project = await this.projectRepository.findById(id);
    if (!project) {
      throw new NotFoundError('Project not found');
    }

    if (userRole !== UserRole.ADMIN) {
      const hasAccess = project.ownerId === currentUserId || 
        await this.projectRepository.isMember(id, currentUserId!);
      
      if (!hasAccess) {
        throw new ForbiddenError('You do not have access to this project');
      }
    }

    const members = await this.projectRepository.getMembers(id);

    return ResponseHelper.success(res, members, 'Project members retrieved successfully');
  });

  /**
   * Add member to project
   * POST /api/v1/projects/:id/members
   */
  addProjectMember = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const { userId, role = UserRole.MEMBER } = req.body;
    const currentUserId = req.user?.id;
    const currentUserRole = req.user?.role as UserRole;

    // Check if project exists
    const project = await this.projectRepository.findById(id);
    if (!project) {
      throw new NotFoundError('Project not found');
    }

    // Check permissions
    if (currentUserRole !== UserRole.ADMIN && project.ownerId !== currentUserId) {
      const membership = await this.projectRepository.getMemberRole(id, currentUserId!);
      if (!membership || membership.role !== UserRole.MANAGER) {
        throw new ForbiddenError('You do not have permission to add members to this project');
      }
    }

    // Check if user exists
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new NotFoundError('User not found');
    }

    // Check if user is already a member
    const existingMember = await this.projectRepository.isMember(id, userId);
    if (existingMember) {
      throw new ConflictError('User is already a member of this project');
    }

    // Add member
    await this.projectRepository.addMember({
      projectId: id,
      userId,
      role
    });

    const members = await this.projectRepository.getMembers(id);

    logger.info(`Member added to project: ${project.name}`, {
      projectId: id,
      addedUserId: userId,
      addedUserRole: role,
      addedBy: currentUserId
    });

    return ResponseHelper.success(res, members, 'Member added to project successfully');
  });

  /**
   * Update project member role
   * PATCH /api/v1/projects/:id/members/:userId
   */
  updateProjectMember = asyncHandler(async (req: Request, res: Response) => {
    const { id, userId } = req.params;
    const { role } = req.body;
    const currentUserId = req.user?.id;
    const currentUserRole = req.user?.role as UserRole;

    // Check if project exists
    const project = await this.projectRepository.findById(id);
    if (!project) {
      throw new NotFoundError('Project not found');
    }

    // Check permissions
    if (currentUserRole !== UserRole.ADMIN && project.ownerId !== currentUserId) {
      const membership = await this.projectRepository.getMemberRole(id, currentUserId!);
      if (!membership || membership.role !== UserRole.MANAGER) {
        throw new ForbiddenError('You do not have permission to update member roles in this project');
      }
    }

    // Check if user is a member
    const existingMember = await this.projectRepository.getMemberRole(id, userId);
    if (!existingMember) {
      throw new NotFoundError('User is not a member of this project');
    }

    // Update member role
    await this.projectRepository.updateMemberRole(id, userId, role);

    const members = await this.projectRepository.getMembers(id);

    logger.info(`Member role updated in project: ${project.name}`, {
      projectId: id,
      updatedUserId: userId,
      oldRole: existingMember.role,
      newRole: role,
      updatedBy: currentUserId
    });

    return ResponseHelper.success(res, members, 'Member role updated successfully');
  });

  /**
   * Remove member from project
   * DELETE /api/v1/projects/:id/members/:userId
   */
  removeProjectMember = asyncHandler(async (req: Request, res: Response) => {
    const { id, userId } = req.params;
    const currentUserId = req.user?.id;
    const currentUserRole = req.user?.role as UserRole;

    // Check if project exists
    const project = await this.projectRepository.findById(id);
    if (!project) {
      throw new NotFoundError('Project not found');
    }

    // Prevent owner removal
    if (project.ownerId === userId) {
      throw new BadRequestError('Cannot remove project owner from the project');
    }

    // Check permissions
    if (currentUserRole !== UserRole.ADMIN && project.ownerId !== currentUserId && currentUserId !== userId) {
      const membership = await this.projectRepository.getMemberRole(id, currentUserId!);
      if (!membership || membership.role !== UserRole.MANAGER) {
        throw new ForbiddenError('You do not have permission to remove members from this project');
      }
    }

    // Check if user is a member
    const existingMember = await this.projectRepository.isMember(id, userId);
    if (!existingMember) {
      throw new NotFoundError('User is not a member of this project');
    }

    // Remove member
    await this.projectRepository.removeMember(id, userId);

    logger.info(`Member removed from project: ${project.name}`, {
      projectId: id,
      removedUserId: userId,
      removedBy: currentUserId
    });

    return ResponseHelper.success(res, null, 'Member removed from project successfully');
  });

  /**
   * Get project statistics
   * GET /api/v1/projects/:id/stats
   */
  getProjectStats = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const currentUserId = req.user?.id;
    const userRole = req.user?.role as UserRole;

    // Check if project exists and user has access
    const project = await this.projectRepository.findById(id);
    if (!project) {
      throw new NotFoundError('Project not found');
    }

    if (userRole !== UserRole.ADMIN) {
      const hasAccess = project.ownerId === currentUserId || 
        await this.projectRepository.isMember(id, currentUserId!);
      
      if (!hasAccess) {
        throw new ForbiddenError('You do not have access to this project');
      }
    }

    // Get project statistics
    const stats = await this.projectRepository.getProjectStats(id);

    return ResponseHelper.success(res, stats, 'Project statistics retrieved successfully');
  });
}