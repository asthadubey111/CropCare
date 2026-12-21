import { createRiskEngine } from './engine';
import type { RiskEngine } from './engine';
import { tomatoStrategy } from './strategies/tomato';
import { riceStrategy } from './strategies/rice';
import { maizeStrategy } from './strategies/maize';
import { otherStrategy } from './strategies/other';

/**
 * The single place where crop strategies are registered. Adding a new crop is a
 * matter of writing a strategy module and adding it to this list.
 */
export function buildRiskEngine(): RiskEngine {
  return createRiskEngine([tomatoStrategy, riceStrategy, maizeStrategy, otherStrategy]);
}

export type { RiskEngine };
export * from './types';
