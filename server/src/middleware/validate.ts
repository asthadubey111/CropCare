import type { RequestHandler } from 'express';
import type { ZodError, ZodTypeAny, z } from 'zod';
import { validationError } from '../errors';

export function formatIssues(error: ZodError): Array<{ path: string; message: string }> {
  return error.issues.map((issue) => ({
    path: issue.path.join('.') || '(root)',
    message: issue.message,
  }));
}

export function parseOrThrow<S extends ZodTypeAny>(schema: S, value: unknown): z.infer<S> {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw validationError('The submitted data is invalid.', formatIssues(result.error));
  }
  return result.data;
}

export function validateBody<S extends ZodTypeAny>(schema: S): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      next(validationError('The submitted data is invalid.', formatIssues(result.error)));
      return;
    }
    req.body = result.data;
    next();
  };
}
