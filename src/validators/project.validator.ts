import { z } from 'zod';
import { ProjectStatus, UserRole } from '@prisma/client';

export const createProjectSchema = z.object({
  body: z.object({
    name: z
      .string()
      .min(2, 'Project name must be at least 2 characters')
      .max(100, 'Project name must not exceed 100 characters'),
    description: z.string().max(1000, { message: 'Description must not exceed 1000 characters' }).optional(),
    code: z
      .string()
      .min(2, 'Project code must be at least 2 characters')
      .max(10, 'Project code must not exceed 10 characters')
      .regex(/^[A-Z0-9_-]+$/, { message: 'Project code must contain only uppercase letters, numbers, hyphens, and underscores' }),
    icon: z.string().optional(),
    color: z.string().regex(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/, { message: 'Invalid color format' }).optional(),
    settings: z.record(z.string(), z.unknown()).optional(),
  }),
});

export const updateProjectSchema = z.object({
  body: z.object({
    name: z
      .string()
      .min(2, 'Project name must be at least 2 characters')
      .max(100, 'Project name must not exceed 100 characters')
      .optional(),
    description: z.string().max(1000, { message: 'Description must not exceed 1000 characters' }).optional(),
    icon: z.string().optional(),
    color: z.string().regex(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/, { message: 'Invalid color format' }).optional(),
    status: z.nativeEnum(ProjectStatus).optional(),
    settings: z.record(z.string(), z.unknown()).optional(),
  }),
});

export const getProjectsSchema = z.object({
  query: z.object({
    page: z.string().regex(/^\d+$/).transform(Number).default(1),
    limit: z
      .string()
      .regex(/^\d+$/)
      .transform(Number)
      .refine(val => val <= 100, 'Limit cannot exceed 100')
      .default(20),
    status: z.nativeEnum(ProjectStatus).optional(),
    search: z.string().optional(),
    ownerId: z.string().uuid().optional(),
    sortBy: z
      .enum(['name', 'createdAt', 'updatedAt'])
      .optional()
      .default('createdAt'),
    sortOrder: z.enum(['asc', 'desc']).optional().default('desc'),
  }),
});

export const projectParamsSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid project ID format'),
  }),
});

export const projectCodeParamsSchema = z.object({
  params: z.object({
    code: z.string().min(1, 'Project code is required'),
  }),
});

export const addMemberSchema = z.object({
  body: z.object({
    userId: z.string().uuid('Invalid user ID format'),
    role: z.nativeEnum(UserRole).optional().default(UserRole.MEMBER),
  }),
});

export const updateMemberSchema = z.object({
  body: z.object({
    role: z.nativeEnum(UserRole),
  }),
});

export const memberParamsSchema = z.object({
  params: z.object({
    projectId: z.string().uuid('Invalid project ID format'),
    userId: z.string().uuid('Invalid user ID format'),
  }),
});

export const searchProjectsSchema = z.object({
  query: z.object({
    q: z.string().min(1, 'Search query is required'),
    limit: z
      .string()
      .regex(/^\d+$/)
      .transform(Number)
      .refine(val => val <= 50, 'Limit cannot exceed 50')
      .default(20),
    status: z.nativeEnum(ProjectStatus).optional(),
  }),
});

// Export types
export type CreateProjectDto = z.infer<typeof createProjectSchema>['body'];
export type UpdateProjectDto = z.infer<typeof updateProjectSchema>['body'];
export type QueryProjectsDto = z.infer<typeof getProjectsSchema>['query'];
export type ProjectParamsDto = z.infer<typeof projectParamsSchema>['params'];
export type ProjectCodeParamsDto = z.infer<typeof projectCodeParamsSchema>['params'];
export type AddProjectMemberDto = z.infer<typeof addMemberSchema>['body'];
export type UpdateProjectMemberDto = z.infer<typeof updateMemberSchema>['body'];
export type MemberParamsDto = z.infer<typeof memberParamsSchema>['params'];
export type SearchProjectsDto = z.infer<typeof searchProjectsSchema>['query'];