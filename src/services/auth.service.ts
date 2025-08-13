import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { UserRepository } from '@/repositories/user.repository';
import { authConfig } from '@/config/auth.config';
import {
  BadRequestError,
  UnauthorizedError,
  ConflictError,
  NotFoundError,
} from '@/utils/app-error';
import { logger } from '@/utils/logger';
import type {
  RegisterDto,
  LoginDto,
  ChangePasswordDto,
} from '@/validators/auth.validator';

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: string;
  avatar: string | null | undefined;
}

export interface AuthResponse {
  user: AuthUser;
  tokens: AuthTokens;
}

export class AuthService {
  private userRepository: UserRepository;

  constructor() {
    this.userRepository = new UserRepository();
  }

  async register(data: RegisterDto): Promise<AuthResponse> {
    // Check if user already exists
    const existingUser = await this.userRepository.findByEmail(data.email);
    if (existingUser) {
      throw new ConflictError('User with this email already exists');
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(data.password, authConfig.bcrypt.rounds);

    // Create user
    const user = await this.userRepository.create({
      email: data.email,
      password: hashedPassword,
      name: data.name,
    });

    logger.info(`New user registered: ${user.email}`);

    // Generate tokens
    const tokens = this.generateTokens(user.id, user.email, user.role);

    return {
      user: this.mapToAuthUser(user),
      tokens,
    };
  }

  async login(data: LoginDto): Promise<AuthResponse> {
    // Find user with password
    const user = await this.userRepository.findByEmailWithPassword(data.email);
    if (!user) {
      throw new UnauthorizedError('Invalid email or password');
    }

    // Check if user is active
    if (!user.isActive) {
      throw new UnauthorizedError('Account is deactivated');
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(data.password, user.password);
    if (!isPasswordValid) {
      throw new UnauthorizedError('Invalid email or password');
    }

    // Update last login (if we add this field later)
    await this.userRepository.updateLastLogin(user.id);

    logger.info(`User logged in: ${user.email}`);

    // Generate tokens
    const tokens = this.generateTokens(user.id, user.email, user.role);

    return {
      user: this.mapToAuthUser(user),
      tokens,
    };
  }

  async refreshToken(refreshToken: string): Promise<AuthTokens> {
    try {
      // Verify refresh token
      const decoded = jwt.verify(
        refreshToken,
        authConfig.jwt.refreshSecret
      ) as { userId: string; email: string; role: string; iat: number; exp: number };

      // Get user to ensure they still exist and are active
      const user = await this.userRepository.findById(decoded.userId);
      if (!user || !user.isActive) {
        throw new UnauthorizedError('User not found or inactive');
      }

      // Generate new tokens
      return this.generateTokens(user.id, user.email, user.role);
    } catch (_error) {
      throw new UnauthorizedError('Invalid refresh token');
    }
  }

  async changePassword(userId: string, data: ChangePasswordDto): Promise<void> {
    // Get user with password
    const user = await this.userRepository.findByEmailWithPassword(userId);
    if (!user) {
      throw new NotFoundError('User not found');
    }

    // Verify current password
    const isCurrentPasswordValid = await bcrypt.compare(
      data.currentPassword,
      user.password
    );
    if (!isCurrentPasswordValid) {
      throw new BadRequestError('Current password is incorrect');
    }

    // Hash new password
    const hashedNewPassword = await bcrypt.hash(
      data.newPassword,
      authConfig.bcrypt.rounds
    );

    // Update password
    await this.userRepository.updatePassword(userId, hashedNewPassword);

    logger.info(`Password changed for user: ${user.email}`);
  }

  async validateToken(token: string): Promise<AuthUser> {
    try {
      const decoded = jwt.verify(token, authConfig.jwt.secret) as { userId: string; email: string; role: string; iat: number; exp: number };

      // Get user to ensure they still exist and are active
      const user = await this.userRepository.findById(decoded.userId);
      if (!user || !user.isActive) {
        throw new UnauthorizedError('User not found or inactive');
      }

      return this.mapToAuthUser(user);
    } catch (_error) {
      throw new UnauthorizedError('Invalid or expired token');
    }
  }

  private generateTokens(userId: string, email: string, role: string): AuthTokens {
    const payload = { userId, email, role };

    const accessToken = jwt.sign(payload, authConfig.jwt.secret, {
      expiresIn: authConfig.jwt.expiresIn,
    } as jwt.SignOptions);

    const refreshToken = jwt.sign(payload, authConfig.jwt.refreshSecret, {
      expiresIn: authConfig.jwt.refreshExpiresIn,
    } as jwt.SignOptions);

    return { accessToken, refreshToken };
  }

  private mapToAuthUser(user: { id: string; email: string; name: string; role: string; avatar: string | null | undefined }): AuthUser {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      avatar: user.avatar,
    };
  }

  // Utility method to extract token from Authorization header
  extractTokenFromHeader(authHeader?: string): string | null {
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return null;
    }
    return authHeader.substring(7);
  }

  // Method to logout (if you want to implement token blacklisting later)
  async logout(_token: string): Promise<void> {
    // TODO: Implement token blacklisting if needed
    // For now, we rely on token expiration
    logger.info('User logged out');
  }
}