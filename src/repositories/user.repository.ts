import { prisma } from '@/utils/prisma-client';
import { BaseRepository } from './base.repository';
import { User, UserRole, Prisma } from '@prisma/client';

type UserCreateInput = Prisma.UserCreateInput;
type UserUpdateInput = Prisma.UserUpdateInput;

export class UserRepository extends BaseRepository<User, UserCreateInput, UserUpdateInput> {
  protected model = prisma.user;

  async findByEmail(email: string): Promise<User | null> {
    return this.model.findUnique({
      where: { email },
    });
  }

  async findByEmailWithPassword(email: string): Promise<User | null> {
    // Include password for authentication
    return this.model.findUnique({
      where: { email },
      // Password field is already included by default
    });
  }

  async findWithProjects(id: string): Promise<User | null> {
    return this.model.findUnique({
      where: { id },
      include: {
        ownedProjects: {
          where: { deletedAt: null },
          include: {
            members: {
              include: {
                user: {
                  select: {
                    id: true,
                    name: true,
                    email: true,
                    avatar: true,
                  },
                },
              },
            },
          },
        },
        projects: {
          where: {
            project: {
              deletedAt: null,
            },
          },
          include: {
            project: true,
          },
        },
      },
    });
  }

  async findActiveUsers(options?: {
    role?: UserRole;
    search?: string;
    limit?: number;
  }): Promise<Pick<User, 'id' | 'name' | 'email' | 'avatar' | 'role' | 'isActive' | 'createdAt' | 'updatedAt'>[]> {
    const { role, search, limit } = options || {};

    return this.model.findMany({
      where: {
        isActive: true,
        ...(role && { role }),
        ...(search && {
          OR: [
            { name: { contains: search, mode: 'insensitive' } },
            { email: { contains: search, mode: 'insensitive' } },
          ],
        }),
      },
      select: {
        id: true,
        name: true,
        email: true,
        avatar: true,
        role: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: {
        name: 'asc',
      },
      ...(limit && { take: limit }),
    });
  }

  async findProjectMembers(projectId: string): Promise<Pick<User, 'id' | 'name' | 'email' | 'avatar' | 'role' | 'isActive'>[]> {
    const members = await prisma.projectMember.findMany({
      where: {
        projectId,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            avatar: true,
            role: true,
            isActive: true,
          },
        },
      },
    });

    return members.map(member => member.user);
  }

  async updateLastLogin(id: string): Promise<void> {
    await this.model.update({
      where: { id },
      data: {
        // We can add lastLoginAt field to schema later if needed
        updatedAt: new Date(),
      },
    });
  }

  async deactivateUser(id: string): Promise<User> {
    return this.model.update({
      where: { id },
      data: {
        isActive: false,
      },
    });
  }

  async activateUser(id: string): Promise<User> {
    return this.model.update({
      where: { id },
      data: {
        isActive: true,
      },
    });
  }

  async updatePassword(id: string, hashedPassword: string): Promise<void> {
    await this.model.update({
      where: { id },
      data: {
        password: hashedPassword,
      },
    });
  }

  async getUserStats(id: string): Promise<{
    totalTasks: number;
    completedTasks: number;
    inProgressTasks: number;
    overdueTasks: number;
    ownedProjects: number;
    memberProjects: number;
  }> {
    const [
      totalTasks,
      completedTasks,
      inProgressTasks,
      overdueTasks,
      ownedProjects,
      memberProjects,
    ] = await Promise.all([
      prisma.task.count({
        where: {
          assigneeId: id,
          deletedAt: null,
        },
      }),
      prisma.task.count({
        where: {
          assigneeId: id,
          status: 'DONE',
          deletedAt: null,
        },
      }),
      prisma.task.count({
        where: {
          assigneeId: id,
          status: 'IN_PROGRESS',
          deletedAt: null,
        },
      }),
      prisma.task.count({
        where: {
          assigneeId: id,
          dueDate: {
            lt: new Date(),
          },
          status: {
            not: 'DONE',
          },
          deletedAt: null,
        },
      }),
      prisma.project.count({
        where: {
          ownerId: id,
          deletedAt: null,
        },
      }),
      prisma.projectMember.count({
        where: {
          userId: id,
          project: {
            deletedAt: null,
          },
        },
      }),
    ]);

    return {
      totalTasks,
      completedTasks,
      inProgressTasks,
      overdueTasks,
      ownedProjects,
      memberProjects,
    };
  }

  async searchUsers(query: string, limit: number = 20): Promise<Pick<User, 'id' | 'name' | 'email' | 'avatar' | 'role'>[]> {
    return this.model.findMany({
      where: {
        isActive: true,
        OR: [
          { name: { contains: query, mode: 'insensitive' } },
          { email: { contains: query, mode: 'insensitive' } },
        ],
      },
      select: {
        id: true,
        name: true,
        email: true,
        avatar: true,
        role: true,
      },
      take: limit,
      orderBy: {
        name: 'asc',
      },
    });
  }
}