import { z } from 'zod'

export const updatePreferencesSchema = z.object({
  darkMode: z.boolean().optional(),
  defaultNotation: z.enum(['tab', 'standard', 'both']).optional(),
})

export type UpdatePreferencesInput = z.infer<typeof updatePreferencesSchema>

export interface UserPreferences {
  darkMode: boolean
  defaultNotation: string
}