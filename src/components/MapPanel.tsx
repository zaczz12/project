import { useEffect, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { errorMessage } from '../helper/api'
import type { DashboardPeriod } from '../helper/dashboardApi'
import { loadMapData, type MapData } from '../helper/mapApi'
import ObservationMap from './ObservationMap'

// Map panel on the Reports dashboard, for the period chosen there (W18DAPPLE-51)
export default function MapPanel({ days, className }: { days: DashboardPeriod; className: string }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [data, setData] = useState<MapData | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!user) return
    let active = true
    loadMapData(user, days)
      .then((result) => {
        if (!active) return
        setData(result)
        setError('')
      })
      .catch((err) => active && setError(errorMessage(err)))
    return () => {
      active = false
    }
  }, [user, days])

  return (
    <div className={className}>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-bold text-[#243c29]">Map</h2>
        <Link to={`/maps?days=${days}`} className="inline-flex items-center text-sm font-semibold text-[#36553a] hover:underline">
          Open full map<ChevronRight size={16} aria-hidden="true" />
        </Link>
      </div>
      {error && <p role="alert" className="mb-2 text-sm text-[#a3261c]">{error}</p>}
      <ObservationMap
        sites={data?.sites ?? []}
        observations={data?.observations ?? []}
        onOpen={(id) => navigate(`/observations/${id}/edit`)}
        className="h-72"
        label="Map of observations in this period"
      />
      {data && (
        <p className="mt-2 text-xs text-[#52634f]">
          {data.observations.length} {data.observations.length === 1 ? 'observation' : 'observations'} on the map
          {data.withoutCoordinates > 0 && ` · ${data.withoutCoordinates} without coordinates are counted above but not shown`}
        </p>
      )}
    </div>
  )
}
