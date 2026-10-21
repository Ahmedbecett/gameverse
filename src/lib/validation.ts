import { z } from 'zod';

export const reviewSchema = z.object({
  gameId: z.number().int().positive(),
  rating: z.number().int().min(1).max(5),
  comment: z.string().max(2000).optional()
});
export const reportSchema = z.object({
  gameId: z.number().int().positive(),
  reason: z.string().min(5).max(1000)
});
export const playSessionSchema = z.object({
  slug: z.string().min(1).max(120),
  score: z.number().int().min(0).max(10_000_000).optional(),
  durationSec: z.number().int().min(1).max(86_400).optional()
});
export const downloadSchema = z.object({ slug: z.string().min(1).max(120), assetIndex: z.number().int().min(0).max(9).optional() });
export const favoriteSchema = z.object({ gameId: z.number().int().positive() });
export const sessionSchema = z.object({ idToken: z.string().min(10) });
export const otpRequestSchema = z.object({ email: z.string().email() });
export const otpVerifySchema = z.object({ email: z.string().email(), code: z.string().regex(/^[0-9]{6}$/) });

export const adminGameSchema = z.object({
  title: z.string().min(2).max(120),
  slug: z.string().regex(/^[a-z0-9-]{2,120}$/),
  description: z.string().min(10).max(500),
  longDescription: z.string().max(8000).optional(),
  categorySlug: z.string().min(1).max(60),
  platforms: z.array(z.string().min(2).max(24)).min(1).max(8),
  gameType: z.enum(['play', 'download', 'both']),
  playKind: z.enum(['original', 'external']).nullable().optional(),
  engine: z.string().max(60).nullable().optional(),
  playUrl: z.string().url().max(300).nullable().optional(),
  downloadUrl: z.string().url().max(300).nullable().optional(),
  downloadAssets: z.array(z.object({ label: z.string().max(80), url: z.string().url().max(400), sizeBytes: z.number().int().nonnegative().optional() })).max(10).optional(),
  coverImage: z.string().max(300).optional(),
  developer: z.string().max(120).optional(),
  publisher: z.string().max(120).optional(),
  permissionProof: z.string().max(500).optional(),
  licenseType: z.string().max(120).optional(),
  sourceNote: z.string().max(500).optional(),
  version: z.string().max(40).optional(),
  fileSizeBytes: z.number().int().nonnegative().nullable().optional(),
  releasedAt: z.string().max(40).optional(),
  requirements: z.string().max(500).optional(),
  instructions: z.string().max(1000).optional(),
  status: z.enum(['draft', 'review', 'published', 'disabled'])
});
export const adminGamePatchSchema = adminGameSchema.partial();
export const adminCategorySchema = z.object({ name: z.string().min(2).max(60), slug: z.string().regex(/^[a-z0-9-]{2,60}$/), description: z.string().max(300).optional() });

/* R103 developer portal — submission draft fields. */
export const submissionCreateSchema = z.object({
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().min(10).max(500),
  instructions: z.string().trim().max(1000).optional().or(z.literal('')),
  categorySlug: z.string().trim().max(60).optional().or(z.literal('')),
  devices: z.array(z.enum(['desktop', 'mobile'])).min(1).max(2).optional(),
  ownership: z.string().trim().min(10).max(1000),
  playUrl: z.string().trim().url().max(300).optional().or(z.literal(''))
});
