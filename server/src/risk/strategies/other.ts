import type { CropRiskStrategy, RiskRule } from '../types';
import { createStrategy } from '../engine';
import { anySymptom, atLeast, describe, describeMany, guidance, strongest } from '../rules';
import { BASE_DISCLOSURE, LEVEL_GUIDANCE, contextRules, trendRules } from './shared';

const OTHER_RULES: RiskRule[] = [
  {
    id: 'other_yellowing',
    label: 'Yellowing recorded',
    kind: 'symptom',
    weight: 0.3,
    explanation:
      'Yellowing is a general indicator that needs supporting context before it can point to a cause.',
    guidance: [
      guidance('Note whether yellowing affects old or new leaves and recheck irrigation.', 'monitor'),
    ],
    match: (input) => {
      const severity = atLeast(input, 'yellowing');
      return severity ? { severity, evidence: describe(input, 'yellowing', severity) } : null;
    },
  },
  {
    id: 'other_spots',
    label: 'Spots or lesions recorded',
    kind: 'symptom',
    weight: 0.4,
    explanation:
      'Spots and lesions are non-specific and are weighted more heavily when they are spreading or severe.',
    guidance: [
      guidance('Inspect several affected plants and note whether spots are expanding or merging.'),
    ],
    match: (input) => {
      const severity = atLeast(input, 'spots');
      return severity ? { severity, evidence: describe(input, 'spots', severity) } : null;
    },
  },
  {
    id: 'other_wilting',
    label: 'Wilting recorded',
    kind: 'symptom',
    weight: 0.4,
    explanation:
      'Wilting can reflect water stress, root damage or stem problems and is treated conservatively.',
    guidance: [
      guidance(
        'Check soil moisture at root depth and whether plants recover overnight.',
        'now',
      ),
    ],
    match: (input) => {
      const severity = atLeast(input, 'wilting');
      return severity ? { severity, evidence: describe(input, 'wilting', severity) } : null;
    },
  },
  {
    id: 'other_stunting',
    label: 'Stunted growth recorded',
    kind: 'symptom',
    weight: 0.3,
    explanation:
      'Stunting is a general indicator that becomes more useful when compared with neighbouring plants.',
    guidance: [
      guidance('Compare affected plants with healthy ones of the same planting date.', 'monitor'),
    ],
    match: (input) => {
      const severity = atLeast(input, 'stunting');
      return severity ? { severity, evidence: describe(input, 'stunting', severity) } : null;
    },
  },
  {
    id: 'other_pest_damage',
    label: 'Pest damage recorded',
    kind: 'symptom',
    weight: 0.38,
    explanation:
      'Visible feeding damage supports an insect-related explanation but does not identify the pest.',
    guidance: [
      guidance(
        'Look for the insects at the damaged areas and record where they are concentrated.',
      ),
    ],
    match: (input) => {
      const severity = atLeast(input, 'pest_damage');
      return severity ? { severity, evidence: describe(input, 'pest_damage', severity) } : null;
    },
  },
  {
    id: 'other_leaf_drop',
    label: 'Unusual leaf drop recorded',
    kind: 'symptom',
    weight: 0.38,
    explanation:
      'Premature leaf drop can follow water stress, root problems or disease and needs a follow-up comparison.',
    guidance: [
      guidance(
        'Check whether leaf drop affects the whole plant or only lower branches, and record a follow-up.',
      ),
    ],
    match: (input) => {
      const severity = atLeast(input, 'leaf_drop');
      return severity ? { severity, evidence: describe(input, 'leaf_drop', severity) } : null;
    },
  },
  {
    id: 'other_stem_damage',
    label: 'Stem damage recorded',
    kind: 'symptom',
    weight: 0.48,
    explanation:
      'Stem damage is weighted more heavily because it can affect the whole plant and is harder to judge from leaves alone.',
    guidance: [
      guidance(
        'Inspect the stem base and note whether damage is physical, soft or discoloured.',
        'now',
      ),
    ],
    escalate: true,
    match: (input) => {
      const severity = atLeast(input, 'stem_damage');
      return severity ? { severity, evidence: describe(input, 'stem_damage', severity) } : null;
    },
  },
  {
    id: 'other_overlapping_symptoms',
    label: 'Three or more overlapping symptom groups',
    kind: 'combination',
    weight: 0.45,
    explanation:
      'Several overlapping patterns are difficult to separate without field inspection and are treated conservatively.',
    guidance: [
      guidance(
        'Ask an extension officer to inspect the plot; overlapping symptoms are hard to separate from a distance.',
        'consult',
      ),
    ],
    escalate: true,
    match: (input) => {
      const found = anySymptom(input, ['yellowing', 'spots', 'wilting', 'stunting', 'leaf_drop']);
      if (found.length < 3) return null;
      return {
        severity: strongest(found.map(([, severity]) => severity)) ?? undefined,
        evidence: `Three or more symptom groups were recorded: ${describeMany(input, found)}`,
      };
    },
  },
];

export const otherStrategy: CropRiskStrategy = createStrategy({
  cropType: 'other',
  ruleSetId: 'generic',
  ruleSetVersion: '1.0.0',
  rules: [...OTHER_RULES, ...contextRules(), ...trendRules()],
  levelGuidance: LEVEL_GUIDANCE,
  disclosure: BASE_DISCLOSURE,
});
