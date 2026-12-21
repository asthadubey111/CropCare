import { randomUUID } from 'node:crypto';
import type { AuthResponse, LoginRequest, RegisterRequest, User } from '@cropcare/shared';
import { conflict, notFound, unauthorized } from '../errors';
import { dummyPasswordHash, hashPassword, verifyPassword } from '../auth/password';
import { toPublicUser } from '../auth/user';
import type { AppDeps } from '../deps';
import type { UserRecord } from '../repositories/types';

export interface AuthService {
  register(input: RegisterRequest): Promise<AuthResponse>;
  login(input: LoginRequest): Promise<AuthResponse>;
  getUser(id: string): Promise<User>;
}

export function createAuthService({ repos, tokens, now }: AppDeps): AuthService {
  return {
    async register(input) {
      const email = input.email.trim().toLowerCase();
      const existing = await repos.users.findByEmail(email);
      if (existing) {
        throw conflict('An account with this email already exists.');
      }

      const record: UserRecord = {
        id: randomUUID(),
        email,
        displayName: input.displayName.trim(),
        role: input.role ?? 'farmer',
        createdAt: now().toISOString(),
        passwordHash: await hashPassword(input.password),
      };

      await repos.users.create(record);
      return { token: await tokens.sign(record), user: toPublicUser(record) };
    },

    async login(input) {
      const email = input.email.trim().toLowerCase();
      const record = await repos.users.findByEmail(email);

      if (!record) {
        // Spend comparable time on unknown emails to avoid user enumeration.
        await verifyPassword(input.password, await dummyPasswordHash());
        throw unauthorized('Invalid email or password.');
      }

      const valid = await verifyPassword(input.password, record.passwordHash);
      if (!valid) throw unauthorized('Invalid email or password.');

      return { token: await tokens.sign(record), user: toPublicUser(record) };
    },

    async getUser(id) {
      const record = await repos.users.findById(id);
      if (!record) throw notFound('User not found.');
      return toPublicUser(record);
    },
  };
}
