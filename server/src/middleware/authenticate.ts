import type { RequestHandler } from 'express';
import { unauthorized } from '../errors';
import type { UserRepository } from '../repositories/types';
import type { TokenService } from '../auth/tokens';
import { toPublicUser } from '../auth/user';
import { asyncHandler } from './asyncHandler';

export function authenticate(tokens: TokenService, users: UserRepository): RequestHandler {
  return asyncHandler(async (req, _res, next) => {
    const header = req.headers.authorization ?? '';
    if (!header.startsWith('Bearer ')) throw unauthorized();

    const token = header.slice('Bearer '.length).trim();
    if (token.length === 0) throw unauthorized();

    const claims = await tokens.verify(token);
    const user = await users.findById(claims.sub);
    if (!user) throw unauthorized('This account is no longer available.');

    req.user = toPublicUser(user);
    next();
  });
}
