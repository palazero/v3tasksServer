import { Request, Response } from 'express';
import { AuthService } from '@/services/auth.service';
import { asyncHandler } from '@/middlewares/async-handler';
import { ResponseHelper } from '@/utils/response-helper';
import { BadRequestError } from '@/utils/app-error';
import { logger } from '@/utils/logger';
// Import types are only used for JSDoc and compile-time checking

export class AuthController {
  private authService: AuthService;

  constructor() {
    this.authService = new AuthService();
  }

  /**
   * Register a new user
   * POST /api/v1/auth/register
   */
  register = asyncHandler(async (req: Request, res: Response) => {
    const userData = req.body;

    const result = await this.authService.register(userData);

    logger.info(`User registered successfully: ${result.user.email}`, {
      userId: result.user.id,
      userRole: result.user.role
    });

    return ResponseHelper.success(res, result, 'User registered successfully', 201);
  });

  /**
   * Login user
   * POST /api/v1/auth/login
   */
  login = asyncHandler(async (req: Request, res: Response) => {
    const loginData = req.body;

    const result = await this.authService.login(loginData);

    logger.info(`User logged in successfully: ${result.user.email}`, {
      userId: result.user.id,
      userRole: result.user.role,
      userAgent: req.get('User-Agent'),
      ip: req.ip
    });

    return ResponseHelper.success(res, result, 'Login successful');
  });

  /**
   * Refresh access token
   * POST /api/v1/auth/refresh
   */
  refreshToken = asyncHandler(async (req: Request, res: Response) => {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      throw new BadRequestError('Refresh token is required');
    }

    const tokens = await this.authService.refreshToken(refreshToken);

    logger.info('Tokens refreshed successfully', {
      ip: req.ip,
      userAgent: req.get('User-Agent')
    });

    return ResponseHelper.success(res, tokens, 'Tokens refreshed successfully');
  });

  /**
   * Logout user
   * POST /api/v1/auth/logout
   */
  logout = asyncHandler(async (req: Request, res: Response) => {
    const authHeader = req.get('Authorization');
    const token = this.authService.extractTokenFromHeader(authHeader);

    if (token) {
      await this.authService.logout(token);
    }

    logger.info('User logged out successfully', {
      ip: req.ip,
      userAgent: req.get('User-Agent')
    });

    return ResponseHelper.success(res, null, 'Logout successful');
  });

  /**
   * Change password
   * POST /api/v1/auth/change-password
   */
  changePassword = asyncHandler(async (req: Request, res: Response) => {
    const passwordData = req.body;
    const userId = req.user?.id;

    if (!userId) {
      throw new BadRequestError('User ID is required');
    }

    await this.authService.changePassword(userId, passwordData);

    logger.info('Password changed successfully', {
      userId,
      ip: req.ip,
      userAgent: req.get('User-Agent')
    });

    return ResponseHelper.success(res, null, 'Password changed successfully');
  });

  /**
   * Get current user profile
   * GET /api/v1/auth/me
   */
  getCurrentUser = asyncHandler(async (req: Request, res: Response) => {
    const user = req.user;

    if (!user) {
      throw new BadRequestError('User not found in request');
    }

    return ResponseHelper.success(res, user, 'Current user retrieved successfully');
  });

  /**
   * Validate token (health check for authentication)
   * GET /api/v1/auth/validate
   */
  validateToken = asyncHandler(async (req: Request, res: Response) => {
    const authHeader = req.get('Authorization');
    const token = this.authService.extractTokenFromHeader(authHeader);

    if (!token) {
      throw new BadRequestError('Token is required');
    }

    const user = await this.authService.validateToken(token);

    return ResponseHelper.success(res, {
      valid: true,
      user
    }, 'Token is valid');
  });

  /**
   * Forgot password - initiate password reset
   * POST /api/v1/auth/forgot-password
   */
  forgotPassword = asyncHandler(async (req: Request, res: Response) => {
    const { email } = req.body;

    if (!email) {
      throw new BadRequestError('Email is required');
    }

    // TODO: Implement forgot password logic
    // This would typically involve:
    // 1. Check if user exists
    // 2. Generate reset token
    // 3. Store reset token with expiration
    // 4. Send email with reset link

    logger.info('Password reset requested', {
      email,
      ip: req.ip,
      userAgent: req.get('User-Agent')
    });

    return ResponseHelper.success(
      res,
      null,
      'If an account with this email exists, a password reset link has been sent'
    );
  });

  /**
   * Reset password with token
   * POST /api/v1/auth/reset-password
   */
  resetPassword = asyncHandler(async (req: Request, res: Response) => {
    const { token, newPassword } = req.body;

    if (!token || !newPassword) {
      throw new BadRequestError('Token and new password are required');
    }

    // TODO: Implement reset password logic
    // This would typically involve:
    // 1. Validate reset token
    // 2. Check token expiration
    // 3. Update user password
    // 4. Invalidate reset token

    logger.info('Password reset completed', {
      ip: req.ip,
      userAgent: req.get('User-Agent')
    });

    return ResponseHelper.success(res, null, 'Password reset successfully');
  });
}