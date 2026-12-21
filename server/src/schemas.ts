import { z } from 'zod';

const email = z.string().trim().toLowerCase().email('Enter a valid email address.').max(254);

const password = z
  .string()
  .min(8, 'Use at least 8 characters.')
  .max(72, 'Use no more than 72 characters.');

const areaHectares = z
  .number({ error: 'Area must be a number.' })
  .finite()
  .min(0.01, 'Area must be at least 0.01 hectares.')
  .max(10_000, 'Area looks too large.');

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the YYYY-MM-DD format.')
  .refine((value) => !Number.isNaN(Date.parse(`${value}T00:00:00Z`)), 'Enter a real calendar date.');

const isoDateTime = z
  .string()
  .min(10)
  .max(40)
  .refine((value) => !Number.isNaN(Date.parse(value)), 'Enter a valid date and time.');

const optionalText = (max: number) => z.string().trim().max(max).optional().default('');

export const registerSchema = z
  .object({
    email,
    password,
    displayName: z.string().trim().min(2, 'Enter your name.').max(60),
    role: z.enum(['farmer', 'student', 'field_user']).optional().default('farmer'),
  })
  .strict();

export const loginSchema = z
  .object({
    email,
    password: z.string().min(1, 'Enter your password.').max(200),
  })
  .strict();

export const createFarmSchema = z
  .object({
    name: z.string().trim().min(2, 'Give the farm a name.').max(80),
    district: z.string().trim().min(2, 'Enter the district.').max(80),
    village: optionalText(80),
    areaHectares,
    notes: optionalText(500),
  })
  .strict();

export const updateFarmSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    district: z.string().trim().min(2).max(80).optional(),
    village: z.string().trim().max(80).optional(),
    areaHectares: areaHectares.optional(),
    notes: z.string().trim().max(500).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, 'Provide at least one field to update.');

export const createCropSchema = z
  .object({
    farmId: z.string().uuid('Select a valid farm.'),
    cropType: z.enum(['tomato', 'rice', 'maize', 'other']),
    variety: optionalText(80),
    plantingDate: isoDate,
    areaHectares,
  })
  .strict();

export const updateCropSchema = z
  .object({
    variety: z.string().trim().max(80).optional(),
    plantingDate: isoDate.optional(),
    areaHectares: areaHectares.optional(),
    status: z.enum(['active', 'harvested', 'archived']).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, 'Provide at least one field to update.');

export const createObservationSchema = z
  .object({
    cropId: z.string().uuid('Select a valid crop.'),
    observedAt: isoDateTime,
    growthStage: z.string().trim().min(1, 'Select the growth stage.').max(40),
    symptoms: z
      .array(
        z
          .object({
            code: z.string().trim().min(1).max(60),
            severity: z.enum(['mild', 'moderate', 'severe']),
          })
          .strict(),
      )
      .min(1, 'Select at least one symptom.')
      .max(10, 'Select no more than 10 symptoms.')
      .refine(
        (items) => new Set(items.map((item) => item.code)).size === items.length,
        'Each symptom can only be selected once.',
      ),
    context: z
      .object({
        irrigation: z.enum(['adequate', 'irregular', 'unknown']),
        rainfall: z.enum(['none', 'light', 'heavy', 'unknown']),
        soilMoisture: z.enum(['dry', 'adequate', 'waterlogged', 'unknown']),
        pestSighted: z.boolean(),
      })
      .strict(),
    notes: optionalText(1000),
    imagePath: z.string().trim().max(300).nullable().optional(),
  })
  .strict();

export const uploadImageSchema = z
  .object({
    dataUrl: z.string().min(32, 'Select an image to upload.').max(12_000_000),
    filename: z.string().trim().max(120).optional(),
  })
  .strict();

export const listObservationsQuerySchema = z.object({
  cropId: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});
