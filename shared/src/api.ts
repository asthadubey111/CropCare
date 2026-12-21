import type {
  CropStatus,
  CropType,
  IsoDate,
  IsoDateTime,
  ObservationContext,
  SymptomSelection,
  User,
  UserRole,
} from './domain';

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export interface RegisterRequest {
  email: string;
  password: string;
  displayName: string;
  role?: UserRole;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface CreateFarmRequest {
  name: string;
  district: string;
  village?: string;
  areaHectares: number;
  notes?: string;
}

export interface UpdateFarmRequest {
  name?: string;
  district?: string;
  village?: string;
  areaHectares?: number;
  notes?: string;
}

export interface CreateCropRequest {
  farmId: string;
  cropType: CropType;
  variety?: string;
  plantingDate: IsoDate;
  areaHectares: number;
}

export interface UpdateCropRequest {
  variety?: string;
  plantingDate?: IsoDate;
  areaHectares?: number;
  status?: CropStatus;
}

export interface CreateObservationRequest {
  cropId: string;
  observedAt: IsoDateTime;
  growthStage: string;
  symptoms: SymptomSelection[];
  context: ObservationContext;
  notes?: string;
  imagePath?: string | null;
}

export interface UploadImageRequest {
  /** Base64 data URL, for example `data:image/jpeg;base64,...`. */
  dataUrl: string;
  filename?: string;
}

export interface UploadImageResponse {
  imagePath: string;
  url: string;
}

export interface HealthResponse {
  status: 'ok';
  dataBackend: string;
  storageBackend: string;
  riskEngineVersion: string;
  time: IsoDateTime;
}
