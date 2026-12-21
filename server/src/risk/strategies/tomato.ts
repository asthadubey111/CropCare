import type { CropRiskStrategy } from '../types';
import { createStrategy } from '../engine';
import {
  anySymptom,
  atLeast,
  describe,
  describeMany,
  guidance,
  strongest,
} from '../rules';
import { BASE_DISCLOSURE, LEVEL_GUIDANCE, contextRules, trendRules } from './shared';
import type { RiskRule } from '../types';

const TOMATO_RULES: RiskRule[] = [
  {
    id: 'tomato_brown_leaf_spots',
    label: 'Brown or dark leaf spots recorded',
    kind: 'symptom',
    weight: 0.42,
    explanation:
      'Brown or dark leaf spots are a non-specific warning sign that can accompany several foliar problems; the pattern alone does not identify a cause.',
    guidance: [
      guidance(
        'Inspect several affected leaves, including the underside, and note whether spots are expanding or merging.',
      ),
    ],
    match: (input) => {
      const severity = atLeast(input, 'brown_leaf_spots');
      return severity
        ? { severity, evidence: describe(input, 'brown_leaf_spots', severity) }
        : null;
    },
  },
  {
    id: 'tomato_spots_with_wet_conditions',
    label: 'Leaf spotting combined with wet conditions',
    kind: 'combination',
    weight: 0.62,
    explanation:
      'Leaf spotting recorded together with prolonged leaf wetness is a stronger warning pattern and deserves a closer look.',
    guidance: [
      guidance(
        'Improve airflow around plants and avoid overhead watering where possible while you investigate.',
      ),
    ],
    escalate: true,
    match: (input) => {
      const severity = atLeast(input, 'brown_leaf_spots', 'moderate');
      const wetByRain = input.context.rainfall === 'heavy';
      const wetBySoil = input.context.soilMoisture === 'waterlogged';
      if (!severity || (!wetByRain && !wetBySoil)) return null;
      const note = wetByRain ? 'Heavy rainfall was also recorded.' : 'Waterlogged soil was also recorded.';
      return {
        severity,
        evidence: `${describe(input, 'brown_leaf_spots', severity)} ${note}`,
      };
    },
  },
  {
    id: 'tomato_grey_mould',
    label: 'Grey fuzzy growth on foliage',
    kind: 'symptom',
    weight: 0.5,
    explanation:
      'Grey fuzzy growth suggests a mould-like problem that spreads in humid, poorly ventilated conditions.',
    guidance: [
      guidance(
        'Check the underside of leaves and remove badly affected leaves only if local guidance permits.',
      ),
    ],
    match: (input) => {
      const severity = atLeast(input, 'grey_mould');
      return severity ? { severity, evidence: describe(input, 'grey_mould', severity) } : null;
    },
  },
  {
    id: 'tomato_leaf_yellowing',
    label: 'Yellowing leaves recorded',
    kind: 'symptom',
    weight: 0.32,
    explanation:
      'Yellowing is a broad indicator that can reflect water stress, nutrient imbalance or root problems as well as disease.',
    guidance: [
      guidance(
        'Compare yellowing on old and new leaves and recheck soil moisture before adding fertilizer.',
        'soon',
      ),
    ],
    match: (input) => {
      const severity = atLeast(input, 'leaf_yellowing');
      return severity ? { severity, evidence: describe(input, 'leaf_yellowing', severity) } : null;
    },
  },
  {
    id: 'tomato_yellowing_in_waterlogged_soil',
    label: 'Yellowing in waterlogged soil',
    kind: 'combination',
    weight: 0.45,
    explanation:
      'Yellowing together with waterlogged soil points toward root-zone stress rather than a leaf problem alone.',
    guidance: [
      guidance('Check drainage and avoid adding more water until the soil drains freely.', 'now'),
    ],
    match: (input) => {
      const severity = atLeast(input, 'leaf_yellowing', 'moderate');
      if (!severity || input.context.soilMoisture !== 'waterlogged') return null;
      return {
        severity,
        evidence: `${describe(input, 'leaf_yellowing', severity)} Soil was recorded as waterlogged.`,
      };
    },
  },
  {
    id: 'tomato_leaf_curl',
    label: 'Curled or distorted leaves recorded',
    kind: 'symptom',
    weight: 0.34,
    explanation:
      'Leaf curling can follow water stress, herbicide drift or sap-sucking insects, so the surrounding context matters.',
    guidance: [
      guidance(
        'Check leaf undersides for whiteflies or aphids and note whether curling affects new growth.',
      ),
    ],
    match: (input) => {
      const severity = atLeast(input, 'leaf_curl');
      return severity ? { severity, evidence: describe(input, 'leaf_curl', severity) } : null;
    },
  },
  {
    id: 'tomato_stem_lesions',
    label: 'Dark lesions on the stem',
    kind: 'symptom',
    weight: 0.55,
    explanation:
      'Stem lesions can disrupt water movement and are harder for a field user to judge than leaf symptoms, so they carry more weight.',
    guidance: [
      guidance(
        'Mark affected plants and avoid pruning or handling them while the foliage is wet.',
        'now',
      ),
    ],
    escalate: true,
    match: (input) => {
      const severity = atLeast(input, 'stem_lesions');
      return severity ? { severity, evidence: describe(input, 'stem_lesions', severity) } : null;
    },
  },
  {
    id: 'tomato_fruit_rot',
    label: 'Fruit rot or fruit lesions',
    kind: 'symptom',
    weight: 0.58,
    explanation:
      'Damage on fruit directly affects harvestable yield and often indicates a pattern that has progressed beyond early warning.',
    guidance: [
      guidance(
        'Remove affected fruit from the plant and keep it away from healthy produce; do not compost it in the field.',
        'now',
      ),
    ],
    escalate: true,
    match: (input) => {
      const severity = atLeast(input, 'fruit_rot');
      return severity ? { severity, evidence: describe(input, 'fruit_rot', severity) } : null;
    },
  },
  {
    id: 'tomato_wilting_with_dry_soil',
    label: 'Daytime wilting with dry soil or irregular irrigation',
    kind: 'combination',
    weight: 0.5,
    explanation:
      'Wilting that appears with dry soil is more likely to reflect water stress, but it can also be an early sign of root damage.',
    guidance: [
      guidance(
        'Check soil moisture at root depth in the early morning before deciding to water.',
        'now',
      ),
    ],
    match: (input) => {
      const severity = atLeast(input, 'daytime_wilting');
      const drySoil = input.context.soilMoisture === 'dry';
      const irregular = input.context.irrigation === 'irregular';
      if (!severity || (!drySoil && !irregular)) return null;
      const note = drySoil
        ? 'Soil moisture was recorded as dry.'
        : 'Irrigation was recorded as irregular.';
      return {
        severity,
        evidence: `${describe(input, 'daytime_wilting', severity)} ${note}`,
      };
    },
  },
  {
    id: 'tomato_wilting_in_waterlogged_soil',
    label: 'Daytime wilting in waterlogged soil',
    kind: 'combination',
    weight: 0.52,
    explanation:
      'Wilting in saturated soil is not a sign of underwatering and may indicate root-zone damage.',
    guidance: [
      guidance(
        'Check drainage around the root zone; wilting in saturated soil is not a sign to add more water.',
        'now',
      ),
    ],
    match: (input) => {
      const severity = atLeast(input, 'daytime_wilting', 'moderate');
      if (!severity || input.context.soilMoisture !== 'waterlogged') return null;
      return {
        severity,
        evidence: `${describe(input, 'daytime_wilting', severity)} Soil was recorded as waterlogged.`,
      };
    },
  },
  {
    id: 'tomato_stunted_growth',
    label: 'Stunted growth recorded',
    kind: 'symptom',
    weight: 0.3,
    explanation:
      'Slower growth is a general indicator that becomes more useful when compared with neighbouring rows and earlier observations.',
    guidance: [
      guidance(
        'Compare affected plants with healthy rows and note the planting date and any recent soil disturbance.',
        'monitor',
      ),
    ],
    match: (input) => {
      const severity = atLeast(input, 'stunted_growth');
      return severity ? { severity, evidence: describe(input, 'stunted_growth', severity) } : null;
    },
  },
  {
    id: 'tomato_pest_activity',
    label: 'Pest activity recorded on tomato',
    kind: 'symptom',
    weight: 0.38,
    explanation:
      'Whiteflies or chewing damage can explain some leaf and fruit symptoms, and their presence changes the follow-up guidance.',
    guidance: [
      guidance(
        'Inspect the underside of leaves and record how many plants show insects or chewing damage.',
      ),
    ],
    match: (input) => {
      const found = anySymptom(input, ['whitefly', 'chewed_foliage']);
      if (found.length === 0) return null;
      return {
        severity: strongest(found.map(([, severity]) => severity)) ?? undefined,
        evidence: describeMany(input, found),
      };
    },
  },
  {
    id: 'tomato_overlapping_symptoms',
    label: 'Three or more overlapping symptom groups',
    kind: 'combination',
    weight: 0.5,
    explanation:
      'Several overlapping patterns are hard to separate without field inspection and are treated more conservatively.',
    guidance: [
      guidance(
        'Ask an extension officer to inspect the plot; overlapping symptoms are difficult to separate from a distance.',
        'consult',
      ),
    ],
    escalate: true,
    match: (input) => {
      const found = anySymptom(input, [
        'brown_leaf_spots',
        'leaf_yellowing',
        'daytime_wilting',
        'grey_mould',
      ]);
      if (found.length < 3) return null;
      return {
        severity: strongest(found.map(([, severity]) => severity)) ?? undefined,
        evidence: `${found.length} different symptom groups were recorded in one observation: ${found
          .map(([code, severity]) => describe(input, code, severity))
          .join(' ')}`,
      };
    },
  },
];

export const tomatoStrategy: CropRiskStrategy = createStrategy({
  cropType: 'tomato',
  ruleSetId: 'tomato',
  ruleSetVersion: '1.0.0',
  rules: [...TOMATO_RULES, ...contextRules(), ...trendRules()],
  levelGuidance: LEVEL_GUIDANCE,
  disclosure: BASE_DISCLOSURE,
});
