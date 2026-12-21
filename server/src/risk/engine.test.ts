import { describe, expect, it } from 'vitest';
import type { ObservationContext } from '@cropcare/shared';
import type { RiskInput } from './types';
import { buildRiskEngine } from './index';
import { levelForScore } from './engine';

const context = (overrides: Partial<ObservationContext> = {}): ObservationContext => ({
  irrigation: 'unknown',
  rainfall: 'unknown',
  soilMoisture: 'unknown',
  pestSighted: false,
  ...overrides,
});

const buildInput = (overrides: Partial<RiskInput> & Pick<RiskInput, 'cropType'>): RiskInput => ({
  growthStage: 'flowering',
  symptoms: [],
  context: context(),
  history: [],
  ...overrides,
});

const engine = buildRiskEngine();

describe('risk engine scoring', () => {
  it('returns a bounded score whose contributions add up exactly', () => {
    const assessment = engine.assess(
      buildInput({
        cropType: 'tomato',
        growthStage: 'fruiting',
        symptoms: [
          { code: 'brown_leaf_spots', severity: 'severe' },
          { code: 'leaf_yellowing', severity: 'moderate' },
          { code: 'grey_mould', severity: 'mild' },
        ],
        context: context({ rainfall: 'heavy', soilMoisture: 'waterlogged', pestSighted: true }),
      }),
    );

    expect(assessment.score).toBeGreaterThan(0);
    expect(assessment.score).toBeLessThanOrEqual(100);
    expect(assessment.indicators.reduce((sum, item) => sum + item.contribution, 0)).toBe(
      assessment.score,
    );
    expect(assessment.level).toBe(levelForScore(assessment.score));
    expect(assessment.indicators.length).toBeGreaterThan(0);
  });

  it('orders indicators by contribution, strongest first', () => {
    const assessment = engine.assess(
      buildInput({
        cropType: 'tomato',
        symptoms: [
          { code: 'fruit_rot', severity: 'moderate' },
          { code: 'leaf_yellowing', severity: 'mild' },
        ],
      }),
    );

    const contributions = assessment.indicators.map((item) => item.contribution);
    const sorted = [...contributions].sort((a, b) => b - a);
    expect(contributions).toEqual(sorted);
  });

  it('raises the score as severity rises for the same symptom', () => {
    const mild = engine.assess(
      buildInput({ cropType: 'tomato', symptoms: [{ code: 'brown_leaf_spots', severity: 'mild' }] }),
    );
    const severe = engine.assess(
      buildInput({
        cropType: 'tomato',
        symptoms: [{ code: 'brown_leaf_spots', severity: 'severe' }],
      }),
    );

    expect(severe.score).toBeGreaterThan(mild.score);
    expect(severe.indicators[0]?.contribution).toBeGreaterThan(
      mild.indicators[0]?.contribution ?? 0,
    );
  });

  it('escalates a severe escalating rule to at least high risk', () => {
    const assessment = engine.assess(
      buildInput({
        cropType: 'other',
        growthStage: 'vegetative',
        symptoms: [{ code: 'stem_damage', severity: 'severe' }],
      }),
    );

    expect(assessment.score).toBeLessThan(50);
    expect(assessment.level).toBe('high');
    expect(assessment.summary).toContain('escalated');
  });

  it('records data gaps and lowers confidence when context is missing', () => {
    const assessment = engine.assess(
      buildInput({
        cropType: 'rice',
        symptoms: [{ code: 'yellow_leaf_tips', severity: 'mild' }],
      }),
    );

    expect(assessment.dataGaps).toContain('No earlier observation is available for comparison.');
    expect(assessment.dataGaps.length).toBeGreaterThanOrEqual(4);
    expect(assessment.confidence).toBe('limited');
  });

  it('reaches good confidence only with full context and history', () => {
    const assessment = engine.assess(
      buildInput({
        cropType: 'maize',
        symptoms: [{ code: 'pale_leaf_streaks', severity: 'mild' }, { code: 'stunted_growth', severity: 'mild' }],
        context: context({
          irrigation: 'adequate',
          rainfall: 'light',
          soilMoisture: 'adequate',
        }),
        history: [
          { score: 12, level: 'low', observedAt: '2026-10-20T08:00:00.000Z' },
          { score: 10, level: 'low', observedAt: '2026-10-18T08:00:00.000Z' },
        ],
      }),
    );

    expect(assessment.dataGaps).toEqual([]);
    expect(assessment.confidence).toBe('good');
  });

  it('adds a trend indicator when scores are rising', () => {
    const assessment = engine.assess(
      buildInput({
        cropType: 'tomato',
        symptoms: [{ code: 'leaf_yellowing', severity: 'mild' }],
        history: [
          { score: 42, level: 'moderate', observedAt: '2026-10-22T08:00:00.000Z' },
          { score: 28, level: 'moderate', observedAt: '2026-10-18T08:00:00.000Z' },
        ],
      }),
    );

    const trend = assessment.indicators.find((item) => item.ruleId === 'trend_worsening');
    expect(trend).toBeDefined();
    expect(trend?.kind).toBe('trend');
    expect(trend?.evidence).toContain('rose from 28 to 42');
  });

  it('gives conservative guidance that always includes an expert referral', () => {
    for (const cropType of ['tomato', 'rice', 'maize', 'other'] as const) {
      const assessment = engine.assess(
        buildInput({
          cropType,
          symptoms: [{ code: cropType === 'other' ? 'spots' : 'stunted_growth', severity: 'severe' }],
        }),
      );
      expect(assessment.guidance.length).toBeGreaterThan(0);
      expect(assessment.guidance.some((item) => item.priority === 'consult')).toBe(true);
      expect(assessment.disclosure).toContain('does not');
      expect(assessment.ruleSetVersion).toMatch(/^\d+\.\d+\.\d+$/);
    }
  });

  it('never reports a clean bill of health for a low score', () => {
    const assessment = engine.assess(buildInput({ cropType: 'other' }));
    expect(assessment.score).toBe(0);
    expect(assessment.level).toBe('low');
    expect(assessment.summary).toContain('not a guarantee');
  });

  it('is deterministic for the same input apart from the evaluation timestamp', () => {
    const input = buildInput({
      cropType: 'rice',
      growthStage: 'tillering',
      symptoms: [
        { code: 'spindle_lesions', severity: 'moderate' },
        { code: 'brown_spots', severity: 'mild' },
      ],
      context: context({ rainfall: 'heavy' }),
    });

    const first = engine.assess(input);
    const second = engine.assess(input);

    expect(second.score).toBe(first.score);
    expect(second.level).toBe(first.level);
    expect(second.indicators).toEqual(first.indicators);
    expect(second.guidance).toEqual(first.guidance);
  });

  it('exposes rule-set metadata per crop and falls back for unknown crops', () => {
    expect(engine.describe('tomato').ruleSetId).toBe('tomato');
    expect(engine.describe('rice').ruleCount).toBeGreaterThan(10);
    expect(engine.versions().length).toBe(4);
    expect(engine.strategyFor('other').cropType).toBe('other');
  });
});
