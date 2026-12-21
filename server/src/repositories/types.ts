import type { Crop, Farm, Observation, User } from '@cropcare/shared';

/** Persisted user row: never leaves the data layer with the password hash attached. */
export interface UserRecord extends User {
  passwordHash: string;
}

export interface UserRepository {
  findById(id: string): Promise<UserRecord | null>;
  findByEmail(email: string): Promise<UserRecord | null>;
  create(record: UserRecord): Promise<UserRecord>;
  count(): Promise<number>;
}

export interface FarmRepository {
  get(id: string): Promise<Farm | null>;
  listByOwner(ownerId: string): Promise<Farm[]>;
  create(farm: Farm): Promise<Farm>;
  update(id: string, patch: Partial<Omit<Farm, 'id' | 'ownerId'>>): Promise<Farm | null>;
  delete(id: string): Promise<void>;
}

export interface CropRepository {
  get(id: string): Promise<Crop | null>;
  listByOwner(ownerId: string): Promise<Crop[]>;
  listByFarm(ownerId: string, farmId: string): Promise<Crop[]>;
  create(crop: Crop): Promise<Crop>;
  update(id: string, patch: Partial<Omit<Crop, 'id' | 'ownerId'>>): Promise<Crop | null>;
  delete(id: string): Promise<void>;
  deleteByFarm(ownerId: string, farmId: string): Promise<number>;
}

export interface ObservationRepository {
  get(id: string): Promise<Observation | null>;
  /** Newest first. */
  listByOwner(ownerId: string, limit: number): Promise<Observation[]>;
  /** Newest first. */
  listByCrop(ownerId: string, cropId: string, limit: number): Promise<Observation[]>;
  /** Newest first. */
  listByFarm(ownerId: string, farmId: string, limit: number): Promise<Observation[]>;
  create(observation: Observation): Promise<Observation>;
  delete(id: string): Promise<void>;
  deleteByCrop(ownerId: string, cropId: string): Promise<number>;
  deleteByFarm(ownerId: string, farmId: string): Promise<number>;
}

export interface Repositories {
  users: UserRepository;
  farms: FarmRepository;
  crops: CropRepository;
  observations: ObservationRepository;
}
