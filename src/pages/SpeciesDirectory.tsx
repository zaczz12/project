import { useEffect, useMemo, useState } from 'react'
import { Eye } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { badgeStyle, inputStyle, labelStyle, panelHeadingStyle, panelStyle } from '../components/manageStyles'
import { errorMessage, isNetworkError } from '../helper/api'
import { getSpeciesDirectory, type DirectorySpecies } from '../helper/dashboardApi'
import { GROUP_LABELS, type SpeciesGroup } from '../helper/referenceApi'

const GROUPS = Object.keys(GROUP_LABELS) as SpeciesGroup[]

type Order = 'observations' | 'name'

function recorded(count: number) {
  if (count === 0) return 'Not recorded yet'
  return count === 1 ? '1 observation' : `${count} observations`
}

// Every species on the list with how often it has been recorded, for supervisors and administrators
export default function SpeciesDirectory() {
  const { user } = useAuth()
  const [species, setSpecies] = useState<DirectorySpecies[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [group, setGroup] = useState<SpeciesGroup | 'all'>('all')
  const [order, setOrder] = useState<Order>('observations')

  useEffect(() => {
    getSpeciesDirectory()
      .then(setSpecies)
      .catch((err) => setError(isNetworkError(err) ? 'Connect to the internet to see the species directory.' : errorMessage(err)))
      .finally(() => setLoading(false))
  }, [])

  const shown = useMemo(() => {
    const term = search.trim().toLowerCase()
    const matches = species.filter(
      (s) =>
        (group === 'all' || s.group === group) &&
        (!term ||
          [s.commonName, s.scientificName, s.gamilaraayYuwaalaraayName].some((name) => name?.toLowerCase().includes(term))),
    )
    // The list arrives in name order, and sort keeps that order for species with the same count
    return order === 'name' ? matches : [...matches].sort((a, b) => b.observations - a.observations)
  }, [species, search, group, order])

  return (
    <section className="mx-auto grid max-w-4xl gap-6 px-6 py-8 pb-24">
      <div className="flex items-center gap-3">
        <Eye size={28} className="text-[#304e34]" aria-hidden="true" />
        <h1 className="text-3xl font-bold text-[#304e34]">Species directory</h1>
      </div>
      <p className="text-[#5f5f63]">
        Every species on the list, with the number of complete observations it has been recorded in by the whole team.
        Drafts and deleted observations are not counted.
        {user?.role === 'administrator' && (
          <>{' '}<Link to="/species" className="font-semibold text-[#36553a] underline">Manage species</Link></>
        )}
      </p>

      {error && <p role="alert" className="font-semibold text-[#a3261c]">{error}</p>}

      <section className={panelStyle} aria-labelledby="directory-heading">
        <div className={panelHeadingStyle}>
          <h2 id="directory-heading" className="font-semibold">Species ({shown.length})</h2>
        </div>
        <div className="grid gap-4 p-4">
          <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
            <label className={labelStyle}>
              Search
              <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} className={inputStyle} />
            </label>
            <label className={labelStyle}>
              Group
              <select value={group} onChange={(event) => setGroup(event.target.value as SpeciesGroup | 'all')} className={inputStyle}>
                <option value="all">All groups</option>
                {GROUPS.map((g) => <option key={g} value={g}>{GROUP_LABELS[g]}</option>)}
              </select>
            </label>
            <label className={labelStyle}>
              Sort by
              <select value={order} onChange={(event) => setOrder(event.target.value as Order)} className={inputStyle}>
                <option value="observations">Most recorded</option>
                <option value="name">Name</option>
              </select>
            </label>
          </div>
          {loading && <p>Loading species…</p>}
          {!loading && !error && shown.length === 0 && <p>No species match.</p>}
          <ul className="grid gap-3">
            {shown.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#dfe4dc] bg-white p-4">
                <div>
                  <p className="text-lg font-semibold text-[#304e34]">{s.commonName}</p>
                  {s.scientificName && <p className="text-sm italic text-[#5f5f63]">{s.scientificName}</p>}
                  {s.gamilaraayYuwaalaraayName && <p className="text-sm text-[#5f5f63]">{s.gamilaraayYuwaalaraayName}</p>}
                  <div className="mt-2 flex flex-wrap gap-2">
                    <span className={`${badgeStyle} bg-[#e5ebe1] text-[#36553a]`}>{GROUP_LABELS[s.group]}</span>
                    {!s.isActive && <span className={`${badgeStyle} bg-[#f6ded7] text-[#a3261c]`}>Archived</span>}
                  </div>
                </div>
                <p className={s.observations ? 'text-lg font-bold text-[#304e34]' : 'text-sm text-[#5f5f63]'}>{recorded(s.observations)}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </section>
  )
}
