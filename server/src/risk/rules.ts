import { symptomLabel } from '@cropcare/shared';
import type { Severity } from '@cropcare/shared';
import type { RiskInput, RuleGuidance } from './types';

const SEVERITY_RANK: Record<Severity, number> = { mild: 1, moderate: 2, severe: 3 };

export function severityRank(severity: Severity): number {
  return SEVERITY_RANK[severity];
}

export function severityOf(input: RiskInput, code: string): Severity | null {
  return input.symptoms.find((symptom) => symptom.code === code)?.severity ?? null;
}

/** Returns the recorded severity when it meets the minimum, otherwise null. */
export function atLeast(input: RiskInput, code: string, minimum: Severity = 'mild'): Severity | null {
  const severity = severityOf(input, code);
  if (!severity) return null;
  return severityRank(severity) >= severityRank(minimum) ? severity : null;
}

export function strongest(severities: Array<Severity | null>): Severity | null {
  let result: Severity | null = null;
  for (const severity of severities) {
    if (!severity) continue;
    if (!result || severityRank(severity) > severityRank(result)) result = severity;
  }
  return result;
}

export function describe(input: RiskInput, code: string, severity: Severity): string {
  return `${symptomLabel(input.cropType, code)} recorded as ${severity}.`;
}

export function describeMany(
  input: RiskInput,
  entries: Array<[code: string, severity: Severity]>,
): string {
  return entries.map(([code, severity]) => describe(input, code, severity)).join(' ');
}

export function anySymptom(
  input: RiskInput,
  codes: string[],
  minimum: Severity = 'mild',
): Array<[code: string, severity: Severity]> {
  return codes.flatMap((code) => {
    const severity = atLeast(input, code, minimum);
    return severity ? ([[code, severity]] as Array<[string, Severity]>) : [];
  });
}

export function guidance(text: string, priority: RuleGuidance['priority'] = 'soon'): RuleGuidance {
  return { text, priority };
}

export const CONTEXT_NOTE: Record<string, string> = {
  irrigation_irregular: 'Irrigation was recorded as irregular.',
  rainfall_heavy: 'Heavy rainfall was recorded in the last 7 days.',
  soil_waterlogged: 'Soil was recorded as waterlogged.',
  pest_sighted: 'Pests were reported as present.',
};
