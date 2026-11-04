import { useEffect, useState, type ReactNode } from 'react'
import { ChevronRight, CircleCheck, FilePen, NotepadText, TriangleAlert } from 'lucide-react'
import { Link } from 'react-router-dom'
import { errorMessage, isNetworkError } from '../helper/api'
import { getDashboard, type DashboardPeriod, type DashboardSummary } from '../helper/dashboardApi'

const periods: { days: DashboardPeriod; label: string }[] = [
  { days: 7, label: '7 days' },
  { days: 30, label: '30 days' },
  { days: 90, label: '90 days' },
  { days: 365, label: '12 months' },
]

const panelStyle = 'min-w-0 rounded-xl border border-[#dfe4dc] bg-white p-4 sm:p-5'
const headingStyle = 'mb-3 text-base font-bold text-[#243c29]'

function bucketLabel(start: string, days: DashboardPeriod) {
  const date = new Date(days === 365 ? `${start}-01T00:00:00` : `${start}T00:00:00`)
  return days === 365
    ? date.toLocaleDateString('en-AU', { month: 'short' })
    : date.toLocaleDateString('en-AU', { day: 'numeric', month: 'short' })
}

function formatDate(value: string | null) {
  if (!value) return 'No date'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'No date' : date.toLocaleDateString('en-AU', { dateStyle: 'medium' })
}

function Tile({ label, value, icon }: { label: string; value: number; icon: ReactNode }) {
  return (
    <div className="flex items-center gap-3 rounded-xl bg-[#f0f2ef] px-4 py-4 text-[#304e34]">
      <span className="hidden sm:block">{icon}</span>
      <div>
        <p className="text-2xl font-bold">{value}</p>
        <p className="text-sm text-[#52634f]">{label}</p>
      </div>
    </div>
  )
}

function OverTimeChart({ summary }: { summary: DashboardSummary }) {
  const max = Math.max(1, ...summary.overTime.map((bucket) => bucket.count))
  // Keep the labels readable when there are a lot of bars
  const every = Math.ceil(summary.overTime.length / 8)

  return (
    <div>
      <div className="flex h-44 items-end gap-1" role="img" aria-label="Observations over time">
        {summary.overTime.map((bucket) => (
          <div key={bucket.start} className="flex h-full flex-1 flex-col justify-end" title={`${bucketLabel(bucket.start, summary.days)}: ${bucket.count}`}>
            <div className="rounded-t bg-[#304e34]" style={{ height: `${(bucket.count / max) * 100}%`, minHeight: bucket.count ? 4 : 0 }} />
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-1 overflow-hidden border-t border-[#c7cbc5] pt-1.5 text-xs text-[#52634f]">
        {summary.overTime.map((bucket, index) => (
          <span key={bucket.start} className="min-w-0 flex-1 whitespace-nowrap">
            {index % every === 0 && (
              <span className={index % (every * 2) === 0 ? '' : 'invisible sm:visible'}>{bucketLabel(bucket.start, summary.days)}</span>
            )}
          </span>
        ))}
      </div>
    </div>
  )
}

function LocationChart({ summary }: { summary: DashboardSummary }) {
  const max = Math.max(1, ...summary.byLocation.map((item) => item.count))
  return (
    <ul className="space-y-2">
      {summary.byLocation.map((item) => (
        <li key={item.name} className="text-sm">
          <div className="mb-1 flex justify-between gap-2 text-[#333a32]">
            <span className="truncate">{item.name}</span>
            <span className="font-semibold">{item.count}</span>
          </div>
          <div className="h-2.5 rounded-full bg-[#e4e8e3]">
            <div className="h-full rounded-full bg-[#55735a]" style={{ width: `${(item.count / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  )
}

export default function Report() {
  const [days, setDays] = useState<DashboardPeriod>(30)
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    getDashboard(days)
      .then((result) => {
        if (!active) return
        setSummary(result)
        setError('')
      })
      .catch((err) => {
        if (!active) return
        setError(isNetworkError(err) ? 'Connect to the internet to see reports.' : errorMessage(err))
      })
    return () => { active = false }
  }, [days])

  const empty = summary?.totals.total === 0

  return (
    <section className="mx-auto max-w-[960px] space-y-5 px-4 py-5 pb-12 sm:px-6">
      <Link to="/" className="inline-flex items-center text-sm font-semibold text-[#36553a] hover:underline">← Back</Link>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#243c29] sm:text-2xl">Reports</h1>
          <p className="text-sm text-[#505c51]">
            {summary?.scope === 'all' ? 'Observations recorded by the whole team' : 'Observations you have recorded'}
          </p>
        </div>
        <div className="flex overflow-hidden rounded-lg border border-[#91a390]" role="group" aria-label="Period">
          {periods.map((period) => (
            <button
              key={period.days}
              type="button"
              aria-pressed={days === period.days}
              onClick={() => setDays(period.days)}
              className={`min-h-10 cursor-pointer px-3 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#36553a] ${days === period.days ? 'bg-[#304e34] text-white' : 'bg-[#e0e5dc] text-[#36553a] hover:bg-[#d1dbcc]'}`}
            >
              {period.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <p role="alert" className="flex items-center gap-2 rounded-lg border border-[#d8a99b] bg-[#fff2eb] px-3 py-2.5 text-sm text-[#a3261c]">
          <TriangleAlert size={18} className="shrink-0" aria-hidden="true" />{error}
        </p>
      )}

      {!summary && !error && <p className="rounded-xl bg-[#f0f2ef] px-6 py-10 text-center text-[#52634f]">Loading reports…</p>}

      {summary && (
        <>
          <div className="grid grid-cols-3 gap-3">
            <Tile label="Observations" value={summary.totals.total} icon={<NotepadText size={28} aria-hidden="true" />} />
            <Tile label="Complete" value={summary.totals.complete} icon={<CircleCheck size={28} aria-hidden="true" />} />
            <Tile label="Drafts" value={summary.totals.draft} icon={<FilePen size={28} aria-hidden="true" />} />
          </div>

          {empty ? (
            <p className="rounded-xl bg-[#f0f2ef] px-6 py-10 text-center text-[#52634f]">No observations in this period.</p>
          ) : (
            <div className="grid gap-4 md:grid-cols-[3fr_2fr]">
              <div className={panelStyle}>
                <h2 className={headingStyle}>Observations over time</h2>
                <OverTimeChart summary={summary} />
              </div>
              <div className={panelStyle}>
                <h2 className={headingStyle}>By location</h2>
                <LocationChart summary={summary} />
              </div>
            </div>
          )}

          <div className={panelStyle}>
            <h2 className={headingStyle}>Recent records</h2>
            {summary.recent.length === 0 ? (
              <p className="text-sm text-[#52634f]">Nothing recorded in this period.</p>
            ) : (
              <ul className="divide-y divide-[#e4e8e3]">
                {summary.recent.map((obs) => (
                  <li key={obs.id}>
                    <Link to={`/observations/${obs.id}/edit`} className="flex items-center gap-3 py-3 text-[#304e34] hover:bg-[#f0f2ef]">
                      <span className="min-w-0 flex-1">
                        <span className="font-semibold">{obs.categoryName ?? 'No activity selected'}</span>
                        {obs.status === 'draft' && <span className="ml-2 text-xs font-semibold text-[#6b4e00]">Draft</span>}
                        <span className="block text-sm text-[#52634f]">
                          {formatDate(obs.observedAt)} · {obs.place ?? 'No location'}
                          {summary.scope === 'all' && ` · ${obs.recordedBy}`}
                        </span>
                      </span>
                      <ChevronRight className="size-5 shrink-0" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </section>
  )
}
