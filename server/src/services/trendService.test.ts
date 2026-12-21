import { describe, expect, it } from 'vitest';
import type { Crop, Observation, RiskLevel } from '@cropcare/shared';
import { buildTrend } from './trendService';
import { levelForScore } from '../risk/engine';

const crop: Crop = {
  id: 'crop-1',
  ownerId: 'user-1',
  farmId: 'farm-1',
  cropType: 'tomato',
  variety: 'VA-3',
  plantingDate: '2026-09-01',
  areaHectares: 0.3,
  status: 'active',
  createdAt: '2026-09-01T00:00:00.000Z',
  updatedAt: '2026-09-01T00:00:00.000Z',
};

const observation = (
  score: number,
  daysAgo: number,
  symptoms: Observation['symptoms'] = [],
): Observation => {
  const level: RiskLevel = levelForScore(score);
  return {
    id: `obs-${daysAgo}`,
    ownerId: crop.ownerId,
    farmId: crop.farmId,
    cropId: crop.id,
    cropType: crop.cropType,
    observedAt: new Date(Date.parse('2026-10-20T08:00:00.000Z') - daysAgo * 86_400_000).toISOString(),
    growthStage: 'fruiting',
    symptoms,
    context: {
      irrigation: 'adequate',
      rainfall: 'none',
      soilMoisture: 'adequate',
      pestSighted: false,
    },
    notes: '',
    imagePath: null,
    assessment: {
      score,
      level,
      headline: 'test',
      summary: 'test',
      indicators: [
        {
          ruleId: 'tomato_brown_leaf_spots',
          label: 'Brown or dark leaf spots recorded',
          kind: 'symptom',
          weight: 0.42,
          contribution: score,
          evidence: 'test',
          explanation: 'test',
        },
      ],
      guidance: [],
      dataGaps: [],
      confidence: 'good',
      ruleSetId: 'tomato',
      ruleSetVersion: '1.0.0',
      evaluatedAt: '2026-10-20T08:00:00.000Z',
      disclosure: 'test',
    },
    createdAt: '2026-10-20T08:00:00.000Z',
  };
};

describe('trend summaries', () => {
  it('reports improving when scores fall across observations', () => {
    const trend = buildTrend(crop, [
      observation(20, 1),
      observation(40, 3),
      observation(60, 5),
      observation(70, 7),
    ]);

    expect(trend.direction).toBe('improving');
    expect(trend.delta).toBe(-35);
    expect(trend.series.map((point) => point.score)).toEqual([70, 60, 40, 20]);
    expect(trend.narrative).toContain('improving');
    expect(trend.observationCount).toBe(4);
  });

  it('reports worsening with a positive delta', () => {
    const trend = buildTrend(crop, [
      observation(72, 1),
      observation(55, 3),
      observation(38, 5),
      observation(30, 7),
    ]);

    expect(trend.direction).toBe('worsening');
    expect(trend.delta).toBeGreaterThan(0);
    expect(trend.narrative).toContain('2 of the last 4');
  });

  it('reports stable inside the threshold', () => {
    const trend = buildTrend(crop, [observation(41, 1), observation(38, 4)]);
    expect(trend.direction).toBe('stable');
  });

  it('returns insufficient_data for a single observation', () => {
    const trend = buildTrend(crop, [observation(30, 2)]);
    expect(trend.direction).toBe('insufficient_data');
    expect(trend.delta).toBeNull();
    expect(trend.narrative).toContain('Only one observation');
  });

  it('handles a crop with no observations', () => {
    const trend = buildTrend(crop, []);
    expect(trend.latest).toBeNull();
    expect(trend.averageScore).toBeNull();
    expect(trend.narrative).toContain('No observations');
  });

  it('summarises recurring symptoms and rule indicators', () => {
    const trend = buildTrend(crop, [
      observation(50, 1, [
        { code: 'brown_leaf_spots', severity: 'severe' },
        { code: 'leaf_yellowing', severity: 'mild' },
      ]),
      observation(30, 3, [{ code: 'leaf_yellowing', severity: 'moderate' }]),
    ]);

    const yellowing = trend.symptomFrequency.find((item) => item.code === 'leaf_yellowing');
    const spots = trend.symptomFrequency.find((item) => item.code === 'brown_leaf_spots');
    expect(yellowing?.occurrences).toBe(2);
    expect(spots?.severeCount).toBe(1);
    expect(trend.topIndicators[0]?.ruleId).toBe('tomato_brown_leaf_spots');
    expect(trend.spanDays).toBe(2);
  });
});
