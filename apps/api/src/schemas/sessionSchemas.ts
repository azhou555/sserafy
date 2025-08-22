import { z } from 'zod'

export const mistakeEventSchema = z.object({
  timestamp: z.number().int().positive(),
  type: z.enum(['pitch', 'timing', 'missed']),
  expected: z.string().optional(),
  actual: z.string().optional(),
  measure: z.number().int().positive().optional(),
  beat: z.number().int().positive().optional(),
  confidence: z.number().min(0).max(1).optional()
})

export const createSessionSchema = z.object({
  fileId: z.string().optional(),
  externalTabId: z.string().optional(),
  provider: z.string().optional(),
  tabTitle: z.string().min(1, 'Tab title is required').max(255),
  tabArtist: z.string().min(1, 'Tab artist is required').max(255),
  accuracy: z.number().min(0).max(1),
  timingCategory: z.enum(['ahead', 'behind', 'on-time', 'mixed']),
  avgTimingOffset: z.number(),
  totalNotesPlayed: z.number().int().min(0),
  correctNotes: z.number().int().min(0),
  incorrectNotes: z.number().int().min(0),
  missedNotes: z.number().int().min(0),
  mistakeTimestamps: z.array(mistakeEventSchema).default([]),
  sessionDuration: z.number().int().positive(),
  bpm: z.number().int().positive().optional(),
  practiceMode: z.enum(['free-play', 'metronome', 'backing-track']),
  difficulty: z.number().int().min(1).max(5).optional()
}).refine(
  data => data.fileId || (data.externalTabId && data.provider),
  {
    message: 'Either fileId or both externalTabId and provider must be provided',
    path: ['fileId']
  }
).refine(
  data => data.totalNotesPlayed === (data.correctNotes + data.incorrectNotes + data.missedNotes),
  {
    message: 'Total notes must equal sum of correct, incorrect, and missed notes',
    path: ['totalNotesPlayed']
  }
)

export const getSessionsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  fileId: z.string().optional(),
  provider: z.string().optional(),
  practiceMode: z.enum(['free-play', 'metronome', 'backing-track']).optional(),
  minAccuracy: z.coerce.number().min(0).max(1).optional(),
  sortBy: z.enum(['createdAt', 'accuracy', 'sessionDuration']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc')
})

export type CreateSessionRequest = z.infer<typeof createSessionSchema>
export type GetSessionsQuery = z.infer<typeof getSessionsQuerySchema>
export type MistakeEvent = z.infer<typeof mistakeEventSchema>