import { useState, useEffect } from 'react'
import { getObservations } from '../helper/observationsApi'
import type { Observation } from '../types/observation'
import { useAuth } from '../auth/AuthContext'

export default function recordList() {
  const { user, loading: authLoading } = useAuth()
  const [observations, setObservations] = useState<Observation[]>([])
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
      try {
        setIsLoading(true)
        setError(null)
        // Retrieve observations (NEED TO CHANGE TO USER OBSERVATIONS IN THE FUTURE)
        const data = await getObservations()
        if (!cancelled) {
          setObservations(data)
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'An unexpected error occurred'
          )
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false)
        }
      }
    }
    fetchObservations()

    return () => {
      cancelled = true
    }
  }, [user, authLoading])

  if (authLoading || isLoading) {
    return <p>Loading records</p>
  } else if (!user) {
    return <p>Please log in to view your observation records.</p>
  } else if (error) {
    return <p style={{ color: 'red' }}>Error: {error}</p>
  }

  return (
  <div>
    <h2>My Observation Records</h2>
    {observations.length === 0 ? (
      <p>No observations found.</p>
    ) : (
      observations.map((obs) => (
        <p key={obs.id}>
          Status: {obs.status}, ID: {obs.id}, Site: {obs.locationName}
        </p>
      ))
    )}
  </div>
)
}