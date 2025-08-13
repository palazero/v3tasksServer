import { prisma } from '@/utils/prisma-client';
import { BaseRepository } from './base.repository';
import { Project, ProjectStatus, UserRole, Prisma } from '@prisma/client';

type ProjectCreateInput = Prisma.ProjectCreateInput;
type ProjectUpdateInput = Prisma.ProjectUpdateInput;

export class ProjectRepository extends BaseRepository<Project, ProjectCreateInput, ProjectUpdateInput> {
  protected model = prisma.project;

  async findByCode(code: string): Promise<Project | null> {
    return this.model.findUnique({
      where: { code },
    });
  }

  async findWithMembers(id: string): Promise<Project | null> {
    return this.model.findUnique({
      where: { id },
      include: {
        owner: {
          select: {
            id: true,
            name: true,
            email: true,
            avatar: true,
          },
        },
        members: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                avatar: true,
                role: true,
              },
            },
          },
        },
        _count: {
          select: {
            tasks: {
              where: {
                deletedAt: null,
              },
            },
          },
        },
      },
    });
  }

  async findUserProjects(userId: string): Promise<Project[]> {
    // Find projects where user is owner or member
    const ownedProjects = await this.model.findMany({
      where: {
        ownerId: userId,
        status: {
          not: ProjectStatus.DELETED,
        },
      },
      include: {
        owner: {
          select: {
            id: true,
            name: true,
            email: true,
            avatar: true,
          },
        },
        _count: {
          select: {
            tasks: {
              where: {
                deletedAt: null,
              },
            },
            members: true,
          },
        },
      },
    });

    const memberProjects = await prisma.projectMember.findMany({
      where: {
        userId,
        project: {
          status: {
            not: ProjectStatus.DELETED,
          },
          deletedAt: null,
        },
      },
      include: {
        project: {
          include: {
            owner: {
              select: {
                id: true,
                name: true,
                email: true,
                avatar: true,
              },
            },
            _count: {
              select: {
                tasks: {
                  where: {
                    deletedAt: null,
                  },
                },
                members: true,
              },
            },
          },
        },
      },
    });

    const allProjects = [
      ...ownedProjects,
      ...memberProjects.map(pm => pm.project),
    ];

    // Remove duplicates and sort by name
    const uniqueProjects = allProjects.filter(
      (project, index, array) => 
        array.findIndex(p => p.id === project.id) === index
    );

    return uniqueProjects.sort((a, b) => a.name.localeCompare(b.name));
  }

  async addMember(data: {
    projectId: string;
    userId: string;
    role: UserRole;
  }): Promise<void> {
    await prisma.projectMember.create({
      data,
    });
  }

  async isMember(projectId: string, userId: string): Promise<boolean> {
    const member = await prisma.projectMember.findUnique({
      where: {
        projectId_userId: {
          projectId,
          userId,
        },
      },
    });
    return !!member;
  }

  async getMemberRole(
    projectId: string,
    userId: string
  ): Promise<{ role: UserRole } | null> {
    return prisma.projectMember.findUnique({
      where: {
        projectId_userId: {
          projectId,
          userId,
        },
      },
      select: {
        role: true,
      },
    });
  }

  async getMembers(projectId: string) {
    return prisma.projectMember.findMany({
      where: { projectId },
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
      orderBy: {
        createdAt: 'asc',
      },
    });
  }

  async removeMember(projectId: string, userId: string): Promise<void> {
    await prisma.projectMember.delete({
      where: {
        projectId_userId: {
          projectId,
          userId,
        },
      },
    });
  }

  async updateMemberRole(
    projectId: string,
    userId: string,
    role: UserRole
  ): Promise<void> {
    await prisma.projectMember.update({
      where: {
        projectId_userId: {
          projectId,
          userId,
        },
      },
      data: {
        role,
      },
    });
  }

  async checkUserAccess(
    projectId: string,
    userId: string
  ): Promise<{
    hasAccess: boolean;
    role: UserRole | null;
    isOwner: boolean;
  }> {
    // Check if user is project owner
    const project = await this.model.findUnique({
      where: {
        id: projectId,
        ownerId: userId,
      },
    });

    if (project) {
      return {
        hasAccess: true,
        role: UserRole.ADMIN, // Owners have admin rights
        isOwner: true,
      };
    }

    // Check if user is project member
    const member = await prisma.projectMember.findUnique({
      where: {
        projectId_userId: {
          projectId,
          userId,
        },
      },
    });

    if (member) {
      return {
        hasAccess: true,
        role: member.role,
        isOwner: false,
      };
    }

    return {
      hasAccess: false,
      role: null,
      isOwner: false,
    };
  }

  async getProjectStats(projectId: string): Promise<{
    totalTasks: number;
    completedTasks: number;
    inProgressTasks: number;
    todoTasks: number;
    overdueTasks: number;
    totalMembers: number;
    recentActivities: number;
  }> {
    const [
      totalTasks,
      completedTasks,
      inProgressTasks,
      todoTasks,
      overdueTasks,
      totalMembers,
      recentActivities,
    ] = await Promise.all([
      prisma.task.count({
        where: {
          projectId,
          deletedAt: null,
        },
      }),
      prisma.task.count({
        where: {
          projectId,
          status: 'DONE',
          deletedAt: null,
        },
      }),
      prisma.task.count({
        where: {
          projectId,
          status: 'IN_PROGRESS',
          deletedAt: null,
        },
      }),
      prisma.task.count({
        where: {
          projectId,
          status: 'TODO',
          deletedAt: null,
        },
      }),
      prisma.task.count({
        where: {
          projectId,
          dueDate: {
            lt: new Date(),
          },
          status: {
            not: 'DONE',
          },
          deletedAt: null,
        },
      }),
      prisma.projectMember.count({
        where: {
          projectId,
        },
      }),
      // Count recent comments as activity indicator
      prisma.comment.count({
        where: {
          task: {
            projectId,
          },
          createdAt: {
            gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // Last 7 days
          },
        },
      }),
    ]);

    return {
      totalTasks,
      completedTasks,
      inProgressTasks,
      todoTasks,
      overdueTasks,
      totalMembers: totalMembers + 1, // +1 for owner
      recentActivities,
    };
  }

  async searchProjects(
    query: string,
    userId: string,
    limit: number = 20
  ): Promise<Project[]> {
    // Search in projects where user has access
    const projects = await this.model.findMany({
      where: {
        AND: [
          {
            OR: [
              { name: { contains: query, mode: 'insensitive' } },
              { description: { contains: query, mode: 'insensitive' } },
              { code: { contains: query, mode: 'insensitive' } },
            ],
          },
          {
            OR: [
              { ownerId: userId },
              {
                members: {
                  some: {
                    userId,
                  },
                },
              },
            ],
          },
          {
            status: {
              not: ProjectStatus.DELETED,
            },
          },
        ],
      },
      include: {
        owner: {
          select: {
            id: true,
            name: true,
            email: true,
            avatar: true,
          },
        },
        _count: {
          select: {
            tasks: {
              where: {
                deletedAt: null,
              },
            },
            members: true,
          },
        },
      },
      take: limit,
      orderBy: {
        updatedAt: 'desc',
      },
    });

    return projects;
  }

  async archiveProject(id: string): Promise<Project> {
    return this.model.update({
      where: { id },
      data: {
        status: ProjectStatus.ARCHIVED,
      },
    });
  }

  async restoreProject(id: string): Promise<Project> {
    return this.model.update({
      where: { id },
      data: {
        status: ProjectStatus.ACTIVE,
      },
    });
  }
}