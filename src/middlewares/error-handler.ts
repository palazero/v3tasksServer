import { Request, Response, NextFunction } from 'express';
import { AppError, ValidationError } from '@/utils/app-error';
import { ResponseHelper } from '@/utils/response-helper';
import { logger } from '@/utils/logger';
import { ZodError, ZodIssue } from 'zod';
import { Prisma } from '@prisma/client';

interface ValidationErrorDetail extends Record<string, unknown> {
  field: string;
  message: string;
}

export const errorHandler = (
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void => {
  logger.error('Error occurred:', err);

  // Handle Zod validation errors
  if (err instanceof ZodError) {
    const errors: ValidationErrorDetail[] = err.issues.map((e: ZodIssue) => ({
      field: e.path.join('.'),
      message: e.message,
    }));
    ResponseHelper.validationError(res, errors);
    return;
  }

  // Handle custom ValidationError
  if (err instanceof ValidationError) {
    const errors = Array.isArray(err.errors) ? err.errors as Record<string, unknown>[] : [err.errors];
    ResponseHelper.validationError(res, errors);
    return;
  }

  // Handle custom AppError
  if (err instanceof AppError) {
    ResponseHelper.error(res, err.code, err.message, err.statusCode);
    return;
  }

  // Handle Prisma errors
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    switch (err.code) {
      case 'P2002':
        ResponseHelper.conflict(res, 'Unique constraint violation');
        return;
      case 'P2025':
        ResponseHelper.notFound(res, 'Record not found');
        return;
      default:
        ResponseHelper.badRequest(res, 'Database operation failed');
        return;
    }
  }

  if (err instanceof Prisma.PrismaClientValidationError) {
    ResponseHelper.badRequest(res, 'Invalid data provided');
    return;
  }

  // Handle JWT errors
  if (err.name === 'JsonWebTokenError') {
    ResponseHelper.unauthorized(res, 'Invalid token');
    return;
  }

  if (err.name === 'TokenExpiredError') {
    ResponseHelper.unauthorized(res, 'Token expired');
    return;
  }

  // Default error response
  const isDevelopment = process.env.NODE_ENV === 'development';
  ResponseHelper.internalError(
    res,
    isDevelopment ? err.message : 'Something went wrong'
  );
};

export const notFoundHandler = (req: Request, res: Response): void => {
  ResponseHelper.notFound(res, `Route ${req.originalUrl} not found`);
};