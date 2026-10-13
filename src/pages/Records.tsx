import { useState, useEffect } from 'react'
import { getObservations } from '../helper/observationsApi'
import type { Observation } from '../types/observation'
import { useAuth } from '../auth/AuthContext'
import { offlineDb } from '../helper/offlineDb'

type LocalObservation = Observation & { syncStatus?: string }

export default function recordList() {
  const { user, loading: authLoading } = useAuth()
  const [observations, setObservations] = useState<LocalObservation[]>([])
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    // Check authorisation status
    if (authLoading) return

    // If no user is logged in, return
    if (!user) {
      setObservations([])
      return
    }

    // Get observations and set cancelled to false
    let cancelled = false
    async function fetchObservations() {
    setIsLoading(true)
    setError(null)

      try {
        // Load observations locally
        const localRecords = await offlineDb.observations.toArray()

        // Do not get observations if the page is exited
        if (cancelled) return

        // Set local observations 
        const localObservations = localRecords
        setObservations(localObservations)

        // Try to load database records
        try {
          const dbObservations = await getObservations()
          // Merge both sources by ID
          const merged = new Map(
            dbObservations.map((obs): [string, LocalObservation] => [obs.id, obs])
          )

          // To this (keep syncStatus):
          for (const local of localRecords) {
            if (local.syncStatus === 'pending' || !merged.has(local.id)) {
              merged.set(local.id, local)
            } else {
              // Check if still pending. WILL NEED TO UPDATE IN SPRINT 2
              const existing = merged.get(local.id)
              if (existing && local.syncStatus === 'pending') {
                merged.set(local.id, { ...existing, syncStatus: 'pending' })
              }
            }
          }
          setObservations(Array.from(merged.values()))
        } catch {
          console.log('Only showing offline records.')
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load records')
      } finally {
        setIsLoading(false)
      }
    }
    fetchObservations()

    return () => { cancelled = true }
  }, [user, authLoading])

  if (authLoading || isLoading) {
    return <p>Loading records</p>
  } else if (!user) {
    return <p>Please log in to view records.</p>
  } else if (error) {
    return <p style={{ color: 'red' }}>Error: {error}</p>
  }

  return (
  <div>
    <h2>Records</h2>
    {observations == undefined || observations.length === 0 ? (<p>No Records found.</p>) : (
      observations.map((obs) => (
        <p key={obs.id}>
          Status: {obs.status}, ID: {obs.id}, Site: {obs.locationName}, Sync Status: {obs.syncStatus ?? 'synced'}
        </p>
      ))
    )}
  </div>
)
}