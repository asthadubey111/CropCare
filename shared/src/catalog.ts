import { CROP_TYPES } from './domain';
import type {
  CropType,
  GuidancePriority,
  IrrigationStatus,
  RainfallAmount,
  RiskLevel,
  Severity,
  SoilMoisture,
  UserRole,
} from './domain';

export interface Choice<T extends string> {
  value: T;
  label: string;
  hint?: string;
}

export type SymptomGroup = 'leaf' | 'stem' | 'fruit' | 'growth' | 'pest' | 'soil';

export interface SymptomDefinition {
  code: string;
  label: string;
  description: string;
  group: SymptomGroup;
}

export interface GrowthStageDefinition {
  value: string;
  label: string;
}

export interface CropDefinition {
  type: CropType;
  label: string;
  emoji: string;
  description: string;
  stages: GrowthStageDefinition[];
  symptoms: SymptomDefinition[];
}

const TOMATO_SYMPTOMS: SymptomDefinition[] = [
  {
    code: 'leaf_yellowing',
    label: 'Yellowing leaves',
    description: 'Pale or yellow leaves, often starting on older, lower leaves.',
    group: 'leaf',
  },
  {
    code: 'brown_leaf_spots',
    label: 'Brown or dark leaf spots',
    description: 'Spots, blotches or patches on the leaf surface.',
    group: 'leaf',
  },
  {
    code: 'grey_mould',
    label: 'Grey fuzzy growth',
    description: 'Grey mould-like growth on leaves or stems.',
    group: 'leaf',
  },
  {
    code: 'leaf_curl',
    label: 'Curled or distorted leaves',
    description: 'Leaves curling, cupping or growing unevenly.',
    group: 'leaf',
  },
  {
    code: 'stem_lesions',
    label: 'Dark stem lesions',
    description: 'Sunken dark lesions or cankers on the main stem.',
    group: 'stem',
  },
  {
    code: 'fruit_rot',
    label: 'Fruit rot or lesions',
    description: 'Rot, sunken patches or dark lesions on the fruit.',
    group: 'fruit',
  },
  {
    code: 'daytime_wilting',
    label: 'Wilting during the day',
    description: 'Plants droop in the heat and may partly recover overnight.',
    group: 'growth',
  },
  {
    code: 'stunted_growth',
    label: 'Stunted growth',
    description: 'Plants are noticeably smaller or slower than neighbouring rows.',
    group: 'growth',
  },
  {
    code: 'whitefly',
    label: 'Whiteflies present',
    description: 'Small white insects seen on leaf undersides.',
    group: 'pest',
  },
  {
    code: 'chewed_foliage',
    label: 'Chewed foliage',
    description: 'Holes, missing leaf tissue or chewed fruit.',
    group: 'pest',
  },
];

const RICE_SYMPTOMS: SymptomDefinition[] = [
  {
    code: 'spindle_lesions',
    label: 'Spindle-shaped leaf lesions',
    description: 'Diamond or spindle-shaped lesions, often with grey centres.',
    group: 'leaf',
  },
  {
    code: 'brown_spots',
    label: 'Small brown spots',
    description: 'Small oval brown spots scattered on leaves.',
    group: 'leaf',
  },
  {
    code: 'yellow_leaf_tips',
    label: 'Yellowing leaf tips',
    description: 'Yellowing that begins at the leaf tip and moves down the blade.',
    group: 'leaf',
  },
  {
    code: 'tiller_wilting',
    label: 'Wilting tillers',
    description: 'Tillers drying or wilting, often in patches.',
    group: 'growth',
  },
  {
    code: 'deadheart',
    label: 'Dead central shoot (deadheart)',
    description: 'Central shoot dies or pulls out easily from the base.',
    group: 'stem',
  },
  {
    code: 'hopperburn',
    label: 'Hopperburn pattern',
    description: 'Leaves drying from the tip, with insects gathered near the base.',
    group: 'leaf',
  },
  {
    code: 'panicle_blanking',
    label: 'Empty or partly filled panicles',
    description: 'Spikelets remain empty or grain filling is patchy.',
    group: 'fruit',
  },
  {
    code: 'stunted_growth',
    label: 'Stunted growth',
    description: 'Short plants or reduced tillering compared with the field.',
    group: 'growth',
  },
  {
    code: 'planthopper_presence',
    label: 'Planthoppers present',
    description: 'Small hoppers visible at the base of the tillers.',
    group: 'pest',
  },
];

const MAIZE_SYMPTOMS: SymptomDefinition[] = [
  {
    code: 'long_leaf_lesions',
    label: 'Long grey-green lesions',
    description: 'Elongated lesions running along the leaf blade.',
    group: 'leaf',
  },
  {
    code: 'pale_leaf_streaks',
    label: 'Pale leaf streaks',
    description: 'Long pale or yellow streaks parallel to the leaf veins.',
    group: 'leaf',
  },
  {
    code: 'uniform_yellowing',
    label: 'Even yellowing across the field',
    description: 'Yellowing that is widespread rather than limited to a few plants.',
    group: 'leaf',
  },
  {
    code: 'purple_leaves',
    label: 'Purple or reddish leaves',
    description: 'Young leaves take on a purple or reddish colour.',
    group: 'leaf',
  },
  {
    code: 'whorl_damage',
    label: 'Ragged whorl damage',
    description: 'Chewed holes or frass inside the whorl of young plants.',
    group: 'pest',
  },
  {
    code: 'fall_armyworm_presence',
    label: 'Fall armyworm larvae seen',
    description: 'Caterpillars with a pale inverted Y on the head, seen in the whorl.',
    group: 'pest',
  },
  {
    code: 'stalk_rot',
    label: 'Soft or broken stalks',
    description: 'Stalks that are soft, discoloured at the base or break easily.',
    group: 'stem',
  },
  {
    code: 'cob_damage',
    label: 'Damaged or mouldy cobs',
    description: 'Cobs with chewed kernels, mould or incomplete filling.',
    group: 'fruit',
  },
  {
    code: 'stunted_growth',
    label: 'Stunted growth',
    description: 'Plants shorter than expected for their age.',
    group: 'growth',
  },
];

const OTHER_SYMPTOMS: SymptomDefinition[] = [
  {
    code: 'yellowing',
    label: 'Yellowing',
    description: 'Leaves or shoots turning pale or yellow.',
    group: 'leaf',
  },
  {
    code: 'spots',
    label: 'Spots or lesions',
    description: 'Spots, lesions or patches on leaves and stems.',
    group: 'leaf',
  },
  {
    code: 'wilting',
    label: 'Wilting',
    description: 'Plants or shoots losing turgor, with or without recovery.',
    group: 'growth',
  },
  {
    code: 'stunting',
    label: 'Stunted growth',
    description: 'Plants growing more slowly or smaller than expected.',
    group: 'growth',
  },
  {
    code: 'pest_damage',
    label: 'Pest damage',
    description: 'Chewing, holes, mining or sap-sucking damage.',
    group: 'pest',
  },
  {
    code: 'leaf_drop',
    label: 'Leaf drop',
    description: 'Leaves falling from the plant earlier than expected.',
    group: 'leaf',
  },
  {
    code: 'stem_damage',
    label: 'Stem damage',
    description: 'Broken, rotting or discoloured stems.',
    group: 'stem',
  },
];

export const CROP_DEFINITIONS: Record<CropType, CropDefinition> = {
  tomato: {
    type: 'tomato',
    label: 'Tomato',
    emoji: '🍅',
    description: 'Staked or open-field tomato, from transplanting to final harvest.',
    stages: [
      { value: 'seedling', label: 'Seedling / transplant' },
      { value: 'vegetative', label: 'Vegetative growth' },
      { value: 'flowering', label: 'Flowering' },
      { value: 'fruiting', label: 'Fruiting' },
      { value: 'harvest', label: 'Harvest' },
    ],
    symptoms: TOMATO_SYMPTOMS,
  },
  rice: {
    type: 'rice',
    label: 'Rice',
    emoji: '🌾',
    description: 'Lowland or irrigated rice, from nursery to ripening.',
    stages: [
      { value: 'nursery', label: 'Nursery' },
      { value: 'tillering', label: 'Tillering' },
      { value: 'stem_elongation', label: 'Stem elongation' },
      { value: 'booting', label: 'Booting' },
      { value: 'heading', label: 'Heading / flowering' },
      { value: 'ripening', label: 'Ripening' },
    ],
    symptoms: RICE_SYMPTOMS,
  },
  maize: {
    type: 'maize',
    label: 'Maize',
    emoji: '🌽',
    description: 'Rain-fed or irrigated maize, from emergence to maturity.',
    stages: [
      { value: 'emergence', label: 'Emergence' },
      { value: 'vegetative', label: 'Vegetative growth' },
      { value: 'tasselling', label: 'Tasselling' },
      { value: 'silking', label: 'Silking' },
      { value: 'grain_fill', label: 'Grain fill' },
      { value: 'maturity', label: 'Maturity' },
    ],
    symptoms: MAIZE_SYMPTOMS,
  },
  other: {
    type: 'other',
    label: 'Other crop',
    emoji: '🌱',
    description: 'A generic crop template using broad, non-specific indicators.',
    stages: [
      { value: 'seedling', label: 'Seedling' },
      { value: 'vegetative', label: 'Vegetative growth' },
      { value: 'reproductive', label: 'Reproductive' },
      { value: 'maturity', label: 'Maturity / harvest' },
    ],
    symptoms: OTHER_SYMPTOMS,
  },
};

export function cropDefinition(cropType: CropType): CropDefinition {
  return CROP_DEFINITIONS[cropType];
}

export function isCropType(value: string): value is CropType {
  return (CROP_TYPES as readonly string[]).includes(value);
}

export function symptomDefinition(
  cropType: CropType,
  code: string,
): SymptomDefinition | undefined {
  return cropDefinition(cropType).symptoms.find((symptom) => symptom.code === code);
}

export function symptomLabel(cropType: CropType, code: string): string {
  return symptomDefinition(cropType, code)?.label ?? code;
}

export function stageLabel(cropType: CropType, value: string): string {
  return cropDefinition(cropType).stages.find((stage) => stage.value === value)?.label ?? value;
}

export const IRRIGATION_CHOICES: Choice<IrrigationStatus>[] = [
  { value: 'adequate', label: 'Adequate', hint: 'Watered as planned, no dry patches' },
  { value: 'irregular', label: 'Irregular', hint: 'Missed watering or uneven coverage' },
  { value: 'unknown', label: 'Not sure', hint: 'You have not checked recently' },
];

export const RAINFALL_CHOICES: Choice<RainfallAmount>[] = [
  { value: 'none', label: 'None', hint: 'No meaningful rain in the last 7 days' },
  { value: 'light', label: 'Light', hint: 'Damp soil, no standing water' },
  { value: 'heavy', label: 'Heavy', hint: 'Pools, runoff or saturated soil' },
  { value: 'unknown', label: 'Not sure' },
];

export const SOIL_MOISTURE_CHOICES: Choice<SoilMoisture>[] = [
  { value: 'dry', label: 'Dry', hint: 'Crumbly or cracked soil at root depth' },
  { value: 'adequate', label: 'Adequate', hint: 'Moist but not saturated' },
  { value: 'waterlogged', label: 'Waterlogged', hint: 'Standing water or soggy soil' },
  { value: 'unknown', label: 'Not sure' },
];

export const SEVERITY_CHOICES: Choice<Severity>[] = [
  { value: 'mild', label: 'Mild', hint: 'A few leaves or plants affected' },
  { value: 'moderate', label: 'Moderate', hint: 'Clearly visible on several plants' },
  { value: 'severe', label: 'Severe', hint: 'Widespread, spreading or damaging yield' },
];

export const USER_ROLE_CHOICES: Choice<UserRole>[] = [
  { value: 'farmer', label: 'Farmer' },
  { value: 'student', label: 'Agriculture student' },
  { value: 'field_user', label: 'Field / extension worker' },
];

export const RISK_LEVEL_META: Record<
  RiskLevel,
  { label: string; short: string; description: string }
> = {
  low: {
    label: 'Low risk',
    short: 'Low',
    description: 'No strong warning pattern matched. Keep monitoring on your normal schedule.',
  },
  moderate: {
    label: 'Moderate risk',
    short: 'Moderate',
    description: 'Some warning indicators matched. A closer inspection and a follow-up are advised.',
  },
  high: {
    label: 'High risk',
    short: 'High',
    description: 'Several warning indicators matched. Inspect soon and arrange a follow-up.',
  },
  critical: {
    label: 'Critical risk',
    short: 'Critical',
    description: 'Strong warning pattern. Seek expert advice promptly and monitor daily.',
  },
};

export const GUIDANCE_PRIORITY_META: Record<GuidancePriority, { label: string }> = {
  now: { label: 'Do now' },
  soon: { label: 'Within 2-3 days' },
  monitor: { label: 'Monitor' },
  consult: { label: 'Consult an expert' },
};

export const CONFIDENCE_META: Record<
  'limited' | 'moderate' | 'good',
  { label: string; description: string }
> = {
  limited: {
    label: 'Limited evidence',
    description: 'Several context fields are missing, so treat the score as a rough prompt.',
  },
  moderate: {
    label: 'Moderate evidence',
    description: 'Enough detail for a useful early warning, but more context would sharpen it.',
  },
  good: {
    label: 'Good evidence',
    description: 'Symptoms, conditions and prior history were all recorded.',
  },
};
