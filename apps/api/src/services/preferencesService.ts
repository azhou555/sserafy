import prisma from '../lib/db.js'
import { UpdatePreferencesInput, UserPreferences } from '../schemas/preferencesSchemas.js'

export class PreferencesService {
  static async getUserPreferences(userId: string): Promise<UserPreferences> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        preferences: true,
      },
    })

    if (!user) {
      throw new Error('User not found')
    }

    const preferences = user.preferences as any
    return {
      darkMode: preferences?.darkMode || false,
      defaultNotation: preferences?.defaultNotation || 'both',
    }
  }

  static async updateUserPreferences(
    userId: string,
    preferences: UpdatePreferencesInput
  ): Promise<UserPreferences> {
    // First get current preferences
    const currentUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { preferences: true }
    })

    if (!currentUser) {
      throw new Error('User not found')
    }

    const currentPrefs = currentUser.preferences as any || {}
    const newPrefs = {
      ...currentPrefs,
      ...(preferences.darkMode !== undefined && { darkMode: preferences.darkMode }),
      ...(preferences.defaultNotation !== undefined && { defaultNotation: preferences.defaultNotation }),
    }

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: {
        preferences: newPrefs
      },
      select: {
        preferences: true,
      },
    })

    const updatedPreferences = updatedUser.preferences as any
    return {
      darkMode: updatedPreferences?.darkMode || false,
      defaultNotation: updatedPreferences?.defaultNotation || 'both',
    }
  }
}