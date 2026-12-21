import { SignJWT, jwtVerify } from 'jose';
import type { UserRole } from '@cropcare/shared';
import { unauthorized } from '../errors';

const ISSUER = 'cropcare-insight';
const AUDIENCE = 'cropcare-web';

export interface TokenClaims {
  sub: string;
  email: string;
  role: UserRole;
}

export interface TokenService {
  sign(user: { id: string; email: string; role: UserRole }): Promise<string>;
  verify(token: string): Promise<TokenClaims>;
}

export function createTokenService(secret: string, ttlHours: number): TokenService {
  const key = new TextEncoder().encode(secret);

  return {
    async sign(user) {
      return new SignJWT({ email: user.email, role: user.role })
        .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
        .setSubject(user.id)
        .setIssuer(ISSUER)
        .setAudience(AUDIENCE)
        .setIssuedAt()
        .setExpirationTime(`${ttlHours}h`)
        .sign(key);
    },

    async verify(token) {
      try {
        const { payload } = await jwtVerify(token, key, {
          issuer: ISSUER,
          audience: AUDIENCE,
          algorithms: ['HS256'],
        });
        if (typeof payload.sub !== 'string' || typeof payload.email !== 'string') {
          throw unauthorized('Invalid session token.');
        }
        return {
          sub: payload.sub,
          email: payload.email,
          role: payload.role as UserRole,
        };
      } catch {
        throw unauthorized('Your session has expired. Please sign in again.');
      }
    },
  };
}
