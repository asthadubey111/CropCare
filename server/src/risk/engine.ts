import { DISCLAIMER, RISK_LEVEL_META, stageLabel } from '@cropcare/shared';
import type { CropType, RiskAssessment, RiskIndicator, RiskLevel, Severity } from '@cropcare/shared';
import type {
  CropRiskStrategy,
  RiskInput,
  RiskRule,
  RuleGuidance,
  StrategyOptions,
} from './types';

const SEVERITY_FACTOR: Record<Severity, number> = {
  mild: 0.45,
  moderate: 0.75,
  severe: 1,
};

const LEVEL_RANK: Record<RiskLevel, number> = { low: 0, moderate: 1, high: 2, critical: 3 };
const PRIORITY_RANK: Record<NonNullable<RuleGuidance['priority']>, number> = {
  now: 0,
  soon: 1,
  monitor: 2,
  consult: 3,
};

const MIN_SCORE: Record<Exclude<RiskLevel, 'low'>, number> = {
  moderate: 25,
  high: 50,
  critical: 75,
};

const MAX_GUIDANCE_ITEMS = 7;

export function levelForScore(score: number): RiskLevel {
  if (score >= MIN_SCORE.critical) return 'critical';
  if (score >= MIN_SCORE.high) return 'high';
  if (score >= MIN_SCORE.moderate) return 'moderate';
  return 'low';
}

interface ScoredRule {
  rule: RiskRule;
  severity?: Severity;
  evidence: string;
  probability: number;
  contribution: number;
}

export function createStrategy(options: StrategyOptions): CropRiskStrategy {
  const { cropType, ruleSetId, ruleSetVersion, rules, levelGuidance, disclosure } = options;

  return {
    cropType,
    ruleSetId,
    ruleSetVersion,
    ruleCount: rules.length,

    evaluate(input: RiskInput): RiskAssessment {
      const matched: ScoredRule[] = [];

      for (const rule of rules) {
        const match = rule.match(input);
        if (!match) continue;

        const factor = match.severity ? SEVERITY_FACTOR[match.severity] : 1;
        const probability = Math.min(0.95, Math.max(0, rule.weight * factor));
        if (probability <= 0) continue;

        matched.push({
          rule,
          severity: match.severity,
          evidence: match.evidence,
          probability,
          contribution: 0,
        });
      }

      // Strongest first, so the marginal contribution of every rule is stable
      // and the explanation reads in order of importance.
      matched.sort((a, b) => b.probability - a.probability);

      let remaining = 1;
      let previousScore = 0;
      for (const item of matched) {
        remaining *= 1 - item.probability;
        const currentScore = 100 * (1 - remaining);
        item.contribution = currentScore - previousScore;
        previousScore = currentScore;
      }

      const score = Math.round(previousScore);
      const contributions = matched.map((item) => Math.round(item.contribution));
      const drift = score - contributions.reduce((sum, value) => sum + value, 0);
      if (drift !== 0 && contributions.length > 0) {
        let largest = 0;
        for (let index = 1; index < contributions.length; index += 1) {
          if ((contributions[index] ?? 0) > (contributions[largest] ?? 0)) largest = index;
        }
        contributions[largest] = (contributions[largest] ?? 0) + drift;
      }

      const indicators: RiskIndicator[] = matched.map((item, index) => ({
        ruleId: item.rule.id,
        label: item.rule.label,
        kind: item.rule.kind,
        weight: item.rule.weight,
        contribution: contributions[index] ?? 0,
        evidence: item.evidence,
        explanation: item.rule.explanation,
      }));

      const escalation = matched.find(
        (item) => item.rule.escalate && item.severity === 'severe',
      );

      let level = levelForScore(score);
      if (escalation && LEVEL_RANK[level] < LEVEL_RANK.high) level = 'high';

      const dataGaps = buildDataGaps(input);
      let confidence: RiskAssessment['confidence'] =
        dataGaps.length === 0 ? 'good' : dataGaps.length <= 2 ? 'moderate' : 'limited';
      if (
        input.symptoms.length === 1 &&
        LEVEL_RANK[level] >= LEVEL_RANK.moderate &&
        confidence === 'good'
      ) {
        confidence = 'moderate';
      }

      const strongestRule = matched[0];
      const headline = strongestRule
        ? `${RISK_LEVEL_META[level].label} pattern - ${strongestRule.rule.label}`
        : 'No warning pattern matched';

      const symptomWord = input.symptoms.length === 1 ? 'symptom' : 'symptoms';
      const stage = input.growthStage ? stageLabel(cropType, input.growthStage) : 'unspecified';
      let summary: string;
      if (strongestRule) {
        const severityNote = strongestRule.severity
          ? ` at ${strongestRule.severity} severity`
          : '';
        summary =
          `${matched.length} of ${rules.length} rule patterns matched the ` +
          `${input.symptoms.length} recorded ${symptomWord} at the ${stage} stage. ` +
          `The strongest contributor was "${strongestRule.rule.label}"${severityNote}.`;
        if (escalation) {
          summary +=
            ` The result was escalated to at least high risk because ` +
            `"${escalation.rule.label}" was recorded as severe.`;
        }
      } else {
        summary =
          `None of the ${rules.length} rule patterns matched the recorded ` +
          `${symptomWord} at the ${stage} stage, so the computed score is low. ` +
          'A low score is not a guarantee that the crop is healthy - keep recording observations.';
      }
      summary += ' This is a preliminary early-warning result, not a diagnosis.';

      return {
        score,
        level,
        headline,
        summary,
        indicators,
        guidance: buildGuidance(level, levelGuidance, matched.map((item) => item.rule)),
        dataGaps,
        confidence,
        ruleSetId,
        ruleSetVersion,
        evaluatedAt: new Date().toISOString(),
        disclosure: disclosure || DISCLAIMER,
      };
    },
  };
}

function buildDataGaps(input: RiskInput): string[] {
  const gaps: string[] = [];
  if (!input.growthStage) gaps.push('Growth stage was not recorded.');
  if (input.context.irrigation === 'unknown') gaps.push('Irrigation status was not recorded.');
  if (input.context.rainfall === 'unknown') gaps.push('Recent rainfall was not recorded.');
  if (input.context.soilMoisture === 'unknown') gaps.push('Soil moisture was not recorded.');
  if (input.history.length === 0) gaps.push('No earlier observation is available for comparison.');
  return gaps;
}

interface GuidanceCandidate extends RuleGuidance {
  id: string;
  priority: NonNullable<RuleGuidance['priority']>;
}

function buildGuidance(
  level: RiskLevel,
  levelGuidance: Record<RiskLevel, RuleGuidance[]>,
  matchedRules: RiskRule[],
): RiskAssessment['guidance'] {
  const candidates: GuidanceCandidate[] = [];

  levelGuidance[level].forEach((item, index) => {
    candidates.push({
      ...item,
      id: `level-${level}-${index}`,
      priority: item.priority ?? 'monitor',
    });
  });

  matchedRules.forEach((rule) => {
    (rule.guidance ?? []).forEach((item, index) => {
      candidates.push({
        ...item,
        id: `rule-${rule.id}-${index}`,
        priority: item.priority ?? (level === 'low' ? 'monitor' : 'soon'),
      });
    });
  });

  const seen = new Set<string>();
  const deduped = candidates.filter((item) => {
    const key = item.text.trim().toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  deduped.sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]);

  if (deduped.length <= MAX_GUIDANCE_ITEMS) {
    return deduped.map(({ id, priority, text }) => ({ id, priority, text }));
  }

  const trimmed = deduped.slice(0, MAX_GUIDANCE_ITEMS);
  const consult = deduped.find((item) => item.priority === 'consult');
  if (consult && !trimmed.some((item) => item.id === consult.id)) {
    trimmed[trimmed.length - 1] = consult;
  }
  return trimmed.map(({ id, priority, text }) => ({ id, priority, text }));
}

export interface RiskEngine {
  strategyFor(cropType: CropType): CropRiskStrategy;
  assess(input: RiskInput): RiskAssessment;
  describe(cropType: CropType): { ruleSetId: string; ruleSetVersion: string; ruleCount: number };
  versions(): string[];
}

/** Registry of crop strategies. Adding a crop never changes evaluation code. */
export function createRiskEngine(strategies: CropRiskStrategy[]): RiskEngine {
  const registry = new Map<CropType, CropRiskStrategy>();
  for (const strategy of strategies) registry.set(strategy.cropType, strategy);

  const fallback = registry.get('other');
  if (!fallback) throw new Error('A fallback "other" crop strategy is required.');

  return {
    strategyFor(cropType) {
      return registry.get(cropType) ?? fallback;
    },
    assess(input) {
      return (registry.get(input.cropType) ?? fallback).evaluate(input);
    },
    describe(cropType) {
      const strategy = registry.get(cropType) ?? fallback;
      return {
        ruleSetId: strategy.ruleSetId,
        ruleSetVersion: strategy.ruleSetVersion,
        ruleCount: strategy.ruleCount,
      };
    },
    versions() {
      return [...new Set(strategies.map((s) => `${s.ruleSetId}@${s.ruleSetVersion}`))];
    },
  };
}
