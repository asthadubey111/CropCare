import type {
  CropType,
  ObservationContext,
  Severity,
} from '@cropcare/shared';
import type { AppDeps } from '../deps';
import type { AuthService } from './authService';
import type { CropService } from './cropService';
import type { FarmService } from './farmService';
import type { ObservationService } from './observationService';

interface SeedObservation {
  daysAgo: number;
  growthStage: string;
  symptoms: Array<{ code: string; severity: Severity }>;
  context: ObservationContext;
  notes: string;
}

const TOMATO_HISTORY: SeedObservation[] = [
  {
    daysAgo: 26,
    growthStage: 'vegetative',
    symptoms: [{ code: 'leaf_yellowing', severity: 'mild' }],
    context: { irrigation: 'adequate', rainfall: 'none', soilMoisture: 'adequate', pestSighted: false },
    notes: 'Lower leaves pale after a dry spell. No spots seen yet.',
  },
  {
    daysAgo: 19,
    growthStage: 'flowering',
    symptoms: [
      { code: 'brown_leaf_spots', severity: 'moderate' },
      { code: 'leaf_yellowing', severity: 'mild' },
    ],
    context: { irrigation: 'irregular', rainfall: 'heavy', soilMoisture: 'waterlogged', pestSighted: false },
    notes: 'Spots spreading after three days of rain. Lower row is wettest.',
  },
  {
    daysAgo: 12,
    growthStage: 'fruiting',
    symptoms: [
      { code: 'brown_leaf_spots', severity: 'severe' },
      { code: 'grey_mould', severity: 'moderate' },
    ],
    context: { irrigation: 'irregular', rainfall: 'heavy', soilMoisture: 'waterlogged', pestSighted: false },
    notes: 'Grey growth on leaf undersides in the shaded row. Two plants with stem marks.',
  },
  {
    daysAgo: 6,
    growthStage: 'fruiting',
    symptoms: [
      { code: 'brown_leaf_spots', severity: 'moderate' },
      { code: 'leaf_yellowing', severity: 'moderate' },
    ],
    context: { irrigation: 'adequate', rainfall: 'light', soilMoisture: 'adequate', pestSighted: false },
    notes: 'Drainage channel cleared. Spots still present on older leaves only.',
  },
  {
    daysAgo: 1,
    growthStage: 'fruiting',
    symptoms: [
      { code: 'brown_leaf_spots', severity: 'mild' },
      { code: 'leaf_yellowing', severity: 'moderate' },
      { code: 'whitefly', severity: 'moderate' },
    ],
    context: { irrigation: 'adequate', rainfall: 'none', soilMoisture: 'adequate', pestSighted: true },
    notes: 'New growth looks better. Whiteflies on the underside of several leaves.',
  },
];

const RICE_HISTORY: SeedObservation[] = [
  {
    daysAgo: 18,
    growthStage: 'tillering',
    symptoms: [{ code: 'yellow_leaf_tips', severity: 'mild' }],
    context: { irrigation: 'adequate', rainfall: 'none', soilMoisture: 'adequate', pestSighted: false },
    notes: 'A few tips yellow at the field edge. Water level looks normal.',
  },
  {
    daysAgo: 9,
    growthStage: 'tillering',
    symptoms: [
      { code: 'spindle_lesions', severity: 'moderate' },
      { code: 'yellow_leaf_tips', severity: 'mild' },
    ],
    context: { irrigation: 'irregular', rainfall: 'heavy', soilMoisture: 'waterlogged', pestSighted: false },
    notes: 'Diamond-shaped lesions on lower leaves after heavy rain.',
  },
  {
    daysAgo: 2,
    growthStage: 'stem_elongation',
    symptoms: [
      { code: 'spindle_lesions', severity: 'moderate' },
      { code: 'brown_spots', severity: 'mild' },
    ],
    context: { irrigation: 'adequate', rainfall: 'light', soilMoisture: 'adequate', pestSighted: false },
    notes: 'Lesions limited to lower leaves. No new spread this week.',
  },
];

const MAIZE_HISTORY: SeedObservation[] = [
  {
    daysAgo: 14,
    growthStage: 'vegetative',
    symptoms: [{ code: 'whorl_damage', severity: 'moderate' }],
    context: { irrigation: 'adequate', rainfall: 'none', soilMoisture: 'adequate', pestSighted: true },
    notes: 'Ragged holes and frass in three whorls near the eastern edge.',
  },
  {
    daysAgo: 3,
    growthStage: 'vegetative',
    symptoms: [
      { code: 'whorl_damage', severity: 'mild' },
      { code: 'pale_leaf_streaks', severity: 'mild' },
    ],
    context: { irrigation: 'adequate', rainfall: 'light', soilMoisture: 'adequate', pestSighted: true },
    notes: 'Fewer larvae after hand removal. Some pale streaks remain on older leaves.',
  },
];

export interface SeedService {
  seedDemo(): Promise<{ created: boolean; email: string }>;
}

export function createSeedService(
  { config, repos, logger, now }: AppDeps,
  services: {
    auth: AuthService;
    farms: FarmService;
    crops: CropService;
    observations: ObservationService;
  },
): SeedService {
  const isoDaysAgo = (days: number): string =>
    new Date(now().getTime() - days * 86_400_000).toISOString();
  const dateDaysAgo = (days: number): string => isoDaysAgo(days).slice(0, 10);

  async function seedHistory(
    ownerId: string,
    cropId: string,
    history: SeedObservation[],
  ): Promise<void> {
    for (const entry of history) {
      await services.observations.create(ownerId, {
        cropId,
        observedAt: isoDaysAgo(entry.daysAgo),
        growthStage: entry.growthStage,
        symptoms: entry.symptoms,
        context: entry.context,
        notes: entry.notes,
      });
    }
  }

  async function createCrop(
    ownerId: string,
    input: {
      farmId: string;
      cropType: CropType;
      variety: string;
      plantingDaysAgo: number;
      areaHectares: number;
      history: SeedObservation[];
    },
  ): Promise<void> {
    const crop = await services.crops.create(ownerId, {
      farmId: input.farmId,
      cropType: input.cropType,
      variety: input.variety,
      plantingDate: dateDaysAgo(input.plantingDaysAgo),
      areaHectares: input.areaHectares,
    });
    await seedHistory(ownerId, crop.id, input.history);
  }

  return {
    async seedDemo() {
      if (!config.seedDemo) return { created: false, email: config.demoEmail };

      const existing = await repos.users.findByEmail(config.demoEmail);
      if (existing) {
        return { created: false, email: config.demoEmail };
      }

      const { user } = await services.auth.register({
        email: config.demoEmail,
        password: config.demoPassword,
        displayName: 'Demo Farmer',
        role: 'farmer',
      });

      const riverside = await services.farms.create(user.id, {
        name: 'Kuttanad Riverside Plot',
        district: 'Alappuzha',
        village: 'Ramankary',
        areaHectares: 1.2,
        notes: 'Low-lying plot; drainage channel runs along the western edge.',
      });

      const hillside = await services.farms.create(user.id, {
        name: 'Mundakayam Hillside',
        district: 'Kottayam',
        village: 'Mundakayam',
        areaHectares: 0.8,
        notes: 'Sloping plot with maize rotated after vegetables.',
      });

      await createCrop(user.id, {
        farmId: riverside.id,
        cropType: 'tomato',
        variety: 'VA-3',
        plantingDaysAgo: 40,
        areaHectares: 0.35,
        history: TOMATO_HISTORY,
      });

      await createCrop(user.id, {
        farmId: riverside.id,
        cropType: 'rice',
        variety: 'Jyothi',
        plantingDaysAgo: 55,
        areaHectares: 0.6,
        history: RICE_HISTORY,
      });

      await createCrop(user.id, {
        farmId: hillside.id,
        cropType: 'maize',
        variety: 'Hybrid CO-6',
        plantingDaysAgo: 32,
        areaHectares: 0.5,
        history: MAIZE_HISTORY,
      });

      logger.info('demo data seeded', { email: user.email });
      return { created: true, email: user.email };
    },
  };
}
