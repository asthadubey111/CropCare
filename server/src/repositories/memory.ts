import type { Crop, Farm, Observation } from '@cropcare/shared';
import type {
  CropRepository,
  FarmRepository,
  ObservationRepository,
  Repositories,
  UserRecord,
  UserRepository,
} from './types';

const clone = <T>(value: T): T => structuredClone(value);

/** Serialisable view of every table, used by the file backend. */
export interface RepositoriesSnapshot {
  version: 1;
  users: UserRecord[];
  farms: Farm[];
  crops: Crop[];
  observations: Observation[];
}

export function emptySnapshot(): RepositoriesSnapshot {
  return { version: 1, users: [], farms: [], crops: [], observations: [] };
}

export interface MemoryRepositoryOptions {
  /** Snapshot restored at startup (used by the persistent file backend). */
  initial?: RepositoriesSnapshot;
  /** Called after every successful write with the full updated snapshot. */
  onChange?: (snapshot: RepositoriesSnapshot) => void | Promise<void>;
}

interface MemoryTables {
  users: Map<string, UserRecord>;
  farms: Map<string, Farm>;
  crops: Map<string, Crop>;
  observations: Map<string, Observation>;
}

function byNewest<T>(selector: (value: T) => string) {
  return (a: T, b: T) => selector(b).localeCompare(selector(a));
}

/**
 * In-process backend used for local development, demos and tests. Without an
 * `onChange` hook data is lost when the process exits; the file backend layers
 * persistence on top by restoring a snapshot and saving after every write.
 */
export function createMemoryRepositories(options: MemoryRepositoryOptions = {}): Repositories {
  const initial = options.initial ?? emptySnapshot();
  const tables: MemoryTables = {
    users: new Map(initial.users.map((row) => [row.id, clone(row)])),
    farms: new Map(initial.farms.map((row) => [row.id, clone(row)])),
    crops: new Map(initial.crops.map((row) => [row.id, clone(row)])),
    observations: new Map(initial.observations.map((row) => [row.id, clone(row)])),
  };

  function snapshot(): RepositoriesSnapshot {
    return {
      version: 1,
      users: [...tables.users.values()].map(clone),
      farms: [...tables.farms.values()].map(clone),
      crops: [...tables.crops.values()].map(clone),
      observations: [...tables.observations.values()].map(clone),
    };
  }

  async function commit(): Promise<void> {
    if (!options.onChange) return;
    await options.onChange(snapshot());
  }

  const users: UserRepository = {
    async findById(id) {
      const found = tables.users.get(id);
      return found ? clone(found) : null;
    },
    async findByEmail(email) {
      const normalized = email.toLowerCase();
      for (const user of tables.users.values()) {
        if (user.email === normalized) return clone(user);
      }
      return null;
    },
    async create(record) {
      tables.users.set(record.id, clone(record));
      await commit();
      return clone(record);
    },
    async count() {
      return tables.users.size;
    },
  };

  const farms: FarmRepository = {
    async get(id) {
      const found = tables.farms.get(id);
      return found ? clone(found) : null;
    },
    async listByOwner(ownerId) {
      return [...tables.farms.values()]
        .filter((farm) => farm.ownerId === ownerId)
        .sort(byNewest((farm) => farm.createdAt))
        .map(clone);
    },
    async create(farm) {
      tables.farms.set(farm.id, clone(farm));
      await commit();
      return clone(farm);
    },
    async update(id, patch) {
      const existing = tables.farms.get(id);
      if (!existing) return null;
      const updated: Farm = { ...existing, ...patch, id: existing.id, ownerId: existing.ownerId };
      tables.farms.set(id, updated);
      await commit();
      return clone(updated);
    },
    async delete(id) {
      if (!tables.farms.delete(id)) return;
      await commit();
    },
  };

  const crops: CropRepository = {
    async get(id) {
      const found = tables.crops.get(id);
      return found ? clone(found) : null;
    },
    async listByOwner(ownerId) {
      return [...tables.crops.values()]
        .filter((crop) => crop.ownerId === ownerId)
        .sort(byNewest((crop) => crop.createdAt))
        .map(clone);
    },
    async listByFarm(ownerId, farmId) {
      return [...tables.crops.values()]
        .filter((crop) => crop.ownerId === ownerId && crop.farmId === farmId)
        .sort(byNewest((crop) => crop.createdAt))
        .map(clone);
    },
    async create(crop) {
      tables.crops.set(crop.id, clone(crop));
      await commit();
      return clone(crop);
    },
    async update(id, patch) {
      const existing = tables.crops.get(id);
      if (!existing) return null;
      const updated: Crop = { ...existing, ...patch, id: existing.id, ownerId: existing.ownerId };
      tables.crops.set(id, updated);
      await commit();
      return clone(updated);
    },
    async delete(id) {
      if (!tables.crops.delete(id)) return;
      await commit();
    },
    async deleteByFarm(ownerId, farmId) {
      let deleted = 0;
      for (const [id, crop] of tables.crops) {
        if (crop.ownerId === ownerId && crop.farmId === farmId) {
          tables.crops.delete(id);
          deleted += 1;
        }
      }
      if (deleted > 0) await commit();
      return deleted;
    },
  };

  const observations: ObservationRepository = {
    async get(id) {
      const found = tables.observations.get(id);
      return found ? clone(found) : null;
    },
    async listByOwner(ownerId, limit) {
      return [...tables.observations.values()]
        .filter((observation) => observation.ownerId === ownerId)
        .sort(byNewest((observation) => observation.observedAt))
        .slice(0, limit)
        .map(clone);
    },
    async listByCrop(ownerId, cropId, limit) {
      return [...tables.observations.values()]
        .filter((observation) => observation.ownerId === ownerId && observation.cropId === cropId)
        .sort(byNewest((observation) => observation.observedAt))
        .slice(0, limit)
        .map(clone);
    },
    async listByFarm(ownerId, farmId, limit) {
      return [...tables.observations.values()]
        .filter((observation) => observation.ownerId === ownerId && observation.farmId === farmId)
        .sort(byNewest((observation) => observation.observedAt))
        .slice(0, limit)
        .map(clone);
    },
    async create(observation) {
      tables.observations.set(observation.id, clone(observation));
      await commit();
      return clone(observation);
    },
    async delete(id) {
      if (!tables.observations.delete(id)) return;
      await commit();
    },
    async deleteByCrop(ownerId, cropId) {
      let deleted = 0;
      for (const [id, observation] of tables.observations) {
        if (observation.ownerId === ownerId && observation.cropId === cropId) {
          tables.observations.delete(id);
          deleted += 1;
        }
      }
      if (deleted > 0) await commit();
      return deleted;
    },
    async deleteByFarm(ownerId, farmId) {
      let deleted = 0;
      for (const [id, observation] of tables.observations) {
        if (observation.ownerId === ownerId && observation.farmId === farmId) {
          tables.observations.delete(id);
          deleted += 1;
        }
      }
      if (deleted > 0) await commit();
      return deleted;
    },
  };

  return { users, farms, crops, observations };
}
