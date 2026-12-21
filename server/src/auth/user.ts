import type { User } from '@cropcare/shared';
import type { UserRecord } from '../repositories/types';

/** Strips the password hash before a user reaches a route response. */
export function toPublicUser(record: UserRecord): User {
  const { passwordHash: _passwordHash, ...user } = record;
  return user;
}
