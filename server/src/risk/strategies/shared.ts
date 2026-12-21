import { DISCLAIMER } from '@cropcare/shared';
import type { RiskLevel } from '@cropcare/shared';
import type { RiskRule, RuleGuidance } from '../types';
import { guidance } from '../rules';

export const BASE_DISCLOSURE = DISCLAIMER;

export const LEVEL_GUIDANCE: Record<RiskLevel, RuleGuidance[]> = {
  low: [
    {
      text: 'Keep recording observations every 3-5 days so changes are visible early.',
      priority: 'monitor',
    },
    {
      text: 'Keep irrigation consistent and avoid watering late in the day.',
      priority: 'monitor',
    },
    {
      text: 'If symptoms spread to new leaves or plants, consult a qualified agriculture expert.',
      priority: 'consult',
    },
  ],
  moderate: [
    {
      text: 'Inspect the affected plants closely today, including the underside of leaves.',
      priority: 'now',
    },
    {
      text: 'Record a follow-up observation within 2-3 days, even if the crop looks unchanged.',
      priority: 'soon',
    },
    {
      text: 'Recheck irrigation and drainage so leaves can dry between watering.',
      priority: 'monitor',
    },
    {
      text: 'If the pattern spreads or worsens, consult a qualified agriculture expert or extension officer.',
      priority: 'consult',
    },
  ],
  high: [
    {
      text: 'Inspect a wider area today and check neighbouring plants for the same pattern.',
      priority: 'now',
    },
    {
      text: 'Photograph affected leaves or fruit so changes can be compared at the next observation.',
      priority: 'now',
    },
    {
      text: 'Record a follow-up observation within 24-48 hours.',
      priority: 'soon',
    },
    {
      text: 'Avoid moving soil, tools or plant material between affected and healthy rows until the cause is clearer.',
      priority: 'monitor',
    },
    {
      text: 'Arrange a consultation with a qualified agriculture expert or extension officer.',
      priority: 'consult',
    },
  ],
  critical: [
    {
      text: 'Contact a qualified agriculture expert or extension officer as soon as possible.',
      priority: 'now',
    },
    {
      text: 'Do not apply chemical treatments without local expert guidance; keep affected plants marked and photographed.',
      priority: 'now',
    },
    {
      text: 'Record a follow-up observation within 24 hours and note whether the pattern is spreading.',
      priority: 'soon',
    },
    {
      text: 'Keep affected produce separate and avoid moving plant material between fields.',
      priority: 'monitor',
    },
    {
      text: 'Share this observation history with the expert to support their assessment.',
      priority: 'consult',
    },
  ],
};

/**
 * Context rules are intentionally low weight: they refine a symptom-based
 * signal rather than creating one on their own.
 */
export function contextRules(): RiskRule[] {
  return [
    {
      id: 'context_irrigation_irregular',
      label: 'Irrigation recorded as irregular',
      kind: 'context',
      weight: 0.08,
      explanation:
        'Uneven watering can cause yellowing, wilting and leaf-edge damage that resembles pest or disease patterns.',
      guidance: [
        guidance(
          'Recheck the irrigation schedule and soil moisture at root depth before changing anything.',
          'soon',
        ),
      ],
      match: (input) =>
        input.context.irrigation === 'irregular'
          ? { evidence: 'Irrigation was recorded as irregular.' }
          : null,
    },
    {
      id: 'context_rainfall_heavy',
      label: 'Heavy rainfall in the last 7 days',
      kind: 'context',
      weight: 0.06,
      explanation:
        'Heavy rain keeps foliage wet for longer and can waterlog the root zone, which favours several foliar problems.',
      guidance: [
        guidance('Check drainage paths and any standing water after the recent heavy rainfall.', 'soon'),
      ],
      match: (input) =>
        input.context.rainfall === 'heavy'
          ? { evidence: 'Heavy rainfall was recorded in the last 7 days.' }
          : null,
    },
    {
      id: 'context_soil_waterlogged',
      label: 'Soil recorded as waterlogged',
      kind: 'context',
      weight: 0.1,
      explanation:
        'Saturated soil reduces root oxygen and can produce wilting and yellowing without any pathogen being present.',
      guidance: [
        guidance(
          'Inspect drainage around the root zone and avoid working wet soil, which can compact it further.',
          'soon',
        ),
      ],
      match: (input) =>
        input.context.soilMoisture === 'waterlogged'
          ? { evidence: 'Soil was recorded as waterlogged.' }
          : null,
    },
    {
      id: 'context_pest_sighted',
      label: 'Pests reported as present',
      kind: 'context',
      weight: 0.05,
      explanation:
        'A confirmed pest sighting changes how much of the visible damage may be explained by feeding rather than disease.',
      guidance: [
        guidance(
          'Look for the insects you noticed and record where they are concentrated: leaf underside, whorl or stem base.',
          'soon',
        ),
      ],
      match: (input) =>
        input.context.pestSighted
          ? { evidence: 'Pests were reported as present.' }
          : null,
    },
  ];
}

export function trendRules(): RiskRule[] {
  return [
    {
      id: 'trend_worsening',
      label: 'Risk score rising across recent observations',
      kind: 'trend',
      weight: 0.18,
      explanation:
        'A rising score between consecutive observations is a stronger signal than a single isolated result.',
      guidance: [
        guidance(
          'Compare this result with the previous observation and note what changed between them.',
          'soon',
        ),
      ],
      match: (input) => {
        if (input.history.length < 2) return null;
        const latest = input.history[0];
        const previous = input.history[1];
        if (!latest || !previous) return null;
        if (latest.score - previous.score < 8) return null;
        return {
          evidence: `Risk score rose from ${previous.score} to ${latest.score} between the last two observations.`,
        };
      },
    },
    {
      id: 'trend_persistent_high',
      label: 'High risk recorded twice or more in a row',
      kind: 'trend',
      weight: 0.14,
      explanation:
        'Repeated high-risk results suggest the pattern is not resolving on its own and deserves professional input.',
      guidance: [
        guidance(
          'Two or more recent observations have been high risk; a follow-up with an extension officer is reasonable.',
          'consult',
        ),
      ],
      match: (input) => {
        if (input.history.length < 2) return null;
        const latest = input.history[0];
        const previous = input.history[1];
        if (!latest || !previous) return null;
        if (latest.score < 50 || previous.score < 50) return null;
        return {
          evidence: `The last two observations scored ${previous.score} and ${latest.score}, both in the high-risk range.`,
        };
      },
    },
  ];
}
