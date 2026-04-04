import { useState, useEffect } from 'react'
import type { TabDetail } from '@guitar-world/types'
import { api, ApiError } from '../lib/api'

export type DetailStatus = 'loading' | 'success' | 'error' | 'not_found'

export function useTabDetail(tabId: string | undefined) {
  const [detail, setDetail] = useState<TabDetail | null>(null)
  const [status, setStatus] = useState<DetailStatus>('loading')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!tabId) return
    setStatus('loading')
    setError(null)

    api
      .get<TabDetail>(`/tabs/detail/${encodeURIComponent(tabId)}`)
      .then((data) => {
        setDetail(data)
        setStatus('success')
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 404) {
          setStatus('not_found')
        } else {
          setStatus('error')
          setError(err instanceof ApiError ? err.message : 'Failed to load tab')
        }
      })
  }, [tabId])

  return { detail, status, error }
}
