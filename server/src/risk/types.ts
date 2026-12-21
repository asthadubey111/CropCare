import type {
  CropType,
  GuidancePriority,
  IndicatorKind,
  ObservationContext,
  RiskAssessment,
  RiskLevel,
  Severity,
  SymptomSelection,
} from '@cropcare/shared';

/** A previous assessment, newest first, used by trend-aware rules. */
export interface RiskHistoryPoint {
  score: number;
  level: RiskLevel;
  observedAt: string;
}

export interface RiskInput {
  cropType: CropType;
  growthStage: string;
  symptoms: SymptomSelection[];
  context: ObservationContext;
  history: RiskHistoryPoint[];
}

export interface RuleMatch {
  /** Present when the match is driven by a symptom (used for escalation). */
  severity?: Severity;
  /** Human-readable description of what was observed. */
  evidence: string;
}

export interface RuleGuidance {
  text: string;
  priority?: GuidancePriority;
}

/**
 * A single declarative rule. Each rule is deliberately small and readable so a
 * reviewer can trace exactly why a risk score changed.
 */
export interface RiskRule {
  id: string;
  label: string;
  kind: IndicatorKind;
  /** Relative strength in the noisy-OR score, between 0 and 1. */
  weight: number;
  explanation: string;
  guidance?: RuleGuidance[];
  /** Severe matches force the result to at least "high". */
  escalate?: boolean;
  match(input: RiskInput): RuleMatch | null;
}

export interface CropRiskStrategy {
  cropType: CropType;
  ruleSetId: string;
  ruleSetVersion: string;
  ruleCount: number;
  evaluate(input: RiskInput): RiskAssessment;
}

export interface StrategyOptions {
  cropType: CropType;
  ruleSetId: string;
  ruleSetVersion: string;
  rules: RiskRule[];
  levelGuidance: Record<RiskLevel, RuleGuidance[]>;
  disclosure: string;
}
