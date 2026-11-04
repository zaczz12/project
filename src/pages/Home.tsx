import { ArrowRight, ChartColumnIncreasing, CirclePlus, Eye, MapPin, NotepadText } from 'lucide-react'
import { Link } from 'react-router-dom'
import RecentObservations from '../components/RecentObservations'
import { useAuth } from '../auth/AuthContext'
import { seesEveryone } from '../helper/sync'

const actions = [
  { to: '/records', label: 'View Records', icon: NotepadText },
  { to: '/maps', label: 'Maps & Locations', icon: MapPin },
  { to: null, label: 'Species Directory', icon: Eye },
  { to: '/report', label: 'Reports', icon: ChartColumnIncreasing },
]

export default function Home() {
  const { user } = useAuth()
  return (
    <section className="space-y-9 px-5 py-7 sm:space-y-12 sm:px-14 sm:py-8">
      <Link to="/new-observation" className="flex items-center gap-4 rounded-3xl bg-[#304e34] px-5 py-7 text-white transition hover:bg-[#243e28] focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-[#55735a] sm:gap-6 sm:px-8">
        <CirclePlus className="size-12 shrink-0 sm:size-20" strokeWidth={1.8} aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <h2 className="text-2xl font-semibold sm:text-4xl">New Observation</h2>
          <p className="mt-1 text-sm sm:text-2xl">Record a new field observation</p>
        </div>
        <ArrowRight className="size-8 shrink-0 sm:size-16" strokeWidth={1.5} aria-hidden="true" />
      </Link>
      <section aria-labelledby="quick-actions-heading">
        <h2 id="quick-actions-heading" className="mb-5 text-2xl font-semibold">Quick actions</h2>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 sm:gap-8">
          {actions.map(({ to, label, icon: Icon }) => {
            const content = <><Icon size={38} strokeWidth={2} aria-hidden="true" /><span className="max-w-28">{label}</span></>
            const classes = 'flex min-h-32 flex-col items-center justify-center gap-3 rounded-lg bg-[#d7ddd6] p-4 text-center font-semibold text-[#304e34]'
            return to ? <Link key={label} to={to} className={`${classes} transition hover:bg-[#c3cfc2] focus-visible:outline-3 focus-visible:outline-[#55735a]`}>{content}</Link> : <div key={label} className={`${classes} opacity-60`}>{content}<span className="text-xs font-normal">Coming soon</span></div>
          })}
        </div>
      </section>
      <section aria-labelledby="recent-observations-heading">
        <div className="mb-5 flex items-center justify-between gap-4">
          <h2 id="recent-observations-heading" className="text-2xl font-semibold">Recent observations</h2>
          <Link to="/records" className="flex shrink-0 items-center gap-1 font-semibold text-[#304e34] hover:underline">See all <ArrowRight size={18} aria-hidden="true" /></Link>
        </div>
        <RecentObservations userId={user?.id} everyone={seesEveryone(user)} />
      </section>
    </section>
  )
}

