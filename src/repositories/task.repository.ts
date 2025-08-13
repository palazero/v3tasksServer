import { prisma } from '@/utils/prisma-client';
import { BaseRepository } from './base.repository';
import { Task, TaskStatus, Priority, Prisma } from '@prisma/client';

type TaskCreateInput = Prisma.TaskCreateInput;
type TaskUpdateInput = Prisma.TaskUpdateInput;

export interface TaskFilters {
  status?: TaskStatus | TaskStatus[];
  priority?: Priority | Priority[];
  assigneeId?: string | string[];
  creatorId?: string;
  startDate?: Date;
  endDate?: Date;
  search?: string;
  parentId?: string | null;
  hasParent?: boolean;
}

export class TaskRepository extends BaseRepository<Task, TaskCreateInput, TaskUpdateInput> {
  protected model = prisma.task;

  async findByProjectAndCode(projectId: string, code: string): Promise<Task | null> {
    return this.model.findUnique({
      where: {
        projectId_code: {
          projectId,
          code,
        },
      },
    });
  }

  async findWithDetails(id: string): Promise<Task | null> {
    return this.model.findUnique({
      where: { id },
      include: {
        project: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
        assignee: {
          select: {
            id: true,
            name: true,
            email: true,
            avatar: true,
          },
        },
        creator: {
          select: {
            id: true,
            name: true,
            email: true,
            avatar: true,
          },
        },
        parent: {
          select: {
            id: true,
            title: true,
            code: true,
          },
        },
        children: {
          where: {
            deletedAt: null,
          },
          select: {
            id: true,
            title: true,
            code: true,
            status: true,
            priority: true,
            progress: true,
          },
          orderBy: {
            position: 'asc',
          },
        },
        dependencies: {
          include: {
            dependsOnTask: {
              select: {
                id: true,
                title: true,
                code: true,
                status: true,
              },
            },
          },
        },
        dependents: {
          include: {
            dependentTask: {
              select: {
                id: true,
                title: true,
                code: true,
                status: true,
              },
            },
          },
        },
        customValues: {
          include: {
            customField: {
              select: {
                id: true,
                name: true,
                label: true,
                type: true,
              },
            },
          },
        },
        comments: {
          where: {
            deletedAt: null,
          },
          include: {
            author: {
              select: {
                id: true,
                name: true,
                email: true,
                avatar: true,
              },
            },
          },
          orderBy: {
            createdAt: 'desc',
          },
          take: 10, // Limit recent comments
        },
        attachments: {
          where: {
            deletedAt: null,
          },
          select: {
            id: true,
            filename: true,
            originalName: true,
            mimeType: true,
            size: true,
            url: true,
            createdAt: true,
          },
        },
        _count: {
          select: {
            comments: {
              where: {
                deletedAt: null,
              },
            },
            attachments: {
              where: {
                deletedAt: null,
              },
            },
            children: {
              where: {
                deletedAt: null,
              },
            },
          },
        },
      },
    });
  }

  async findProjectTasks(
    projectId: string,
    filters?: TaskFilters,
    options?: {
      page?: number;
      limit?: number;
      orderBy?: Record<string, unknown> | Record<string, unknown>[];
      include?: Record<string, unknown>;
    }
  ) {
    const {
      status,
      priority,
      assigneeId,
      creatorId,
      startDate,
      endDate,
      search,
      parentId,
      hasParent,
    } = filters || {};

    const { page = 1, limit = 50, orderBy, include } = options || {};

    const where: Record<string, unknown> = {
      projectId,
      deletedAt: null,
    };

    // Status filter
    if (status) {
      where.status = Array.isArray(status) ? { in: status } : status;
    }

    // Priority filter
    if (priority) {
      where.priority = Array.isArray(priority) ? { in: priority } : priority;
    }

    // Assignee filter
    if (assigneeId) {
      where.assigneeId = Array.isArray(assigneeId) ? { in: assigneeId } : assigneeId;
    }

    // Creator filter
    if (creatorId) {
      where.creatorId = creatorId;
    }

    // Date range filter
    if (startDate || endDate) {
      const createdAt: Record<string, unknown> = {};
      if (startDate) createdAt.gte = startDate;
      if (endDate) createdAt.lte = endDate;
      where.createdAt = createdAt;
    }

    // Parent filter
    if (parentId !== undefined) {
      where.parentId = parentId;
    }

    // Has parent filter (top-level vs subtasks)
    if (hasParent !== undefined) {
      where.parentId = hasParent ? { not: null } : null;
    }

    // Search filter
    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
        { code: { contains: search, mode: 'insensitive' } },
      ];
    }

    return this.paginate({
      page,
      limit,
      where,
      include: include || {
        assignee: {
          select: {
            id: true,
            name: true,
            email: true,
            avatar: true,
          },
        },
        creator: {
          select: {
            id: true,
            name: true,
            email: true,
            avatar: true,
          },
        },
        parent: {
          select: {
            id: true,
            title: true,
            code: true,
          },
        },
        _count: {
          select: {
            children: {
              where: {
                deletedAt: null,
              },
            },
            comments: {
              where: {
                deletedAt: null,
              },
            },
          },
        },
      },
      orderBy: orderBy || [
        { position: 'asc' },
        { createdAt: 'desc' },
      ],
    });
  }

  async findUserTasks(
    userId: string,
    filters?: Omit<TaskFilters, 'assigneeId'>
  ) {
    return this.findProjectTasks(
      '', // Will be overridden by the additional filter
      { ...filters, assigneeId: userId },
      {
        page: 1,
        limit: 100,
      }
    );
  }

  async getNextTaskCode(projectId: string): Promise<string> {
    // Get project code first
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { code: true },
    });

    if (!project) {
      throw new Error('Project not found');
    }

    // Find the highest task number for this project
    const lastTask = await this.model.findFirst({
      where: {
        projectId,
      },
      orderBy: {
        code: 'desc',
      },
      select: {
        code: true,
      },
    });

    if (!lastTask) {
      return `${project.code}-1`;
    }

    // Extract number from code (e.g., "DEMO-123" -> 123)
    const match = lastTask.code.match(/(\d+)$/);
    const nextNumber = match ? parseInt(match[1]) + 1 : 1;

    return `${project.code}-${nextNumber}`;
  }

  async updateTaskStatus(id: string, status: TaskStatus): Promise<Task> {
    const updateData: Record<string, unknown> = { status };

    // Set completion timestamp if task is completed
    if (status === TaskStatus.DONE) {
      updateData.completedAt = new Date();
      updateData.progress = 100;
    } else {
      updateData.completedAt = null;
    }

    return this.model.update({
      where: { id },
      data: updateData,
    });
  }

  async updateTaskProgress(id: string, progress: number): Promise<Task> {
    const updateData: Record<string, unknown> = { progress };

    // Auto-complete if progress is 100%
    if (progress >= 100) {
      updateData.status = TaskStatus.DONE;
      updateData.completedAt = new Date();
    } else if (progress > 0) {
      // If task was completed and progress is reduced, reopen it
      const task = await this.findById(id);
      if (task?.status === TaskStatus.DONE) {
        updateData.status = TaskStatus.IN_PROGRESS;
        updateData.completedAt = null;
      }
    }

    return this.model.update({
      where: { id },
      data: updateData,
    });
  }

  async addDependency(
    dependentTaskId: string,
    dependsOnTaskId: string
  ): Promise<void> {
    await prisma.taskDependency.create({
      data: {
        dependentTaskId,
        dependsOnTaskId,
      },
    });
  }

  async removeDependency(
    dependentTaskId: string,
    dependsOnTaskId: string
  ): Promise<void> {
    await prisma.taskDependency.delete({
      where: {
        dependentTaskId_dependsOnTaskId: {
          dependentTaskId,
          dependsOnTaskId,
        },
      },
    });
  }

  async getTaskHierarchy(rootTaskId: string): Promise<Task & { children: unknown[] } | null> {
    // Recursive function to build task tree
    const buildTree = async (parentId: string): Promise<(Task & { children: unknown[] })[]> => {
      const children = await this.model.findMany({
        where: {
          parentId,
          deletedAt: null,
        },
        include: {
          assignee: {
            select: {
              id: true,
              name: true,
              email: true,
              avatar: true,
            },
          },
        },
        orderBy: {
          position: 'asc',
        },
      });

      const childrenWithSubtasks = await Promise.all(
        children.map(async (child) => ({
          ...child,
          children: await buildTree(child.id),
        }))
      );

      return childrenWithSubtasks;
    };

    const rootTask = await this.findWithDetails(rootTaskId);
    if (!rootTask) return null;

    return {
      ...rootTask,
      children: await buildTree(rootTaskId),
    };
  }

  async reorderTasks(tasks: { id: string; position: number }[]): Promise<void> {
    await this.executeInTransaction(async (tx) => {
      for (const task of tasks) {
        await tx.task.update({
          where: { id: task.id },
          data: { position: task.position },
        });
      }
    });
  }

  async bulkUpdateStatus(
    taskIds: string[],
    status: TaskStatus,
    userId?: string
  ): Promise<void> {
    const updateData: Record<string, unknown> = { status };

    if (status === TaskStatus.DONE) {
      updateData.completedAt = new Date();
      updateData.progress = 100;
    }

    await this.model.updateMany({
      where: {
        id: { in: taskIds },
      },
      data: updateData,
    });

    // Log activity for bulk update
    if (userId) {
      await prisma.activity.createMany({
        data: taskIds.map(taskId => ({
          action: 'task.bulk_status_update',
          entity: 'task',
          userId,
          taskId,
          data: { newStatus: status },
        })),
      });
    }
  }
}