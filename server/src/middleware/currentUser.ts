import type { Request } from 'express';
import type { User } from '@cropcare/shared';
import { unauthorized } from '../errors';

/** Narrowing helper for handlers mounted behind `authenticate`. */
export function currentUser(req: Request): User {
  if (!req.user) throw unauthorized();
  return req.user;
}
