import { prisma } from '@/utils/prisma-client';
import { Prisma } from '@prisma/client';

export interface PaginationOptions {
  page: number;
  limit: number;
}

export interface PaginatedResult<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface FindManyOptions {
  where?: Record<string, unknown>;
  include?: Record<string, unknown>;
  orderBy?: Record<string, unknown> | Record<string, unknown>[];
  select?: Record<string, unknown>;
}

// 簡化的 BaseRepository，使用 any 來避免與 Prisma 的複雜類型衝突
export abstract class BaseRepository<T, TCreateInput, TUpdateInput> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  protected abstract model: any;

  async findAll(options?: FindManyOptions): Promise<T[]> {
    return this.model.findMany(options);
  }

  async findMany(options?: FindManyOptions & {
    skip?: number;
    take?: number;
  }): Promise<T[]> {
    return this.model.findMany({
      ...options,
      where: {
        ...options?.where,
        deletedAt: null, // Filter out soft deleted records by default
      },
    });
  }

  async findById(id: string, include?: Record<string, unknown>): Promise<T | null> {
    return this.model.findUnique({
      where: { id },
      ...(include && { include }),
    });
  }

  async findByIdOrThrow(id: string, include?: Record<string, unknown>): Promise<T> {
    return this.model.findUniqueOrThrow({
      where: { id },
      ...(include && { include }),
    });
  }

  async create(data: TCreateInput): Promise<T> {
    return this.model.create({ data });
  }

  async createMany(data: TCreateInput[]): Promise<Prisma.BatchPayload> {
    return this.model.createMany({ data, skipDuplicates: true });
  }

  async update(id: string, data: TUpdateInput): Promise<T> {
    return this.model.update({
      where: { id },
      data,
    });
  }

  async upsert(
    where: Record<string, unknown>,
    create: TCreateInput,
    update: TUpdateInput
  ): Promise<T> {
    return this.model.upsert({
      where,
      create,
      update,
    });
  }

  async delete(id: string): Promise<void> {
    await this.model.updateMany({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  async hardDelete(id: string): Promise<void> {
    await this.model.delete({
      where: { id },
    });
  }

  async deleteMany(where: Record<string, unknown>): Promise<Prisma.BatchPayload> {
    return this.model.updateMany({
      where,
      data: { deletedAt: new Date() },
    });
  }

  async restore(id: string): Promise<T> {
    return this.model.update({
      where: { id },
      data: { deletedAt: null },
    });
  }

  async count(where?: Record<string, unknown>): Promise<number> {
    return this.model.count({
      where: {
        ...where,
        deletedAt: null,
      },
    });
  }

  async exists(where: Record<string, unknown>): Promise<boolean> {
    const count = await this.model.count({
      where: {
        ...where,
        deletedAt: null,
      },
    });
    return count > 0;
  }

  async paginate(
    options: PaginationOptions & FindManyOptions
  ): Promise<PaginatedResult<T>> {
    const { page, limit, where, include, orderBy, select } = options;
    const skip = (page - 1) * limit;

    const [data, total] = await Promise.all([
      this.model.findMany({
        where,
        include,
        orderBy,
        select,
        skip,
        take: limit,
      }),
      this.count(where),
    ]);

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findWithDeleted(options?: FindManyOptions): Promise<T[]> {
    // Bypass soft delete middleware for finding deleted records
    return this.model.findMany({
      ...options,
      where: {
        ...options?.where,
        // Don't filter by deletedAt
      },
    });
  }

  async findDeletedOnly(options?: FindManyOptions): Promise<T[]> {
    return this.model.findMany({
      ...options,
      where: {
        ...options?.where,
        deletedAt: {
          not: null,
        },
      },
    });
  }

  // Transaction support
  async executeInTransaction<R>(
    callback: (tx: Prisma.TransactionClient) => Promise<R>
  ): Promise<R> {
    return prisma.$transaction(callback);
  }
}