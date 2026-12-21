import { Firestore } from '@google-cloud/firestore';
import type { DocumentReference } from '@google-cloud/firestore';
import type { Crop, Farm, Observation, RiskAssessment, SymptomSelection } from '@cropcare/shared';
import type {
  CropRepository,
  FarmRepository,
  ObservationRepository,
  Repositories,
  UserRecord,
  UserRepository,
} from './types';

type Data = Record<string, unknown>;

const text = (data: Data, key: string, fallback = ''): string =>
  typeof data[key] === 'string' ? (data[key] as string) : fallback;

const optionalText = (data: Data, key: string): string | null =>
  typeof data[key] === 'string' ? (data[key] as string) : null;

const number = (data: Data, key: string, fallback = 0): number =>
  typeof data[key] === 'number' ? (data[key] as number) : fallback;

const boolean = (data: Data, key: string, fallback = false): boolean =>
  typeof data[key] === 'boolean' ? (data[key] as boolean) : fallback;

function withoutId<T extends { id: string }>(record: T): Omit<T, 'id'> {
  const { id: _id, ...rest } = record;
  return rest;
}

function toUser(id: string, data: Data): UserRecord {
  return {
    id,
    email: text(data, 'email'),
    displayName: text(data, 'displayName'),
    role: (text(data, 'role', 'farmer') as UserRecord['role']) ?? 'farmer',
    createdAt: text(data, 'createdAt'),
    passwordHash: text(data, 'passwordHash'),
  };
}

function toFarm(id: string, data: Data): Farm {
  return {
    id,
    ownerId: text(data, 'ownerId'),
    name: text(data, 'name'),
    district: text(data, 'district'),
    village: text(data, 'village'),
    areaHectares: number(data, 'areaHectares'),
    notes: text(data, 'notes'),
    createdAt: text(data, 'createdAt'),
    updatedAt: text(data, 'updatedAt'),
  };
}

function toCrop(id: string, data: Data): Crop {
  return {
    id,
    ownerId: text(data, 'ownerId'),
    farmId: text(data, 'farmId'),
    cropType: text(data, 'cropType', 'other') as Crop['cropType'],
    variety: text(data, 'variety'),
    plantingDate: text(data, 'plantingDate'),
    areaHectares: number(data, 'areaHectares'),
    status: (text(data, 'status', 'active') as Crop['status']) ?? 'active',
    createdAt: text(data, 'createdAt'),
    updatedAt: text(data, 'updatedAt'),
  };
}

function toObservation(id: string, data: Data): Observation {
  const rawContext = (data.context ?? {}) as Data;
  return {
    id,
    ownerId: text(data, 'ownerId'),
    farmId: text(data, 'farmId'),
    cropId: text(data, 'cropId'),
    cropType: text(data, 'cropType', 'other') as Observation['cropType'],
    observedAt: text(data, 'observedAt'),
    growthStage: text(data, 'growthStage'),
    symptoms: Array.isArray(data.symptoms) ? (data.symptoms as SymptomSelection[]) : [],
    context: {
      irrigation: (text(rawContext, 'irrigation', 'unknown') as Observation['context']['irrigation']) ?? 'unknown',
      rainfall: (text(rawContext, 'rainfall', 'unknown') as Observation['context']['rainfall']) ?? 'unknown',
      soilMoisture: (text(rawContext, 'soilMoisture', 'unknown') as Observation['context']['soilMoisture']) ?? 'unknown',
      pestSighted: boolean(rawContext, 'pestSighted'),
    },
    notes: text(data, 'notes'),
    imagePath: optionalText(data, 'imagePath'),
    assessment: data.assessment as RiskAssessment,
    createdAt: text(data, 'createdAt'),
  };
}

/**
 * Firestore data access. Documents are mapped explicitly so schema drift is
 * visible in one place instead of leaking into services or routes.
 */
export function createFirestoreRepositories(options: {
  projectId?: string;
  databaseId?: string;
}): Repositories {
  const db = new Firestore({
    ...(options.projectId ? { projectId: options.projectId } : {}),
    ...(options.databaseId ? { databaseId: options.databaseId } : {}),
  });

  const usersCollection = db.collection('users');
  const farmsCollection = db.collection('farms');
  const cropsCollection = db.collection('crops');
  const observationsCollection = db.collection('observations');

  const users: UserRepository = {
    async findById(id) {
      const snapshot = await usersCollection.doc(id).get();
      return snapshot.exists ? toUser(snapshot.id, snapshot.data() as Data) : null;
    },
    async findByEmail(email) {
      const snapshot = await usersCollection.where('email', '==', email.toLowerCase()).limit(1).get();
      const doc = snapshot.docs[0];
      return doc ? toUser(doc.id, doc.data() as Data) : null;
    },
    async create(record) {
      await usersCollection.doc(record.id).set(withoutId(record));
      return record;
    },
    async count() {
      const snapshot = await usersCollection.count().get();
      return snapshot.data().count;
    },
  };

  const farms: FarmRepository = {
    async get(id) {
      const snapshot = await farmsCollection.doc(id).get();
      return snapshot.exists ? toFarm(snapshot.id, snapshot.data() as Data) : null;
    },
    async listByOwner(ownerId) {
      const snapshot = await farmsCollection
        .where('ownerId', '==', ownerId)
        .orderBy('createdAt', 'desc')
        .get();
      return snapshot.docs.map((doc) => toFarm(doc.id, doc.data() as Data));
    },
    async create(farm) {
      await farmsCollection.doc(farm.id).set(withoutId(farm));
      return farm;
    },
    async update(id, patch) {
      const ref = farmsCollection.doc(id);
      await ref.set(patch, { merge: true });
      const snapshot = await ref.get();
      return snapshot.exists ? toFarm(snapshot.id, snapshot.data() as Data) : null;
    },
    async delete(id) {
      await farmsCollection.doc(id).delete();
    },
  };

  const crops: CropRepository = {
    async get(id) {
      const snapshot = await cropsCollection.doc(id).get();
      return snapshot.exists ? toCrop(snapshot.id, snapshot.data() as Data) : null;
    },
    async listByOwner(ownerId) {
      const snapshot = await cropsCollection
        .where('ownerId', '==', ownerId)
        .orderBy('createdAt', 'desc')
        .get();
      return snapshot.docs.map((doc) => toCrop(doc.id, doc.data() as Data));
    },
    async listByFarm(ownerId, farmId) {
      const snapshot = await cropsCollection
        .where('ownerId', '==', ownerId)
        .where('farmId', '==', farmId)
        .orderBy('createdAt', 'desc')
        .get();
      return snapshot.docs.map((doc) => toCrop(doc.id, doc.data() as Data));
    },
    async create(crop) {
      await cropsCollection.doc(crop.id).set(withoutId(crop));
      return crop;
    },
    async update(id, patch) {
      const ref = cropsCollection.doc(id);
      await ref.set(patch, { merge: true });
      const snapshot = await ref.get();
      return snapshot.exists ? toCrop(snapshot.id, snapshot.data() as Data) : null;
    },
    async delete(id) {
      await cropsCollection.doc(id).delete();
    },
    async deleteByFarm(ownerId, farmId) {
      const snapshot = await cropsCollection
        .where('ownerId', '==', ownerId)
        .where('farmId', '==', farmId)
        .get();
      return deleteDocuments(db, snapshot.docs.map((doc) => doc.ref));
    },
  };

  const observations: ObservationRepository = {
    async get(id) {
      const snapshot = await observationsCollection.doc(id).get();
      return snapshot.exists ? toObservation(snapshot.id, snapshot.data() as Data) : null;
    },
    async listByOwner(ownerId, limit) {
      const snapshot = await observationsCollection
        .where('ownerId', '==', ownerId)
        .orderBy('observedAt', 'desc')
        .limit(limit)
        .get();
      return snapshot.docs.map((doc) => toObservation(doc.id, doc.data() as Data));
    },
    async listByCrop(ownerId, cropId, limit) {
      const snapshot = await observationsCollection
        .where('ownerId', '==', ownerId)
        .where('cropId', '==', cropId)
        .orderBy('observedAt', 'desc')
        .limit(limit)
        .get();
      return snapshot.docs.map((doc) => toObservation(doc.id, doc.data() as Data));
    },
    async listByFarm(ownerId, farmId, limit) {
      const snapshot = await observationsCollection
        .where('ownerId', '==', ownerId)
        .where('farmId', '==', farmId)
        .orderBy('observedAt', 'desc')
        .limit(limit)
        .get();
      return snapshot.docs.map((doc) => toObservation(doc.id, doc.data() as Data));
    },
    async create(observation) {
      const { imageUrl: _imageUrl, ...persisted } = observation;
      await observationsCollection.doc(observation.id).set(withoutId(persisted));
      return observation;
    },
    async delete(id) {
      await observationsCollection.doc(id).delete();
    },
    async deleteByCrop(ownerId, cropId) {
      const snapshot = await observationsCollection
        .where('ownerId', '==', ownerId)
        .where('cropId', '==', cropId)
        .get();
      return deleteDocuments(db, snapshot.docs.map((doc) => doc.ref));
    },
    async deleteByFarm(ownerId, farmId) {
      const snapshot = await observationsCollection
        .where('ownerId', '==', ownerId)
        .where('farmId', '==', farmId)
        .get();
      return deleteDocuments(db, snapshot.docs.map((doc) => doc.ref));
    },
  };

  return { users, farms, crops, observations };

  // `persisted` keeps the repository write shape explicit and drops read-only fields.
  function deleteDocuments(_db: Firestore, refs: DocumentReference[]): Promise<number> {
    return (async () => {
      let deleted = 0;
      for (let index = 0; index < refs.length; index += 400) {
        const batch = _db.batch();
        const chunk = refs.slice(index, index + 400);
        for (const ref of chunk) batch.delete(ref);
        await batch.commit();
        deleted += chunk.length;
      }
      return deleted;
    })();
  }
}
