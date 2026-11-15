import { useEffect, useState } from 'react'
import { ArrowLeft, ClipboardList, FilePlus2, RefreshCw, TriangleAlert } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import type { ActivityCategory } from '../types/observation'
import CategoryCard from '../components/CategoryCard'
import { errorMessage } from '../helper/api'
import { getCategories, getSites, getStaff } from '../helper/observationsApi'
import { useAuth } from '../auth/AuthContext'
import { seesEveryone } from '../helper/sync'

export default function NewObservation() {
  const location = useLocation()
  const [categories, setCategories] = useState<ActivityCategory[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const { user } = useAuth()
  // Changing this reloads the categories (used by "Try again")
  const [attempt, setAttempt] = useState(0)

  // Load the form's other lists in the background so a copy is on the device
  // before the Ranger loses signal (see observationsApi)
  useEffect(() => {
    void getSites().catch(() => {})
    void getStaff().catch(() => {})
  }, [])

  useEffect(() => {
    let active = true

    getCategories()
      .then((cat) => {
        if (active) setCategories(cat)
      })
      .catch((err: unknown) => {
        if (active) setError(errorMessage(err))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [attempt])

  function retry() {
    setError('')
    setLoading(true)
    setAttempt((n) => n + 1)
  }

  return (
    <section className="space-y-7 px-5 py-7 sm:px-14 sm:py-8">
      <Link
        to="/"
        className="inline-flex items-center gap-2 font-semibold text-[#304e34] hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#55735a]"
      >
        <ArrowLeft size={20} aria-hidden="true" /> Back to Home
      </Link>

      
      <div>
        <h1 className="text-3xl font-semibold text-[#304e34] sm:text-4xl">New Observation</h1>
        <p className="mt-2 text-lg text-[#52634f]">Choose the activity you are recording.</p>
        {/* Only allow admins and supervisors to see the create category button */}
        {seesEveryone(user) && (
          <Link to="/categories/new" className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#304e34] px-5 py-3 font-semibold text-white hover:bg-[#243e28]">+ Create category</Link>)
        }
      </div>
      {location.state?.notice && <p role="status" className="rounded-xl bg-[#e5ebe1] p-4 text-[#304e34]">{location.state.notice}</p>}

      {loading && (
        <div className="grid gap-4 lg:grid-cols-2" aria-busy="true" aria-label="Loading activities">
          {[0, 1, 2, 3].map((n) => (
            <div key={n} className="h-24 animate-pulse rounded-2xl bg-[#e4e8e3]" />
          ))}
        </div>
      )}

      {!loading && error && (
        <div role="alert" className="flex flex-col gap-4 rounded-2xl bg-[#fbeceb] p-5 text-[#7a2620] sm:flex-row sm:items-center">
          <TriangleAlert className="size-8 shrink-0" aria-hidden="true" />
          <div className="flex-1">
            <p className="font-semibold">Activities could not be loaded.</p>
            <p className="text-sm">{error}</p>
          </div>
          <button
            type="button"
            onClick={retry}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#7a2620] px-5 py-3 font-semibold text-white hover:bg-[#5e1d18] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#7a2620]"
          >
            <RefreshCw size={18} aria-hidden="true" /> Try again
          </button>
        </div>
      )}

      {!loading && !error && categories.length === 0 && (
        <div className="rounded-2xl bg-[#f0f2ef] px-6 py-10 text-center text-[#52634f]">
          <ClipboardList className="mx-auto mb-3" size={36} aria-hidden="true" />
          <p className="font-semibold">No activities set up yet.</p>
          <p className="text-sm">You can still start a draft below and choose the activity later.</p>
        </div>
      )}

      {!loading && !error && categories.length > 0 && (
        <ul className="grid gap-4 lg:grid-cols-2" aria-label="Activities">
          {categories.map((category) => (
            <li key={category.id}>
              <CategoryCard category={category} />
            </li>
          ))}
        </ul>
      )}

      <Link
        to="/observations/new/unspecified"
        className="flex min-h-20 items-center gap-4 rounded-2xl border-2 border-dashed border-[#9fb09c] p-4 text-[#304e34] transition hover:bg-[#f0f2ef] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#55735a] sm:gap-5 sm:p-5"
      >
        <FilePlus2 className="size-9 shrink-0" strokeWidth={1.8} aria-hidden="true" />
        <span>
          <span className="block text-lg font-semibold">Not sure yet? Start a draft</span>
          <span className="block text-sm text-[#52634f]">Save now and choose the activity later</span>
        </span>
      </Link>
    </section>
  )
}
