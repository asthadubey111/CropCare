import type { CropRiskStrategy, RiskRule } from '../types';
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

const RICE_RULES: RiskRule[] = [
  {
    id: 'rice_spindle_lesions',
    label: 'Spindle-shaped lesions on leaves',
    kind: 'symptom',
    weight: 0.55,
    explanation:
      'Spindle-shaped lesions are a recognised warning pattern for a common rice leaf disease, though confirmation still needs field or expert inspection.',
    guidance: [
      guidance(
        'Inspect lesions on several leaves and note whether they are enlarging or merging across the field.',
      ),
    ],
    match: (input) => {
      const severity = atLeast(input, 'spindle_lesions');
      return severity ? { severity, evidence: describe(input, 'spindle_lesions', severity) } : null;
    },
  },
  {
    id: 'rice_spindle_lesions_with_rain',
    label: 'Spindle lesions after heavy rainfall',
    kind: 'combination',
    weight: 0.65,
    explanation:
      'Lesion patterns recorded together with heavy rainfall carry more weight because wet foliage favours spread.',
    guidance: [
      guidance(
        'Check field drainage and avoid moving between wet plots until footwear and tools are cleaned.',
        'now',
      ),
    ],
    escalate: true,
    match: (input) => {
      const severity = atLeast(input, 'spindle_lesions', 'moderate');
      if (!severity || input.context.rainfall !== 'heavy') return null;
      return {
        severity,
        evidence: `${describe(input, 'spindle_lesions', severity)} Heavy rainfall was also recorded in the last 7 days.`,
      };
    },
  },
  {
    id: 'rice_brown_spots',
    label: 'Small brown leaf spots recorded',
    kind: 'symptom',
    weight: 0.36,
    explanation:
      'Small brown spots are a non-specific leaf symptom that can reflect several conditions, so they are weighted moderately.',
    guidance: [
      guidance(
        'Look at the shape and size of the spots on different leaves and note whether they appear on older leaves first.',
      ),
    ],
    match: (input) => {
      const severity = atLeast(input, 'brown_spots');
      return severity ? { severity, evidence: describe(input, 'brown_spots', severity) } : null;
    },
  },
  {
    id: 'rice_yellow_leaf_tips',
    label: 'Yellowing from the leaf tips',
    kind: 'symptom',
    weight: 0.32,
    explanation:
      'Tip yellowing can follow nutrient shortage, water stress or insect feeding, so it is treated as a general warning.',
    guidance: [
      guidance(
        'Check whether yellowing starts at the tip on many plants or only on a few, and recheck the water level.',
      ),
    ],
    match: (input) => {
      const severity = atLeast(input, 'yellow_leaf_tips');
      return severity ? { severity, evidence: describe(input, 'yellow_leaf_tips', severity) } : null;
    },
  },
  {
    id: 'rice_hopperburn',
    label: 'Tip yellowing with hoppers present',
    kind: 'combination',
    weight: 0.5,
    explanation:
      'Tip drying together with planthoppers or hoppers reported is a more specific insect-related warning pattern.',
    guidance: [
      guidance(
        'Part the tillers at the base and count hoppers on several hills before deciding on any action.',
        'now',
      ),
    ],
    match: (input) => {
      const found = anySymptom(input, ['yellow_leaf_tips', 'hopperburn']);
      if (found.length === 0) return null;
      const hoppersSeen =
        atLeast(input, 'planthopper_presence') !== null || input.context.pestSighted;
      if (!hoppersSeen) return null;
      return {
        severity: strongest(found.map(([, severity]) => severity)) ?? undefined,
        evidence: `${describeMany(input, found)} Hoppers were also reported as present.`,
      };
    },
  },
  {
    id: 'rice_deadheart',
    label: 'Dead central shoot (deadheart) recorded',
    kind: 'symptom',
    weight: 0.55,
    explanation:
      'A dead central shoot often indicates stem damage and is treated as a stronger warning than leaf discolouration.',
    guidance: [
      guidance(
        'Check the base of affected tillers for larvae or feeding damage and count how many hills are affected.',
        'now',
      ),
    ],
    escalate: true,
    match: (input) => {
      const severity = atLeast(input, 'deadheart');
      return severity ? { severity, evidence: describe(input, 'deadheart', severity) } : null;
    },
  },
  {
    id: 'rice_tiller_wilting',
    label: 'Wilting or drying tillers',
    kind: 'symptom',
    weight: 0.45,
    explanation:
      'Tiller wilting in patches can reflect root, stem or water problems and deserves a closer field inspection.',
    guidance: [
      guidance(
        'Check whether wilting patches follow low spots, irrigation channels or a particular field edge.',
        'now',
      ),
    ],
    match: (input) => {
      const severity = atLeast(input, 'tiller_wilting');
      return severity ? { severity, evidence: describe(input, 'tiller_wilting', severity) } : null;
    },
  },
  {
    id: 'rice_waterlogging_stress',
    label: 'Yellowing or wilting with heavy rain or waterlogging',
    kind: 'combination',
    weight: 0.4,
    explanation:
      'Rice tolerates standing water, but prolonged deep water and poor drainage can still stress young or recently transplanted plants.',
    guidance: [
      guidance(
        'Check water depth against the recommended level for this growth stage and inspect the drainage outlet.',
      ),
    ],
    match: (input) => {
      const found = anySymptom(input, ['yellow_leaf_tips', 'tiller_wilting']);
      if (found.length === 0) return null;
      const wet = input.context.soilMoisture === 'waterlogged' || input.context.rainfall === 'heavy';
      if (!wet) return null;
      return {
        severity: strongest(found.map(([, severity]) => severity)) ?? undefined,
        evidence: `${describeMany(input, found)} Waterlogging or heavy rainfall was also recorded.`,
      };
    },
  },
  {
    id: 'rice_panicle_blanking',
    label: 'Empty or partly filled panicles',
    kind: 'symptom',
    weight: 0.45,
    explanation:
      'Blank or partly filled panicles affect yield directly and are more useful when compared with the rest of the field.',
    guidance: [
      guidance(
        'Note the proportion of empty spikelets and whether it is patchy or field-wide.',
        'soon',
      ),
    ],
    match: (input) => {
      const severity = atLeast(input, 'panicle_blanking');
      return severity ? { severity, evidence: describe(input, 'panicle_blanking', severity) } : null;
    },
  },
  {
    id: 'rice_stunted_growth',
    label: 'Stunted growth or reduced tillering',
    kind: 'symptom',
    weight: 0.28,
    explanation:
      'Reduced growth is a general indicator that becomes more useful when compared with earlier observations and neighbouring fields.',
    guidance: [
      guidance(
        'Compare tiller counts with healthy hills and note the transplanting date.',
        'monitor',
      ),
    ],
    match: (input) => {
      const severity = atLeast(input, 'stunted_growth');
      return severity ? { severity, evidence: describe(input, 'stunted_growth', severity) } : null;
    },
  },
  {
    id: 'rice_planthopper_presence',
    label: 'Planthoppers seen at the tiller base',
    kind: 'symptom',
    weight: 0.3,
    explanation:
      'A reported sighting supports insect-related explanations for tip drying and patchy wilting.',
    guidance: [
      guidance(
        'Check several hills at the base and record whether hoppers are present in most of them or only at the edge.',
      ),
    ],
    match: (input) => {
      const severity = atLeast(input, 'planthopper_presence');
      return severity ? { severity, evidence: describe(input, 'planthopper_presence', severity) } : null;
    },
  },
  {
    id: 'rice_overlapping_symptoms',
    label: 'Three or more overlapping symptom groups',
    kind: 'combination',
    weight: 0.48,
    explanation:
      'Overlapping leaf, tiller and panicle symptoms are difficult to separate without field inspection.',
    guidance: [
      guidance(
        'Ask an extension officer to inspect the field; overlapping symptoms are difficult to separate from a distance.',
        'consult',
      ),
    ],
    escalate: true,
    match: (input) => {
      const found = anySymptom(input, [
        'spindle_lesions',
        'brown_spots',
        'yellow_leaf_tips',
        'tiller_wilting',
        'panicle_blanking',
      ]);
      if (found.length < 3) return null;
      return {
        severity: strongest(found.map(([, severity]) => severity)) ?? undefined,
        evidence: `${found.length} different symptom groups were recorded: ${found
          .map(([code, severity]) => describe(input, code, severity))
          .join(' ')}`,
      };
    },
  },
];

export const riceStrategy: CropRiskStrategy = createStrategy({
  cropType: 'rice',
  ruleSetId: 'rice',
  ruleSetVersion: '1.0.0',
  rules: [...RICE_RULES, ...contextRules(), ...trendRules()],
  levelGuidance: LEVEL_GUIDANCE,
  disclosure: BASE_DISCLOSURE,
});
