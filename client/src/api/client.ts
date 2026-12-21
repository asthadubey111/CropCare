import type {
  AuthResponse,
  CreateCropRequest,
  CreateFarmRequest,
  CreateObservationRequest,
  Crop,
  CropDetail,
  CropSummary,
  DashboardSummary,
  Farm,
  FarmDetail,
  FarmWithStats,
  HealthResponse,
  LoginRequest,
  Observation,
  RegisterRequest,
  UpdateCropRequest,
  UpdateFarmRequest,
  UploadImageRequest,
  UploadImageResponse,
  User,
} from '@cropcare/shared';

const TOKEN_KEY = 'cropcare.token';
const API_BASE_KEY = 'cropcare.apiBase';
const ENV_API_BASE = normalizeBase(import.meta.env.VITE_API_BASE_URL ?? '');

export const UNAUTHORIZED_EVENT = 'cropcare:unauthorized';

function normalizeBase(value: string): string {
  return value.trim().replace(/\/+$/, '');
}

/**
 * Normalise and validate a server address entered by the user. Returns the
 * base URL without a trailing slash, or throws a human-readable error.
 */
export function validateApiBase(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) throw new Error('Enter your CropCare server address.');
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    throw new Error('Enter a full address such as http://192.168.1.20:8080 or https://your-service.run.app.');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('The server address must start with http:// or https://.');
  }
  if (!url.hostname) throw new Error('The server address needs a host name or IP address.');
  if (url.username || url.password) {
    throw new Error('Remove the username and password from the server address.');
  }
  if (url.search || url.hash) {
    throw new Error('Remove the query string or #fragment from the server address.');
  }
  return `${url.origin}${url.pathname}`.replace(/\/+$/, '');
}

function readStoredApiBase(): string | null {
  try {
    const stored = window.localStorage.getItem(API_BASE_KEY);
    if (!stored) return null;
    return validateApiBase(stored);
  } catch {
    return null;
  }
}

let apiBase: string = readStoredApiBase() ?? ENV_API_BASE;

/** Runtime server base URL. Empty string means same origin (web and desktop). */
export function getApiBase(): string {
  return apiBase;
}

/**
 * Persist a new server address. Changing the address clears the current
 * session token so a token is never sent to a different server.
 */
export function saveApiBase(value: string): string {
  const normalized = validateApiBase(value);
  const changed = normalized !== apiBase;
  apiBase = normalized;
  try {
    window.localStorage.setItem(API_BASE_KEY, normalized);
    if (changed) window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Storage can be unavailable; the runtime address still applies.
  }
  if (changed) token = null;
  return normalized;
}

function isHealthResponse(value: unknown): value is HealthResponse {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Partial<HealthResponse>;
  return (
    candidate.status === 'ok' &&
    typeof candidate.dataBackend === 'string' &&
    typeof candidate.storageBackend === 'string' &&
    typeof candidate.riskEngineVersion === 'string' &&
    typeof candidate.time === 'string'
  );
}

/** Quick health probe used before saving a server address on mobile. */
export async function checkServerHealth(base: string, timeoutMs = 8000): Promise<HealthResponse> {
  const normalized = validateApiBase(base);
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  let response: Response;
  try {
    response = await fetch(`${normalized}/api/health`, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
  } catch {
    throw new ApiError(
      'Could not reach that server. Check the address, that the server is running, and that this device is on the same network.',
      0,
      'SERVER_UNREACHABLE',
    );
  } finally {
    window.clearTimeout(timer);
  }

  if (!response.ok) {
    throw new ApiError(
      `That server replied with status ${response.status}. Check the address and try again.`,
      response.status,
      'HEALTH_CHECK_FAILED',
    );
  }

  let payload: unknown;
  try {
    payload = (await response.json()) as unknown;
  } catch {
    throw new ApiError(
      'That address did not reply like a CropCare Insight server.',
      response.status,
      'HEALTH_CHECK_FAILED',
    );
  }
  if (!isHealthResponse(payload)) {
    throw new ApiError(
      'That address did not reply like a CropCare Insight server.',
      response.status,
      'HEALTH_CHECK_FAILED',
    );
  }
  return payload;
}

function readStoredToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

let token: string | null = readStoredToken();

export function getToken(): string | null {
  return token;
}

export function setToken(next: string | null): void {
  token = next;
  try {
    if (next) window.localStorage.setItem(TOKEN_KEY, next);
    else window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Storage can be unavailable; the in-memory token still works for this tab.
  }
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(message: string, status: number, code: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return 'Something went wrong. Please try again.';
}

type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'DELETE';

interface RequestOptions {
  method?: HttpMethod;
  body?: unknown;
  authenticated?: boolean;
  signal?: AbortSignal;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, authenticated = true, signal } = options;
  const headers: Record<string, string> = { Accept: 'application/json' };

  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (authenticated && token) headers.Authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(`${apiBase}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  } catch {
    throw new ApiError(
      'Could not reach the CropCare server. Check your connection and try again.',
      0,
      'NETWORK_ERROR',
    );
  }

  const raw = await response.text();
  let payload: unknown = null;
  if (raw.length > 0) {
    try {
      payload = JSON.parse(raw) as unknown;
    } catch {
      payload = raw;
    }
  }

  if (!response.ok) {
    const errorBody =
      typeof payload === 'object' && payload !== null && 'error' in payload
        ? (payload as { error?: { code?: string; message?: string; details?: unknown } }).error
        : undefined;
    const message = errorBody?.message ?? `Request failed (${response.status}).`;

    if (response.status === 401 && authenticated) {
      setToken(null);
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    }

    throw new ApiError(
      message,
      response.status,
      errorBody?.code ?? 'REQUEST_FAILED',
      errorBody?.details,
    );
  }

  return payload as T;
}

export interface RuleSetStrategy {
  cropType: string;
  ruleSetId: string;
  ruleSetVersion: string;
  ruleCount: number;
}

export interface RuleSetResponse {
  strategies: RuleSetStrategy[];
  versions: string[];
}

export interface ObservationQuery {
  cropId?: string;
  limit?: number;
}

function queryString(query: ObservationQuery): string {
  const params = new URLSearchParams();
  if (query.cropId) params.set('cropId', query.cropId);
  if (query.limit) params.set('limit', String(query.limit));
  const serialised = params.toString();
  return serialised ? `?${serialised}` : '';
}

export function mediaUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (/^(https?:|data:|blob:)/i.test(url)) return url;
  return `${apiBase}${url}`;
}

export const api = {
  auth: {
    login: (input: LoginRequest) =>
      request<AuthResponse>('/api/auth/login', {
        method: 'POST',
        body: input,
        authenticated: false,
      }),
    register: (input: RegisterRequest) =>
      request<AuthResponse>('/api/auth/register', {
        method: 'POST',
        body: input,
        authenticated: false,
      }),
    me: () => request<{ user: User }>('/api/auth/me'),
  },

  farms: {
    list: () => request<{ farms: FarmWithStats[] }>('/api/farms'),
    get: (farmId: string) => request<FarmDetail>(`/api/farms/${encodeURIComponent(farmId)}`),
    create: (input: CreateFarmRequest) =>
      request<{ farm: Farm }>('/api/farms', { method: 'POST', body: input }),
    update: (farmId: string, input: UpdateFarmRequest) =>
      request<{ farm: Farm }>(`/api/farms/${encodeURIComponent(farmId)}`, {
        method: 'PATCH',
        body: input,
      }),
    remove: (farmId: string) =>
      request<{ deletedCrops: number; deletedObservations: number; deletedImages: number }>(
        `/api/farms/${encodeURIComponent(farmId)}`,
        { method: 'DELETE' },
      ),
  },

  crops: {
    list: (farmId?: string) =>
      request<{ crops: CropSummary[] }>(
        farmId ? `/api/crops?farmId=${encodeURIComponent(farmId)}` : '/api/crops',
      ),
    get: (cropId: string) => request<CropDetail>(`/api/crops/${encodeURIComponent(cropId)}`),
    create: (input: CreateCropRequest) =>
      request<{ crop: Crop }>('/api/crops', { method: 'POST', body: input }),
    update: (cropId: string, input: UpdateCropRequest) =>
      request<{ crop: Crop }>(`/api/crops/${encodeURIComponent(cropId)}`, {
        method: 'PATCH',
        body: input,
      }),
    remove: (cropId: string) =>
      request<{ deletedObservations: number; deletedImages: number }>(
        `/api/crops/${encodeURIComponent(cropId)}`,
        { method: 'DELETE' },
      ),
  },

  observations: {
    list: (query: ObservationQuery = {}) =>
      request<{ observations: Observation[] }>(`/api/observations${queryString(query)}`),
    get: (observationId: string) =>
      request<{ observation: Observation }>(
        `/api/observations/${encodeURIComponent(observationId)}`,
      ),
    create: (input: CreateObservationRequest) =>
      request<{ observation: Observation }>('/api/observations', {
        method: 'POST',
        body: input,
      }),
    remove: (observationId: string) =>
      request<{ deletedImages: number }>(
        `/api/observations/${encodeURIComponent(observationId)}`,
        { method: 'DELETE' },
      ),
  },

  uploads: {
    image: (input: UploadImageRequest) =>
      request<UploadImageResponse>('/api/uploads', { method: 'POST', body: input }),
  },

  dashboard: {
    get: () => request<DashboardSummary>('/api/dashboard'),
  },

  health: () => request<HealthResponse>('/api/health', { authenticated: false }),
  ruleSet: () => request<RuleSetResponse>('/api/meta/ruleset', { authenticated: false }),
};
