import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { Express } from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AppConfig } from './config';
import type { AppDeps } from './deps';
import { createSilentLogger } from './logger';
import { createMemoryRepositories } from './repositories/memory';
import { LocalImageStore } from './storage/local';
import { buildRiskEngine } from './risk';
import { createTokenService } from './auth/tokens';
import { createServices } from './services';
import { createApp } from './app';

const PNG_1X1 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

let app: Express;
let workDir: string;
let tokenA = '';
let tokenB = '';
let farmId = '';
let cropId = '';
let observationId = '';

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

beforeAll(async () => {
  workDir = await mkdtemp(path.join(os.tmpdir(), 'cropcare-test-'));

  const config: AppConfig = {
    nodeEnv: 'test',
    isProduction: false,
    port: 0,
    dataBackend: 'memory',
    storageBackend: 'local',
    jwtSecret: 'test-secret-that-is-long-enough-for-hs256-signing',
    jwtTtlHours: 1,
    corsOrigins: ['http://localhost:5173'],
    dataFile: path.join(workDir, 'cropcare-data.json'),
    uploadDir: path.join(workDir, 'uploads'),
    maxUploadBytes: 5 * 1024 * 1024,
    clientDist: path.join(workDir, 'client-dist'),
    serveClient: false,
    seedDemo: false,
    demoEmail: 'demo@cropcare.local',
    demoPassword: 'demo12345',
    logLevel: 'error',
  };

  const deps: AppDeps = {
    config,
    logger: createSilentLogger(),
    repos: createMemoryRepositories(),
    images: new LocalImageStore(config.uploadDir),
    riskEngine: buildRiskEngine(),
    tokens: createTokenService(config.jwtSecret, config.jwtTtlHours),
    now: () => new Date(),
  };

  app = createApp(deps, createServices(deps));

  const register = async (email: string, displayName: string) => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ email, password: 'strong-password-1', displayName });
    expect(response.status).toBe(201);
    return response.body.token as string;
  };

  tokenA = await register('farmer.a@example.com', 'Farmer A');
  tokenB = await register('farmer.b@example.com', 'Farmer B');
});

afterAll(async () => {
  await rm(workDir, { recursive: true, force: true });
});

describe('CropCare Insight API', () => {
  it('reports health without authentication', async () => {
    const response = await request(app).get('/api/health');
    expect(response.status).toBe(200);
    expect(response.body.status).toBe('ok');
    expect(response.body.dataBackend).toBe('memory');
    expect(response.body.riskEngineVersion).toContain('tomato@1.0.0');
  });

  it('rejects invalid registration payloads with field details', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ email: 'not-an-email', password: 'short', displayName: '' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(Array.isArray(response.body.error.details)).toBe(true);
  });

  it('requires a bearer token for protected routes', async () => {
    const response = await request(app).get('/api/farms');
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });

  it('returns the signed-in user', async () => {
    const response = await request(app).get('/api/auth/me').set(auth(tokenA));
    expect(response.status).toBe(200);
    expect(response.body.user.email).toBe('farmer.a@example.com');
    expect(response.body.user.passwordHash).toBeUndefined();
  });

  it('creates a farm', async () => {
    const response = await request(app)
      .post('/api/farms')
      .set(auth(tokenA))
      .send({
        name: 'Riverside Plot',
        district: 'Alappuzha',
        village: 'Ramankary',
        areaHectares: 1.2,
        notes: 'Low-lying field.',
      });

    expect(response.status).toBe(201);
    expect(response.body.farm.name).toBe('Riverside Plot');
    farmId = response.body.farm.id;
  });

  it('creates a tomato crop on that farm', async () => {
    const response = await request(app)
      .post('/api/crops')
      .set(auth(tokenA))
      .send({
        farmId,
        cropType: 'tomato',
        variety: 'VA-3',
        plantingDate: '2026-09-01',
        areaHectares: 0.35,
      });

    expect(response.status).toBe(201);
    expect(response.body.crop.cropType).toBe('tomato');
    cropId = response.body.crop.id;
  });

  it('rejects a growth stage that does not belong to the crop', async () => {
    const response = await request(app)
      .post('/api/observations')
      .set(auth(tokenA))
      .send({
        cropId,
        observedAt: new Date().toISOString(),
        growthStage: 'tillering',
        symptoms: [{ code: 'brown_leaf_spots', severity: 'moderate' }],
        context: {
          irrigation: 'adequate',
          rainfall: 'none',
          soilMoisture: 'adequate',
          pestSighted: false,
        },
      });

    expect(response.status).toBe(400);
    expect(response.body.error.message).toContain('growth stage');
  });

  it('rejects symptoms from another crop', async () => {
    const response = await request(app)
      .post('/api/observations')
      .set(auth(tokenA))
      .send({
        cropId,
        observedAt: new Date().toISOString(),
        growthStage: 'flowering',
        symptoms: [{ code: 'deadheart', severity: 'moderate' }],
        context: {
          irrigation: 'adequate',
          rainfall: 'none',
          soilMoisture: 'adequate',
          pestSighted: false,
        },
      });

    expect(response.status).toBe(400);
    expect(response.body.error.message).toContain('deadheart');
  });

  it('creates an observation with an explainable assessment', async () => {
    const response = await request(app)
      .post('/api/observations')
      .set(auth(tokenA))
      .send({
        cropId,
        observedAt: new Date().toISOString(),
        growthStage: 'fruiting',
        symptoms: [
          { code: 'brown_leaf_spots', severity: 'severe' },
          { code: 'leaf_yellowing', severity: 'moderate' },
        ],
        context: {
          irrigation: 'irregular',
          rainfall: 'heavy',
          soilMoisture: 'waterlogged',
          pestSighted: false,
        },
        notes: 'Spots spreading after three days of rain.',
      });

    expect(response.status).toBe(201);
    const observation = response.body.observation;
    observationId = observation.id;

    expect(observation.assessment.level).toBe('critical');
    expect(observation.assessment.indicators.length).toBeGreaterThan(2);
    expect(observation.assessment.indicators[0].evidence).toContain('Brown or dark leaf spots');
    expect(observation.assessment.guidance.some((item: { priority: string }) => item.priority === 'consult')).toBe(true);
    expect(observation.assessment.disclosure).toContain('does not');
    expect(observation.assessment.indicators.reduce(
      (sum: number, item: { contribution: number }) => sum + item.contribution,
      0,
    )).toBe(observation.assessment.score);
  });

  it('returns crop detail with a trend summary', async () => {
    const response = await request(app).get(`/api/crops/${cropId}`).set(auth(tokenA));
    expect(response.status).toBe(200);
    expect(response.body.crop.id).toBe(cropId);
    expect(response.body.observations).toHaveLength(1);
    expect(response.body.trend.latest.score).toBe(response.body.observations[0].assessment.score);
    expect(response.body.trend.narrative).toContain('Only one observation');
  });

  it('summarises the dashboard for the owner', async () => {
    const response = await request(app).get('/api/dashboard').set(auth(tokenA));
    expect(response.status).toBe(200);
    expect(response.body.stats.farms).toBe(1);
    expect(response.body.stats.activeCrops).toBe(1);
    expect(response.body.stats.observations7d).toBe(1);
    expect(response.body.stats.cropsNeedingAttention).toBe(1);
    expect(response.body.recentObservations).toHaveLength(1);
  });

  it('does not expose another user’s farm, crop or observation', async () => {
    const farm = await request(app).get(`/api/farms/${farmId}`).set(auth(tokenB));
    const crop = await request(app).get(`/api/crops/${cropId}`).set(auth(tokenB));
    const observation = await request(app)
      .get(`/api/observations/${observationId}`)
      .set(auth(tokenB));
    const list = await request(app).get('/api/observations').set(auth(tokenB));

    expect(farm.status).toBe(404);
    expect(crop.status).toBe(404);
    expect(observation.status).toBe(404);
    expect(list.status).toBe(200);
    expect(list.body.observations).toHaveLength(0);
  });

  it('stores an uploaded image and links it to an observation', async () => {
    const upload = await request(app)
      .post('/api/uploads')
      .set(auth(tokenA))
      .send({ dataUrl: `data:image/png;base64,${PNG_1X1}` });

    expect(upload.status).toBe(201);
    expect(upload.body.imagePath).toMatch(/\.png$/);

    const media = await request(app).get(upload.body.url);
    expect(media.status).toBe(200);
    expect(media.headers['content-type']).toContain('image/png');

    const created = await request(app)
      .post('/api/observations')
      .set(auth(tokenA))
      .send({
        cropId,
        observedAt: new Date().toISOString(),
        growthStage: 'fruiting',
        symptoms: [{ code: 'brown_leaf_spots', severity: 'mild' }],
        context: {
          irrigation: 'adequate',
          rainfall: 'light',
          soilMoisture: 'adequate',
          pestSighted: false,
        },
        imagePath: upload.body.imagePath,
      });

    expect(created.status).toBe(201);
    expect(created.body.observation.imageUrl).toBe(upload.body.url);
  });

  it('rejects an image path owned by someone else', async () => {
    const otherUpload = await request(app)
      .post('/api/uploads')
      .set(auth(tokenB))
      .send({ dataUrl: `data:image/png;base64,${PNG_1X1}` });

    const response = await request(app)
      .post('/api/observations')
      .set(auth(tokenA))
      .send({
        cropId,
        observedAt: new Date().toISOString(),
        growthStage: 'fruiting',
        symptoms: [{ code: 'brown_leaf_spots', severity: 'mild' }],
        context: {
          irrigation: 'adequate',
          rainfall: 'light',
          soilMoisture: 'adequate',
          pestSighted: false,
        },
        imagePath: otherUpload.body.imagePath,
      });

    expect(response.status).toBe(400);
    expect(response.body.error.message).toContain('does not belong');
  });

  it('lists observations newest first and allows deletion', async () => {
    const list = await request(app)
      .get(`/api/observations?cropId=${cropId}`)
      .set(auth(tokenA));
    expect(list.status).toBe(200);
    expect(list.body.observations.length).toBe(2);
    expect(
      Date.parse(list.body.observations[0].observedAt) >=
        Date.parse(list.body.observations[1].observedAt),
    ).toBe(true);

    const removal = await request(app)
      .delete(`/api/observations/${observationId}`)
      .set(auth(tokenA));
    expect(removal.status).toBe(200);
  });

  it('cascades farm deletion to crops and observations', async () => {
    const response = await request(app).delete(`/api/farms/${farmId}`).set(auth(tokenA));
    expect(response.status).toBe(200);
    expect(response.body.deletedCrops).toBe(1);
    expect(response.body.deletedObservations).toBe(1);

    const crops = await request(app).get('/api/crops').set(auth(tokenA));
    expect(crops.body.crops).toHaveLength(0);
  });
});
