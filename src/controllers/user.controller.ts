import { Request, Response } from 'express';
import { UserRepository } from '@/repositories/user.repository';
import { asyncHandler } from '@/middlewares/async-handler';
import { ResponseHelper } from '@/utils/response-helper';
import { NotFoundError, BadRequestError, ConflictError } from '@/utils/app-error';
import { logger } from '@/utils/logger';
import bcrypt from 'bcryptjs';
import { authConfig } from '@/config/auth.config';
// Import types are only used for JSDoc and compile-time checking

export class UserController {
  private userRepository: UserRepository;

  constructor() {
    this.userRepository = new UserRepository();
  }

  /**
   * Get all users with optional filtering and pagination
   * GET /api/v1/users
   */
  getUsers = asyncHandler(async (req: Request, res: Response) => {
    const {
      page: pageParam = '1',
      limit: limitParam = '20',
      search,
      role,
      isActive: isActiveParam,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    const page = parseInt(pageParam as string, 10);
    const limit = parseInt(limitParam as string, 10);
    const isActive = isActiveParam === 'true' ? true : isActiveParam === 'false' ? false : undefined;

    // Build filter conditions
    const where = {
      ...(search && {
        OR: [
          { name: { contains: search as string, mode: 'insensitive' as const } },
          { email: { contains: search as string, mode: 'insensitive' as const } }
        ]
      }),
      ...(role && { role }),
      ...(isActive !== undefined && { isActive })
    };

    // Get users with pagination
    const skip = (page - 1) * limit;
    const [users, total] = await Promise.all([
      this.userRepository.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy as string]: sortOrder },
        select: {
          id: true,
          email: true,
          name: true,
          avatar: true,
          role: true,
          isActive: true,
          createdAt: true,
          updatedAt: true
        }
      }),
      this.userRepository.count({ where })
    ]);

    const totalPages = Math.ceil(total / limit);

    const result = {
      users,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1
      }
    };

    return ResponseHelper.success(res, result, 'Users retrieved successfully');
  });

  /**
   * Get user by ID
   * GET /api/v1/users/:id
   */
  getUserById = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;

    const user = await this.userRepository.findById(id);
    if (!user) {
      throw new NotFoundError('User not found');
    }

    // Remove password from response
    const { password: _, ...userWithoutPassword } = user;

    return ResponseHelper.success(res, userWithoutPassword, 'User retrieved successfully');
  });

  /**
   * Create new user
   * POST /api/v1/users
   */
  createUser = asyncHandler(async (req: Request, res: Response) => {
    const userData = req.body;

    // Check if user already exists
    const existingUser = await this.userRepository.findByEmail(userData.email);
    if (existingUser) {
      throw new ConflictError('User with this email already exists');
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(userData.password, authConfig.bcrypt.rounds);

    // Create user
    const user = await this.userRepository.create({
      ...userData,
      password: hashedPassword
    });

    // Remove password from response
    const { password: _, ...userWithoutPassword } = user;

    logger.info(`New user created: ${user.email}`, {
      userId: user.id,
      createdBy: req.user?.id,
      userRole: user.role
    });

    return ResponseHelper.success(res, userWithoutPassword, 'User created successfully', 201);
  });

  /**
   * Update user
   * PUT /api/v1/users/:id
   */
  updateUser = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const updateData = req.body;

    // Check if user exists
    const existingUser = await this.userRepository.findById(id);
    if (!existingUser) {
      throw new NotFoundError('User not found');
    }

    // Note: UpdateUserDto doesn't include email or password
    // Email and password changes are handled through separate endpoints

    // Update user
    const user = await this.userRepository.update(id, updateData);

    // Remove password from response
    const { password: _, ...userWithoutPassword } = user;

    logger.info(`User updated: ${user.email}`, {
      userId: user.id,
      updatedBy: req.user?.id,
      updatedFields: Object.keys(updateData)
    });

    return ResponseHelper.success(res, userWithoutPassword, 'User updated successfully');
  });

  /**
   * Delete user (soft delete)
   * DELETE /api/v1/users/:id
   */
  deleteUser = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;

    // Check if user exists
    const existingUser = await this.userRepository.findById(id);
    if (!existingUser) {
      throw new NotFoundError('User not found');
    }

    // Prevent self-deletion
    if (req.user?.id === id) {
      throw new BadRequestError('You cannot delete your own account');
    }

    // Soft delete user
    await this.userRepository.delete(id);

    logger.info(`User deleted: ${existingUser.email}`, {
      userId: id,
      deletedBy: req.user?.id
    });

    return ResponseHelper.success(res, null, 'User deleted successfully');
  });

  /**
   * Activate/Deactivate user
   * PATCH /api/v1/users/:id/status
   */
  updateUserStatus = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const { isActive } = req.body;

    if (typeof isActive !== 'boolean') {
      throw new BadRequestError('isActive field is required and must be boolean');
    }

    // Check if user exists
    const existingUser = await this.userRepository.findById(id);
    if (!existingUser) {
      throw new NotFoundError('User not found');
    }

    // Prevent self-deactivation
    if (req.user?.id === id && !isActive) {
      throw new BadRequestError('You cannot deactivate your own account');
    }

    // Update user status
    const user = await this.userRepository.update(id, { isActive });

    // Remove password from response
    const { password: _, ...userWithoutPassword } = user;

    logger.info(`User status updated: ${user.email}`, {
      userId: id,
      newStatus: isActive ? 'activated' : 'deactivated',
      updatedBy: req.user?.id
    });

    return ResponseHelper.success(
      res,
      userWithoutPassword,
      `User ${isActive ? 'activated' : 'deactivated'} successfully`
    );
  });

  /**
   * Update user role
   * PATCH /api/v1/users/:id/role
   */
  updateUserRole = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const { role } = req.body;

    if (!role) {
      throw new BadRequestError('Role is required');
    }

    // Validate role value
    const validRoles = ['ADMIN', 'MANAGER', 'MEMBER', 'VIEWER'];
    if (!validRoles.includes(role)) {
      throw new BadRequestError(`Invalid role. Must be one of: ${validRoles.join(', ')}`);
    }

    // Check if user exists
    const existingUser = await this.userRepository.findById(id);
    if (!existingUser) {
      throw new NotFoundError('User not found');
    }

    // Update user role  
    const user = await this.userRepository.update(id, { role });

    // Remove password from response
    const { password: _, ...userWithoutPassword } = user;

    logger.info(`User role updated: ${user.email}`, {
      userId: id,
      oldRole: existingUser.role,
      newRole: role,
      updatedBy: req.user?.id
    });

    return ResponseHelper.success(res, userWithoutPassword, 'User role updated successfully');
  });

  /**
   * Get user statistics
   * GET /api/v1/users/stats
   */
  getUserStats = asyncHandler(async (_req: Request, res: Response) => {
    const [
      totalUsers,
      activeUsers,
      inactiveUsers,
      adminCount,
      managerCount,
      memberCount,
      viewerCount
    ] = await Promise.all([
      this.userRepository.count(),
      this.userRepository.count({ where: { isActive: true } }),
      this.userRepository.count({ where: { isActive: false } }),
      this.userRepository.count({ where: { role: 'ADMIN' } }),
      this.userRepository.count({ where: { role: 'MANAGER' } }),
      this.userRepository.count({ where: { role: 'MEMBER' } }),
      this.userRepository.count({ where: { role: 'VIEWER' } })
    ]);

    const stats = {
      total: totalUsers,
      active: activeUsers,
      inactive: inactiveUsers,
      byRole: {
        admin: adminCount,
        manager: managerCount,
        member: memberCount,
        viewer: viewerCount
      }
    };

    return ResponseHelper.success(res, stats, 'User statistics retrieved successfully');
  });
}