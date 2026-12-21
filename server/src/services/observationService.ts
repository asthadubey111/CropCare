import { randomUUID } from 'node:crypto';
import { cropDefinition } from '@cropcare/shared';
import type { CreateObservationRequest, Observation } from '@cropcare/shared';
import { badRequest, notFound, validationError } from '../errors';
import type { AppDeps } from '../deps';
import type { ImageStore } from '../storage/types';

export async function decorateObservation(
  images: ImageStore,
  observation: Observation,
): Promise<Observation> {
  return {
    ...observation,
    imageUrl: observation.imagePath ? await images.getUrl(observation.imagePath) : null,
  };
}

export interface ObservationService {
  create(ownerId: string, input: CreateObservationRequest): Promise<Observation>;
  list(ownerId: string, options?: { cropId?: string; limit?: number }): Promise<Observation[]>;
  get(ownerId: string, observationId: string): Promise<Observation>;
  remove(ownerId: string, observationId: string): Promise<{ deletedImages: number }>;
}

export function createObservationService(deps: AppDeps): ObservationService {
  const { repos, riskEngine, images, now } = deps;

  async function assertOwned(ownerId: string, observationId: string): Promise<Observation> {
    const observation = await repos.observations.get(observationId);
    if (!observation || observation.ownerId !== ownerId) {
      throw notFound('Observation not found.');
    }
    return observation;
  }

  function assertImageOwnership(ownerId: string, imagePath: string | null): void {
    if (!imagePath) return;
    const belongsToOwner =
      imagePath.startsWith(`${ownerId}/`) || imagePath.startsWith(`crop-images/${ownerId}/`);
    if (!belongsToOwner) {
      throw badRequest('The selected image does not belong to this account.');
    }
  }

  return {
    async create(ownerId, input) {
      const crop = await repos.crops.get(input.cropId);
      if (!crop || crop.ownerId !== ownerId) throw notFound('Crop not found.');

      const farm = await repos.farms.get(crop.farmId);
      if (!farm || farm.ownerId !== ownerId) throw notFound('Crop not found.');

      const definition = cropDefinition(crop.cropType);
      if (!definition.stages.some((stage) => stage.value === input.growthStage)) {
        throw validationError(
          `"${input.growthStage}" is not a valid growth stage for ${definition.label.toLowerCase()}.`,
        );
      }

      const allowedCodes = new Set(definition.symptoms.map((symptom) => symptom.code));
      const unknown = input.symptoms.filter((symptom) => !allowedCodes.has(symptom.code));
      if (unknown.length > 0) {
        throw validationError(
          `Unknown symptom code(s) for ${definition.label.toLowerCase()}: ${unknown
            .map((symptom) => symptom.code)
            .join(', ')}.`,
        );
      }

      const observedAtMs = Date.parse(input.observedAt);
      if (observedAtMs > now().getTime() + 5 * 60 * 1000) {
        throw validationError('Observation time cannot be in the future.');
      }
      if (observedAtMs < Date.parse('2000-01-01T00:00:00Z')) {
        throw validationError('Observation time looks incorrect.');
      }

      assertImageOwnership(ownerId, input.imagePath ?? null);

      const history = await repos.observations.listByCrop(ownerId, crop.id, 5);
      const assessment = riskEngine.assess({
        cropType: crop.cropType,
        growthStage: input.growthStage,
        symptoms: input.symptoms,
        context: input.context,
        history: history.map((item) => ({
          score: item.assessment.score,
          level: item.assessment.level,
          observedAt: item.observedAt,
        })),
      });

      const observation: Observation = {
        id: randomUUID(),
        ownerId,
        farmId: crop.farmId,
        cropId: crop.id,
        cropType: crop.cropType,
        observedAt: new Date(observedAtMs).toISOString(),
        growthStage: input.growthStage,
        symptoms: input.symptoms,
        context: input.context,
        notes: input.notes ?? '',
        imagePath: input.imagePath ?? null,
        assessment,
        createdAt: now().toISOString(),
      };

      await repos.observations.create(observation);
      return decorateObservation(images, observation);
    },

    async list(ownerId, options = {}) {
      const limit = Math.min(Math.max(options.limit ?? 50, 1), 100);
      const observations = options.cropId
        ? await repos.observations.listByCrop(ownerId, options.cropId, limit)
        : await repos.observations.listByOwner(ownerId, limit);
      return Promise.all(observations.map((observation) => decorateObservation(images, observation)));
    },

    async get(ownerId, observationId) {
      const observation = await assertOwned(ownerId, observationId);
      return decorateObservation(images, observation);
    },

    async remove(ownerId, observationId) {
      const observation = await assertOwned(ownerId, observationId);
      let deletedImages = 0;
      if (observation.imagePath) {
        await images.delete(observation.imagePath);
        deletedImages = 1;
      }
      await repos.observations.delete(observationId);
      return { deletedImages };
    },
  };
}
