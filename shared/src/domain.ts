/**
 * Domain contracts shared by the API and the web client.
 *
 * The API persists these shapes in Firestore (or the in-memory store) and the
 * client renders them directly, so changes here are breaking changes for both.
 */

export const CROP_TYPES = ['tomato', 'rice', 'maize', 'other'] as const;
export type CropType = (typeof CROP_TYPES)[number];

export const SEVERITIES = ['mild', 'moderate', 'severe'] as const;
export type Severity = (typeof SEVERITIES)[number];

export const RISK_LEVELS = ['low', 'moderate', 'high', 'critical'] as const;
export type RiskLevel = (typeof RISK_LEVELS)[number];

export const CONFIDENCES = ['limited', 'moderate', 'good'] as const;
export type Confidence = (typeof CONFIDENCES)[number];

export const GUIDANCE_PRIORITIES = ['now', 'soon', 'monitor', 'consult'] as const;
export type GuidancePriority = (typeof GUIDANCE_PRIORITIES)[number];

export const INDICATOR_KINDS = ['symptom', 'combination', 'context', 'trend'] as const;
export type IndicatorKind = (typeof INDICATOR_KINDS)[number];

export const IRRIGATION_STATUSES = ['adequate', 'irregular', 'unknown'] as const;
export type IrrigationStatus = (typeof IRRIGATION_STATUSES)[number];

export const RAINFALL_AMOUNTS = ['none', 'light', 'heavy', 'unknown'] as const;
export type RainfallAmount = (typeof RAINFALL_AMOUNTS)[number];

export const SOIL_MOISTURE_LEVELS = ['dry', 'adequate', 'waterlogged', 'unknown'] as const;
export type SoilMoisture = (typeof SOIL_MOISTURE_LEVELS)[number];

export const USER_ROLES = ['farmer', 'student', 'field_user'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const CROP_STATUSES = ['active', 'harvested', 'archived'] as const;
export type CropStatus = (typeof CROP_STATUSES)[number];

/** ISO-8601 timestamps are used for every stored date-time. */
export type IsoDateTime = string;
/** Calendar dates use `YYYY-MM-DD`. */
export type IsoDate = string;

export interface User {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  createdAt: IsoDateTime;
}

export interface Farm {
  id: string;
  ownerId: string;
  name: string;
  district: string;
  village: string;
  areaHectares: number;
  notes: string;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

export interface Crop {
  id: string;
  ownerId: string;
  farmId: string;
  cropType: CropType;
  variety: string;
  plantingDate: IsoDate;
  areaHectares: number;
  status: CropStatus;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

export interface ObservationContext {
  irrigation: IrrigationStatus;
  rainfall: RainfallAmount;
  soilMoisture: SoilMoisture;
  pestSighted: boolean;
}

export interface SymptomSelection {
  code: string;
  severity: Severity;
}

/**
 * One explainable contribution to an assessment. `contribution` is the number
 * of risk points (0-100 scale) this rule added, and the sum of all
 * contributions equals the assessment score.
 */
export interface RiskIndicator {
  ruleId: string;
  label: string;
  kind: IndicatorKind;
  weight: number;
  contribution: number;
  evidence: string;
  explanation: string;
}

export interface GuidanceItem {
  id: string;
  priority: GuidancePriority;
  text: string;
}

export interface RiskAssessment {
  score: number;
  level: RiskLevel;
  headline: string;
  summary: string;
  indicators: RiskIndicator[];
  guidance: GuidanceItem[];
  dataGaps: string[];
  confidence: Confidence;
  ruleSetId: string;
  ruleSetVersion: string;
  evaluatedAt: IsoDateTime;
  disclosure: string;
}

export interface Observation {
  id: string;
  ownerId: string;
  farmId: string;
  cropId: string;
  cropType: CropType;
  observedAt: IsoDateTime;
  growthStage: string;
  symptoms: SymptomSelection[];
  context: ObservationContext;
  notes: string;
  imagePath: string | null;
  /** Resolved at read time, never persisted. */
  imageUrl?: string | null;
  assessment: RiskAssessment;
  createdAt: IsoDateTime;
}

export const TREND_DIRECTIONS = ['improving', 'stable', 'worsening', 'insufficient_data'] as const;
export type TrendDirection = (typeof TREND_DIRECTIONS)[number];

export interface TrendPoint {
  observedAt: IsoDateTime;
  score: number;
  level: RiskLevel;
}

export interface SymptomFrequency {
  code: string;
  label: string;
  occurrences: number;
  severeCount: number;
}

export interface IndicatorFrequency {
  ruleId: string;
  label: string;
  occurrences: number;
}

export interface TrendSummary {
  cropId: string;
  cropType: CropType;
  observationCount: number;
  spanDays: number;
  latest: TrendPoint | null;
  earliest: TrendPoint | null;
  averageScore: number | null;
  direction: TrendDirection;
  /** Change in average score between the earlier and later halves of the series. */
  delta: number | null;
  series: TrendPoint[];
  symptomFrequency: SymptomFrequency[];
  topIndicators: IndicatorFrequency[];
  narrative: string;
  generatedAt: IsoDateTime;
}

/** Compact trend used in lists and dashboard cards. */
export interface TrendSnapshot {
  direction: TrendDirection;
  averageScore: number | null;
  delta: number | null;
  series: TrendPoint[];
}

export interface CropSummary {
  crop: Crop;
  farmName: string;
  observationCount: number;
  latest: TrendPoint | null;
  trend: TrendSnapshot;
}

export interface CropDetail {
  crop: Crop;
  farm: Farm;
  observations: Observation[];
  trend: TrendSummary;
}

export interface FarmWithStats {
  farm: Farm;
  cropCount: number;
  activeCropCount: number;
  latestObservationAt: IsoDateTime | null;
}

export interface FarmDetail {
  farm: Farm;
  crops: CropSummary[];
}

export const DASHBOARD_STAT_KEYS = [
  'farms',
  'activeCrops',
  'observations7d',
  'cropsNeedingAttention',
] as const;
export type DashboardStatKey = (typeof DASHBOARD_STAT_KEYS)[number];

export interface DashboardSummary {
  stats: Record<DashboardStatKey, number>;
  crops: CropSummary[];
  priorityCrops: CropSummary[];
  recentObservations: Observation[];
  latestObservationAt: IsoDateTime | null;
}

export const DISCLAIMER =
  'CropCare Insight provides preliminary, rule-based decision support. It does not ' +
  'diagnose pests, diseases or nutrient disorders and does not replace inspection ' +
  'by a qualified agriculture professional.';
