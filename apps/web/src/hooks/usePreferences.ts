import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { PreferencesApiService } from '../services/preferencesService'
import { UpdatePreferencesRequest } from '../types/preferences'

export const usePreferences = () => {
  const queryClient = useQueryClient()

  const {
    data: preferences,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['preferences'],
    queryFn: PreferencesApiService.getPreferences,
    staleTime: 5 * 60 * 1000, // 5 minutes
  })

  const updateMutation = useMutation({
    mutationFn: PreferencesApiService.updatePreferences,
    onSuccess: (data) => {
      // Update the cached preferences
      queryClient.setQueryData(['preferences'], data)
    },
    onError: (error: unknown) => {
      console.error('Failed to update preferences:', error)
    },
  })

  const updatePreferences = async (updates: UpdatePreferencesRequest) => {
    return updateMutation.mutateAsync(updates)
  }

  return {
    preferences,
    isLoading,
    error,
    updatePreferences,
    isUpdating: updateMutation.isPending,
  }
}