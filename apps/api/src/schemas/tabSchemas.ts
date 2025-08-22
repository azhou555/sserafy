import { z } from 'zod'

export const tabSearchSchema = z.object({
  query: z.string().min(1).max(100),
  artist: z.string().optional(),
  tabType: z.enum(['tab', 'chords', 'bass', 'drums', 'ukulele']).optional(),
  difficulty: z.number().int().min(1).max(5).optional(),
  page: z.number().int().min(1).default(1),
  limit: z.number().int().min(1).max(50).default(20),
  provider: z.enum(['ultimate-guitar', 'songsterr', 'local']).optional()
})

export const tabDetailSchema = z.object({
  provider: z.enum(['ultimate-guitar', 'songsterr', 'local'])
})

export const tabFavoriteSchema = z.object({
  externalId: z.string().min(1),
  provider: z.enum(['ultimate-guitar', 'songsterr', 'local']),
  title: z.string().min(1).max(200),
  artist: z.string().min(1).max(200),
  difficulty: z.number().int().min(1).max(5).optional(),
  tabType: z.enum(['tab', 'chords', 'bass', 'drums', 'ukulele']),
  previewUrl: z.string().url().optional(),
  sourceUrl: z.string().url()
})

export type TabSearchRequest = z.infer<typeof tabSearchSchema>
export type TabDetailRequest = z.infer<typeof tabDetailSchema>
export type TabFavoriteRequest = z.infer<typeof tabFavoriteSchema>