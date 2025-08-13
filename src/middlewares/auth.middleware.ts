import { Request, Response, NextFunction } from 'express';
import { AuthService } from '@/services/auth.service';
import { ResponseHelper } from '@/utils/response-helper';
import { UnauthorizedError } from '@/utils/app-error';
import { UserRole } from '@prisma/client';

const authService = new AuthService();

// Main authentication middleware
export const authMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const token = authService.extractTokenFromHeader(req.headers.authorization);

    if (!token) {
      ResponseHelper.unauthorized(res, 'Access token is required');
      return;
    }

    const user = await authService.validateToken(token);

    // Attach user to request object
    req.user = {
      id: user.id,
      email: user.email,
      role: user.role,
    };
    req.userId = user.id;

    next();
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      ResponseHelper.unauthorized(res, error.message);
      return;
    }
    next(error);
  }
};

export const authorize = (...allowedRoles: UserRole[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      ResponseHelper.unauthorized(res, 'Authentication required');
      return;
    }

    const userRole = req.user.role as UserRole;

    // Admin can access everything
    if (userRole === UserRole.ADMIN) {
      next();
      return;
    }

    // Check if user role is allowed
    if (!allowedRoles.includes(userRole)) {
      ResponseHelper.forbidden(
        res,
        'You do not have permission to access this resource'
      );
      return;
    }

    next();
  };
};

// Middleware to check if user is admin
export const requireAdmin = authorize(UserRole.ADMIN);

// Middleware to check if user is admin or manager
export const requireManagerOrAdmin = authorize(UserRole.ADMIN, UserRole.MANAGER);

// Middleware for optional authentication (doesn't fail if no token)
export const optionalAuthMiddleware = async (
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const token = authService.extractTokenFromHeader(req.headers.authorization);

    if (token) {
      const user = await authService.validateToken(token);
      req.user = {
        id: user.id,
        email: user.email,
        role: user.role,
      };
      req.userId = user.id;
    }

    next();
  } catch (_error) {
    // For optional auth, we don't fail if token is invalid
    // Just continue without user context
    next();
  }
};

// Middleware to check if user owns resource or has sufficient role
export const authorizeOwnerOrRole = (...allowedRoles: UserRole[]) => {
  return (ownerIdExtractor: (req: Request) => string | Promise<string>) => {
    return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      if (!req.user) {
        ResponseHelper.unauthorized(res, 'Authentication required');
        return;
      }

      const userRole = req.user.role as UserRole;
      const userId = req.user.id;

      // Admin can access everything
      if (userRole === UserRole.ADMIN) {
        next();
        return;
      }

      // Check role permissions
      if (allowedRoles.includes(userRole)) {
        next();
        return;
      }

      try {
        // Check ownership
        const ownerId = await ownerIdExtractor(req);
        if (userId === ownerId) {
          next();
          return;
        }
      } catch (_error) {
        // If we can't determine ownership, fall back to role check
      }

      ResponseHelper.forbidden(
        res,
        'You can only access your own resources or need higher permissions'
      );
    };
  };
};

// Helper to extract user ID from params
export const extractUserIdFromParams = (req: Request): string => {
  return req.params.id || req.params.userId;
};

// Helper to extract project owner ID (would need to query database)
export const extractProjectOwnerFromParams = async (_req: Request): Promise<string> => {
  // This would require injecting project repository
  // For now, return empty string and rely on role-based access
  return '';
};