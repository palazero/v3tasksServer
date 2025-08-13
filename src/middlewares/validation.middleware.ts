import { Request, Response, NextFunction } from 'express';
import type { ParamsDictionary } from 'express-serve-static-core';
import type { ParsedQs } from 'qs';
import { ZodSchema, ZodError, ZodIssue } from 'zod';
import { ResponseHelper } from '@/utils/response-helper';
import { ValidationError } from '@/utils/app-error';

interface ParsedRequest {
  body?: unknown;
  query?: unknown;
  params?: unknown;
}

export const validate = (schema: ZodSchema) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      const result = schema.parse({
        body: req.body,
        query: req.query,
        params: req.params,
      }) as ParsedRequest;

      // Replace request objects with validated data
      if (result.body) {
        req.body = result.body;
      }
      if (result.query) {
        req.query = result.query as ParsedQs;
      }
      if (result.params) {
        req.params = result.params as ParamsDictionary;
      }

      next();
    } catch (error: unknown) {
      if (error instanceof ZodError) {
        const errors = error.issues.map((err: ZodIssue) => ({
          field: err.path.join('.'),
          message: err.message,
          code: err.code,
        }));

        ResponseHelper.validationError(res, errors);
        return;
      }

      next(new ValidationError('Validation failed', error as Record<string, unknown>));
    }
  };
};