import type { CropRiskStrategy, RiskRule } from '../types';
import { createStrategy } from '../engine';
import {
  anySymptom,
  atLeast,
  describe,
  guidance,
  strongest,
} from '../rules';
import { BASE_DISCLOSURE, LEVEL_GUIDANCE, contextRules, trendRules } from './shared';

const MAIZE_RULES: RiskRule[] = [
  {
    id: 'maize_whorl_damage',
    label: 'Ragged damage inside the whorl',
    kind: 'symptom',
    weight: 0.55,
    explanation:
      'Ragged holes or frass in the whorl are a strong indicator of caterpillar feeding on young maize.',
    guidance: [
      guidance(
        'Open the whorl of several plants and look for larvae or frass; record the share of plants affected.',
        'now',
      ),
    ],
    escalate: true,
    match: (input) => {
      const severity = atLeast(input, 'whorl_damage');
      return severity ? { severity, evidence: describe(input, 'whorl_damage', severity) } : null;
    },
  },
  {
    id: 'maize_armyworm_damage',
    label: 'Whorl damage with fall armyworm larvae seen',
    kind: 'combination',
    weight: 0.65,
    explanation:
      'Whorl damage plus a confirmed larval sighting is a more specific pattern than damage alone.',
    guidance: [
      guidance(
        'Record the growth stage and the percentage of plants with live larvae before considering any treatment.',
        'now',
      ),
    ],
    escalate: true,
    match: (input) => {
      const severity = atLeast(input, 'whorl_damage', 'moderate');
      if (!severity) return null;
      const larvae = atLeast(input, 'fall_armyworm_presence');
      if (!larvae && !input.context.pestSighted) return null;
      const note = larvae
        ? 'Fall armyworm larvae were also reported as present.'
        : 'Pests were also reported as present.';
      return {
        severity,
        evidence: `${describe(input, 'whorl_damage', severity)} ${note}`,
      };
    },
  },
  {
    id: 'maize_long_leaf_lesions',
    label: 'Long lesions along the leaf blade',
    kind: 'symptom',
    weight: 0.45,
    explanation:
      'Elongated leaf lesions are a common warning pattern that becomes more informative when tracked across observations.',
    guidance: [
      guidance(
        'Inspect lesions on lower and upper leaves and note whether they are spreading toward the cob.',
      ),
    ],
    match: (input) => {
      const severity = atLeast(input, 'long_leaf_lesions');
      return severity
        ? { severity, evidence: describe(input, 'long_leaf_lesions', severity) }
        : null;
    },
  },
  {
    id: 'maize_leaf_streaks',
    label: 'Pale streaks along the leaves',
    kind: 'symptom',
    weight: 0.45,
    explanation:
      'Pale streaks parallel to the veins can indicate a viral-like pattern or nutrient stress and needs expert confirmation.',
    guidance: [
      guidance(
        'Check whether streaks appear on new leaves of many plants and note any insects seen on the leaves.',
        'soon',
      ),
    ],
    match: (input) => {
      const severity = atLeast(input, 'pale_leaf_streaks');
      return severity ? { severity, evidence: describe(input, 'pale_leaf_streaks', severity) } : null;
    },
  },
  {
    id: 'maize_stalk_rot',
    label: 'Soft, discoloured or broken stalks',
    kind: 'symptom',
    weight: 0.55,
    explanation:
      'Stalk problems affect water and nutrient movement and can cause sudden lodging, so they are weighted strongly.',
    guidance: [
      guidance(
        'Check stalks low on the plant and avoid moving affected residue between fields.',
        'now',
      ),
    ],
    escalate: true,
    match: (input) => {
      const severity = atLeast(input, 'stalk_rot');
      return severity ? { severity, evidence: describe(input, 'stalk_rot', severity) } : null;
    },
  },
  {
    id: 'maize_uniform_yellowing',
    label: 'Even yellowing across the field',
    kind: 'symptom',
    weight: 0.3,
    explanation:
      'Uniform yellowing often reflects soil or nutrient conditions rather than a spreading pest or disease.',
    guidance: [
      guidance(
        'Check whether yellowing is uniform across the field; patchy patterns point to soil or water differences.',
        'monitor',
      ),
    ],
    match: (input) => {
      const severity = atLeast(input, 'uniform_yellowing');
      return severity
        ? { severity, evidence: describe(input, 'uniform_yellowing', severity) }
        : null;
    },
  },
  {
    id: 'maize_purple_leaves',
    label: 'Purple or reddish young leaves',
    kind: 'symptom',
    weight: 0.28,
    explanation:
      'Purple young leaves can follow cold soil or nutrient shortage and are usually a weaker signal than lesions or damage.',
    guidance: [
      guidance(
        'Note soil temperature and whether purple leaves appear only on young plants.',
        'monitor',
      ),
    ],
    match: (input) => {
      const severity = atLeast(input, 'purple_leaves');
      return severity ? { severity, evidence: describe(input, 'purple_leaves', severity) } : null;
    },
  },
  {
    id: 'maize_cob_damage',
    label: 'Damaged or mouldy cobs',
    kind: 'symptom',
    weight: 0.45,
    explanation:
      'Cob damage directly affects yield and storage quality and should be assessed before harvest decisions are made.',
    guidance: [
      guidance(
        'Open a sample of cobs and note whether damage is at the tip, along the husk or across the whole cob.',
        'soon',
      ),
    ],
    match: (input) => {
      const severity = atLeast(input, 'cob_damage');
      return severity ? { severity, evidence: describe(input, 'cob_damage', severity) } : null;
    },
  },
  {
    id: 'maize_stunted_growth',
    label: 'Stunted maize plants',
    kind: 'symptom',
    weight: 0.28,
    explanation:
      'Short plants are a general indicator that becomes more useful when compared with neighbouring rows.',
    guidance: [
      guidance(
        'Compare plant height and leaf count with healthy rows of the same planting date.',
        'monitor',
      ),
    ],
    match: (input) => {
      const severity = atLeast(input, 'stunted_growth');
      return severity ? { severity, evidence: describe(input, 'stunted_growth', severity) } : null;
    },
  },
  {
    id: 'maize_armyworm_presence',
    label: 'Fall armyworm larvae reported',
    kind: 'symptom',
    weight: 0.32,
    explanation:
      'A confirmed larval sighting supports caterpillar-related explanations for whorl and leaf damage.',
    guidance: [
      guidance(
        'Check several whorls across the field and record whether larvae are present in most plants or only at the edge.',
      ),
    ],
    match: (input) => {
      const severity = atLeast(input, 'fall_armyworm_presence');
      return severity
        ? { severity, evidence: describe(input, 'fall_armyworm_presence', severity) }
        : null;
    },
  },
  {
    id: 'maize_overlapping_symptoms',
    label: 'Three or more overlapping symptom groups',
    kind: 'combination',
    weight: 0.48,
    explanation:
      'Overlapping damage and discolouration patterns are difficult to separate without field inspection.',
    guidance: [
      guidance(
        'Ask an extension officer to inspect the plot; several overlapping patterns are hard to separate from a distance.',
        'consult',
      ),
    ],
    escalate: true,
    match: (input) => {
      const found = anySymptom(input, [
        'whorl_damage',
        'long_leaf_lesions',
        'pale_leaf_streaks',
        'stalk_rot',
        'cob_damage',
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

export const maizeStrategy: CropRiskStrategy = createStrategy({
  cropType: 'maize',
  ruleSetId: 'maize',
  ruleSetVersion: '1.0.0',
  rules: [...MAIZE_RULES, ...contextRules(), ...trendRules()],
  levelGuidance: LEVEL_GUIDANCE,
  disclosure: BASE_DISCLOSURE,
});
