import { randomUUID } from 'node:crypto';
import type {
  CreateCropRequest,
  Crop,
  CropDetail,
  CropSummary,
  UpdateCropRequest,
} from '@cropcare/shared';
import { notFound } from '../errors';
import type { AppDeps } from '../deps';
import type { Observation } from '@cropcare/shared';
import { buildTrend, toTrendSnapshot } from './trendService';

const SUMMARY_OBSERVATION_LIMIT = 500;
const DETAIL_OBSERVATION_LIMIT = 50;

export interface CropService {
  listSummaries(ownerId: string, farmId?: string): Promise<CropSummary[]>;
  getDetail(ownerId: string, cropId: string): Promise<CropDetail>;
  create(ownerId: string, input: CreateCropRequest): Promise<Crop>;
  update(ownerId: string, cropId: string, input: UpdateCropRequest): Promise<Crop>;
  remove(ownerId: string, cropId: string): Promise<{ deletedObservations: number; deletedImages: number }>;
  assertOwned(ownerId: string, cropId: string): Promise<Crop>;
}

export function createCropService(deps: AppDeps): CropService {
  const { repos, images, now } = deps;

  function summarize(
    crop: Crop,
    farmName: string,
    observations: Observation[],
  ): CropSummary {
    const trend = buildTrend(crop, observations);
    return {
      crop,
      farmName,
      observationCount: observations.length,
      latest: trend.latest,
      trend: toTrendSnapshot(trend),
    };
  }

  async function assertOwned(ownerId: string, cropId: string): Promise<Crop> {
    const crop = await repos.crops.get(cropId);
    if (!crop || crop.ownerId !== ownerId) throw notFound('Crop not found.');
    return crop;
  }

  async function deleteImagesFor(observations: Observation[]): Promise<number> {
    const paths = observations
      .map((observation) => observation.imagePath)
      .filter((path): path is string => Boolean(path));
    await Promise.all(paths.map((path) => images.delete(path)));
    return paths.length;
  }

  return {
    assertOwned,

    async listSummaries(ownerId, farmId) {
      const [crops, farms, observations] = await Promise.all([
        farmId ? repos.crops.listByFarm(ownerId, farmId) : repos.crops.listByOwner(ownerId),
        repos.farms.listByOwner(ownerId),
        farmId
          ? repos.observations.listByFarm(ownerId, farmId, SUMMARY_OBSERVATION_LIMIT)
          : repos.observations.listByOwner(ownerId, SUMMARY_OBSERVATION_LIMIT),
      ]);

      const farmNames = new Map(farms.map((farm) => [farm.id, farm.name]));
      const byCrop = new Map<string, Observation[]>();
      for (const observation of observations) {
        const list = byCrop.get(observation.cropId) ?? [];
        list.push(observation);
        byCrop.set(observation.cropId, list);
      }

      return crops.map((crop) =>
        summarize(crop, farmNames.get(crop.farmId) ?? 'Unknown farm', byCrop.get(crop.id) ?? []),
      );
    },

    async getDetail(ownerId, cropId) {
      const crop = await assertOwned(ownerId, cropId);
      const [farm, observations] = await Promise.all([
        repos.farms.get(crop.farmId),
        repos.observations.listByCrop(ownerId, cropId, DETAIL_OBSERVATION_LIMIT),
      ]);
      if (!farm || farm.ownerId !== ownerId) throw notFound('Farm not found.');

      const decorated = await Promise.all(
        observations.map(async (observation) => ({
          ...observation,
          imageUrl: observation.imagePath
            ? await images.getUrl(observation.imagePath)
            : null,
        })),
      );

      return {
        crop,
        farm,
        observations: decorated,
        trend: buildTrend(crop, observations),
      };
    },

    async create(ownerId, input) {
      const farm = await repos.farms.get(input.farmId);
      if (!farm || farm.ownerId !== ownerId) throw notFound('Farm not found.');

      const timestamp = now().toISOString();
      const crop: Crop = {
        id: randomUUID(),
        ownerId,
        farmId: farm.id,
        cropType: input.cropType,
        variety: input.variety ?? '',
        plantingDate: input.plantingDate,
        areaHectares: input.areaHectares,
        status: 'active',
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      return repos.crops.create(crop);
    },

    async update(ownerId, cropId, input) {
      await assertOwned(ownerId, cropId);
      const updated = await repos.crops.update(cropId, {
        ...input,
        updatedAt: now().toISOString(),
      });
      if (!updated) throw notFound('Crop not found.');
      return updated;
    },

    async remove(ownerId, cropId) {
      await assertOwned(ownerId, cropId);
      const observations = await repos.observations.listByCrop(ownerId, cropId, 1000);
      const deletedImages = await deleteImagesFor(observations);
      const deletedObservations = await repos.observations.deleteByCrop(ownerId, cropId);
      await repos.crops.delete(cropId);
      return { deletedObservations, deletedImages };
    },
  };
}
