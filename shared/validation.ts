import { z } from 'zod';
import { TRACK_IDS } from './tracks';

export const uuidSchema = z.string().uuid();
export const emailSchema = z.string().trim().email().max(254);
export const passwordSchema = z.string()
  .min(10, 'Kata sandi minimal 10 karakter')
  .max(72, 'Kata sandi maksimal 72 karakter')
  .regex(/[A-Za-z]/, 'Kata sandi harus memuat huruf')
  .regex(/[0-9]/, 'Kata sandi harus memuat angka');

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(72),
});

export const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  email: emailSchema,
  password: passwordSchema,
});

export const tokenSchema = z.string().trim()
  .min(8)
  .max(128)
  .regex(/^[A-Za-z0-9-]+$/, 'Token hanya boleh memuat huruf, angka, dan strip');

export const verifyTokenSchema = z.object({
  tryoutId: uuidSchema,
  token: tokenSchema,
});

export const startAttemptSchema = verifyTokenSchema.extend({
  subtestId: uuidSchema,
});

export const answerSchema = z.object({
  selectedOption: z.number().int().min(0).max(20),
});

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
});

export const questionQuerySchema = paginationSchema.extend({
  q: z.string().trim().max(100).optional(),
  subtestId: uuidSchema.optional(),
  tryoutId: uuidSchema.optional(),
  track: z.enum(TRACK_IDS).optional(),
  difficulty: z.enum(['Mudah', 'Sedang', 'Sulit']).optional(),
});

export const tryoutQuerySchema = z.object({
  track: z.enum(TRACK_IDS).optional(),
});

export const learningQuerySchema = z.object({
  track: z.enum(TRACK_IDS).optional(),
});

export const learningResourceIdSchema = z.string().trim()
  .min(3)
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'ID materi tidak valid');

export const learningProgressSchema = z.object({
  completed: z.boolean(),
});
