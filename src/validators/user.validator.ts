import { z } from 'zod';
import { UserRole } from '@prisma/client';

export const createUserSchema = z.object({
  body: z.object({
    email: z.string().email('Invalid email format'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
        'Password must contain at least one uppercase letter, one lowercase letter, and one number'
      ),
    name: z
      .string()
      .min(2, 'Name must be at least 2 characters')
      .max(100, 'Name must not exceed 100 characters'),
    role: z.nativeEnum(UserRole).optional(),
    avatar: z.string().url('Invalid avatar URL').optional(),
  }),
});

export const updateUserSchema = z.object({
  body: z.object({
    name: z
      .string()
      .min(2, 'Name must be at least 2 characters')
      .max(100, 'Name must not exceed 100 characters')
      .optional(),
    avatar: z.string().url('Invalid avatar URL').optional().nullable(),
    role: z.nativeEnum(UserRole).optional(),
    isActive: z.boolean().optional(),
  }),
});

export const updateProfileSchema = z.object({
  body: z.object({
    name: z
      .string()
      .min(2, 'Name must be at least 2 characters')
      .max(100, 'Name must not exceed 100 characters')
      .optional(),
    avatar: z.string().url('Invalid avatar URL').optional().nullable(),
  }),
});

export const getUsersSchema = z.object({
  query: z.object({
    page: z.string().regex(/^\d+$/).transform(Number).default(1),
    limit: z
      .string()
      .regex(/^\d+$/)
      .transform(Number)
      .refine(val => val <= 100, 'Limit cannot exceed 100')
      .default(20),
    role: z.nativeEnum(UserRole).optional(),
    search: z.string().optional(),
    isActive: z
      .string()
      .transform(val => val === 'true')
      .optional(),
    sortBy: z
      .enum(['name', 'email', 'createdAt', 'updatedAt'])
      .optional()
      .default('name'),
    sortOrder: z.enum(['asc', 'desc']).optional().default('asc'),
  }),
});

export const userParamsSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid user ID format'),
  }),
});

export const searchUsersSchema = z.object({
  query: z.object({
    q: z.string().min(1, 'Search query is required'),
    limit: z
      .string()
      .regex(/^\d+$/)
      .transform(Number)
      .refine(val => val <= 50, 'Limit cannot exceed 50')
      .default(20),
    role: z.nativeEnum(UserRole).optional(),
  }),
});

// Export types
export type CreateUserDto = z.infer<typeof createUserSchema>['body'];
export type UpdateUserDto = z.infer<typeof updateUserSchema>['body'];
export type UpdateProfileDto = z.infer<typeof updateProfileSchema>['body'];
export type QueryUsersDto = z.infer<typeof getUsersSchema>['query'];
export type UserParamsDto = z.infer<typeof userParamsSchema>['params'];
export type SearchUsersDto = z.infer<typeof searchUsersSchema>['query'];