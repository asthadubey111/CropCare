import {
  RISK_LEVEL_META,
  symptomLabel,
} from '@cropcare/shared';
import type {
  Crop,
  IndicatorFrequency,
  Observation,
  SymptomFrequency,
  TrendDirection,
  TrendPoint,
  TrendSnapshot,
  TrendSummary,
} from '@cropcare/shared';

const MAX_POINTS = 12;
const DIRECTION_THRESHOLD = 6;

const average = (values: number[]): number =>
  values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length;

const round = (value: number): number => Math.round(value);

function daysBetween(earlier: string, later: string): number {
  const diff = Date.parse(later) - Date.parse(earlier);
  if (!Number.isFinite(diff) || diff <= 0) return 0;
  return Math.round(diff / 86_400_000);
}

function splitAverages(series: TrendPoint[]): { earlier: number; later: number } {
  if (series.length < 4) {
    const first = series[0];
    const last = series[series.length - 1];
    return { earlier: first?.score ?? 0, later: last?.score ?? 0 };
  }
  const middle = Math.floor(series.length / 2);
  return {
    earlier: average(series.slice(0, middle).map((point) => point.score)),
    later: average(series.slice(middle).map((point) => point.score)),
  };
}

/** Pure trend calculation, shared by the crop detail page and dashboard cards. */
export function buildTrend(
  crop: Crop,
  observations: Observation[],
  generatedAt = new Date().toISOString(),
): TrendSummary {
  const points = observations.slice(0, MAX_POINTS).reverse();
  const series: TrendPoint[] = points.map((observation) => ({
    observedAt: observation.observedAt,
    score: observation.assessment.score,
    level: observation.assessment.level,
  }));

  const latest = series.at(-1) ?? null;
  const earliest = series[0] ?? null;
  const averageScore = series.length > 0 ? round(average(series.map((point) => point.score))) : null;

  let direction: TrendDirection = 'insufficient_data';
  let delta: number | null = null;
  let earlierAverage = 0;
  let laterAverage = 0;

  if (series.length >= 2) {
    const split = splitAverages(series);
    earlierAverage = split.earlier;
    laterAverage = split.later;
    delta = round(split.later - split.earlier);
    if (delta >= DIRECTION_THRESHOLD) direction = 'worsening';
    else if (delta <= -DIRECTION_THRESHOLD) direction = 'improving';
    else direction = 'stable';
  }

  const symptomCounts = new Map<string, { occurrences: number; severeCount: number }>();
  for (const observation of points) {
    for (const symptom of observation.symptoms) {
      const entry = symptomCounts.get(symptom.code) ?? { occurrences: 0, severeCount: 0 };
      entry.occurrences += 1;
      if (symptom.severity === 'severe') entry.severeCount += 1;
      symptomCounts.set(symptom.code, entry);
    }
  }

  const symptomFrequency: SymptomFrequency[] = [...symptomCounts.entries()]
    .map(([code, counts]) => ({
      code,
      label: symptomLabel(crop.cropType, code),
      occurrences: counts.occurrences,
      severeCount: counts.severeCount,
    }))
    .sort((a, b) => b.occurrences - a.occurrences || a.label.localeCompare(b.label));

  const indicatorCounts = new Map<string, { label: string; occurrences: number }>();
  for (const observation of points) {
    for (const indicator of observation.assessment.indicators) {
      const entry = indicatorCounts.get(indicator.ruleId) ?? {
        label: indicator.label,
        occurrences: 0,
      };
      entry.occurrences += 1;
      indicatorCounts.set(indicator.ruleId, entry);
    }
  }

  const topIndicators: IndicatorFrequency[] = [...indicatorCounts.entries()]
    .map(([ruleId, entry]) => ({ ruleId, label: entry.label, occurrences: entry.occurrences }))
    .sort((a, b) => b.occurrences - a.occurrences)
    .slice(0, 5);

  return {
    cropId: crop.id,
    cropType: crop.cropType,
    observationCount: series.length,
    spanDays:
      earliest && latest ? daysBetween(earliest.observedAt, latest.observedAt) : 0,
    latest,
    earliest,
    averageScore,
    direction,
    delta,
    series,
    symptomFrequency,
    topIndicators,
    narrative: buildNarrative({
      series,
      direction,
      averageScore,
      earlierAverage,
      laterAverage,
      latest,
    }),
    generatedAt,
  };
}

export function toTrendSnapshot(trend: TrendSummary): TrendSnapshot {
  return {
    direction: trend.direction,
    averageScore: trend.averageScore,
    delta: trend.delta,
    series: trend.series,
  };
}

function buildNarrative(input: {
  series: TrendPoint[];
  direction: TrendDirection;
  averageScore: number | null;
  earlierAverage: number;
  laterAverage: number;
  latest: TrendPoint | null;
}): string {
  const { series, direction, averageScore, earlierAverage, laterAverage, latest } = input;

  if (series.length === 0 || !latest) {
    return 'No observations have been recorded for this crop yet.';
  }

  if (series.length === 1) {
    return (
      `Only one observation is available (score ${latest.score}). ` +
      'Record a follow-up in 2-3 days to start a trend.'
    );
  }

  const highOrCritical = series.filter(
    (point) => point.level === 'high' || point.level === 'critical',
  ).length;
  const highNote =
    highOrCritical > 0
      ? ` ${highOrCritical} of the last ${series.length} observations were rated high or critical.`
      : '';

  let base: string;
  if (direction === 'improving') {
    base = `Risk scores trended down from ${round(earlierAverage)} to ${round(laterAverage)} across the last ${series.length} observations - improving.`;
  } else if (direction === 'worsening') {
    base = `Risk scores trended up from ${round(earlierAverage)} to ${round(laterAverage)} across the last ${series.length} observations - worsening.`;
  } else {
    base = `Risk scores have stayed close to ${averageScore ?? 0} across the last ${series.length} observations - stable.`;
  }

  return (
    `${base}${highNote} Latest assessment: ` +
    `${RISK_LEVEL_META[latest.level].label.toLowerCase()} (score ${latest.score}).`
  );
}
