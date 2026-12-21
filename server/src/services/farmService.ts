import { randomUUID } from 'node:crypto';
import type {
  CreateFarmRequest,
  Farm,
  FarmDetail,
  FarmWithStats,
  UpdateFarmRequest,
} from '@cropcare/shared';
import { notFound } from '../errors';
import type { AppDeps } from '../deps';
import type { CropService } from './cropService';

export interface FarmService {
  list(ownerId: string): Promise<FarmWithStats[]>;
  getDetail(ownerId: string, farmId: string): Promise<FarmDetail>;
  create(ownerId: string, input: CreateFarmRequest): Promise<Farm>;
  update(ownerId: string, farmId: string, input: UpdateFarmRequest): Promise<Farm>;
  remove(
    ownerId: string,
    farmId: string,
  ): Promise<{ deletedCrops: number; deletedObservations: number; deletedImages: number }>;
  assertOwned(ownerId: string, farmId: string): Promise<Farm>;
}

export function createFarmService(deps: AppDeps, crops: CropService): FarmService {
  const { repos, images, now } = deps;

  async function assertOwned(ownerId: string, farmId: string): Promise<Farm> {
    const farm = await repos.farms.get(farmId);
    if (!farm || farm.ownerId !== ownerId) throw notFound('Farm not found.');
    return farm;
  }

  return {
    assertOwned,

    async list(ownerId) {
      const [farms, cropList, observations] = await Promise.all([
        repos.farms.listByOwner(ownerId),
        repos.crops.listByOwner(ownerId),
        repos.observations.listByOwner(ownerId, 500),
      ]);

      return farms.map((farm) => {
        const farmCrops = cropList.filter((crop) => crop.farmId === farm.id);
        const latest = observations.find((observation) => observation.farmId === farm.id);
        return {
          farm,
          cropCount: farmCrops.length,
          activeCropCount: farmCrops.filter((crop) => crop.status === 'active').length,
          latestObservationAt: latest?.observedAt ?? null,
        };
      });
    },

    async getDetail(ownerId, farmId) {
      const farm = await assertOwned(ownerId, farmId);
      const summaries = await crops.listSummaries(ownerId, farmId);
      return { farm, crops: summaries };
    },

    async create(ownerId, input) {
      const timestamp = now().toISOString();
      const farm: Farm = {
        id: randomUUID(),
        ownerId,
        name: input.name,
        district: input.district,
        village: input.village ?? '',
        areaHectares: input.areaHectares,
        notes: input.notes ?? '',
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      return repos.farms.create(farm);
    },

    async update(ownerId, farmId, input) {
      await assertOwned(ownerId, farmId);
      const updated = await repos.farms.update(farmId, {
        ...input,
        updatedAt: now().toISOString(),
      });
      if (!updated) throw notFound('Farm not found.');
      return updated;
    },

    async remove(ownerId, farmId) {
      await assertOwned(ownerId, farmId);
      const observations = await repos.observations.listByFarm(ownerId, farmId, 1000);
      await Promise.all(
        observations
          .map((observation) => observation.imagePath)
          .filter((path): path is string => Boolean(path))
          .map((path) => images.delete(path)),
      );

      const deletedObservations = await repos.observations.deleteByFarm(ownerId, farmId);
      const deletedCrops = await repos.crops.deleteByFarm(ownerId, farmId);
      await repos.farms.delete(farmId);

      return {
        deletedCrops,
        deletedObservations,
        deletedImages: observations.filter((observation) => observation.imagePath).length,
      };
    },
  };
}
