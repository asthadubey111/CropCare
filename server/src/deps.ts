import type { AppConfig } from './config';
import type { Logger } from './logger';
import type { Repositories } from './repositories/types';
import type { RiskEngine } from './risk';
import type { ImageStore } from './storage/types';
import type { TokenService } from './auth/tokens';

export interface AppDeps {
  config: AppConfig;
  repos: Repositories;
  images: ImageStore;
  riskEngine: RiskEngine;
  tokens: TokenService;
  logger: Logger;
  now: () => Date;
}
