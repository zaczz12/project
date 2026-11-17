import { useEffect, useRef, useState } from 'react'
import { Bird, CircleUserRound, ClipboardCheck, Eye, LogOut, MapPinned, Users } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import SyncStatus from './SyncStatus'

const ROLE_LABELS = { ranger: 'Ranger', supervisor: 'Supervisor', administrator: 'Administrator' }

function greeting(hour = new Date().getHours()) {
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

export default function Header() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)
  const menu = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    function dismiss(event: PointerEvent) {
      if (!menu.current?.contains(event.target as Node)) setOpen(false)
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false)
        trigger.current?.focus()
      }
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('keydown', escape)
    }
  }, [open])

  async function handleLogout() {
    setLoggingOut(true)
    try {
      if (await logout()) navigate('/login', { replace: true })
    } finally {
      setLoggingOut(false)
    }
  }

  return (
    <header className={`relative bg-[url('/assets/loginBackground.png')] bg-cover bg-center text-white ${pathname === '/' ? 'min-h-72 sm:min-h-88' : 'min-h-32'}`}>
      <div className="absolute inset-0 bg-black/40" />
      <div className="relative mx-auto flex max-w-[1200px] items-start justify-between gap-4 px-6 py-7 sm:px-10">
        <Link to="/" className="rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
          <img src="/assets/logo.png" alt="Dharriwaa Elders Group, home" className="w-40 object-contain brightness-0 invert sm:w-56" />
        </Link>
        {user && <div className="flex flex-wrap-reverse items-center justify-end gap-3">
        <SyncStatus />
        <div ref={menu} className="relative">
          <button ref={trigger} type="button" aria-label="Open profile menu" aria-expanded={open} aria-controls="profile-menu" onClick={() => setOpen(!open)} className="cursor-pointer rounded-full bg-black/20 p-1 hover:bg-black/40 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
            <CircleUserRound className="size-12 sm:size-14" strokeWidth={1.8} aria-hidden="true" />
          </button>
          {open && <div id="profile-menu" className="absolute right-0 z-20 mt-3 w-64 rounded-2xl bg-white p-4 text-[#304e34] shadow-xl" onBlur={(event) => { if (!event.currentTarget.parentElement?.contains(event.relatedTarget)) setOpen(false) }}>
            <p className="break-words font-semibold">{user.displayName} ({ROLE_LABELS[user.role]})</p>
            {user.role !== 'ranger' && <Link to="/reviews" onClick={() => setOpen(false)} className="mt-3 flex w-full items-center gap-3 rounded-lg px-3 py-3 hover:bg-[#304e34]/10 focus-visible:outline-2 focus-visible:outline-[#304e34]">
              <ClipboardCheck size={20} aria-hidden="true" />Review flagged observations
            </Link>}
            {user.role !== 'ranger' && <Link to="/species/directory" onClick={() => setOpen(false)} className="mt-3 flex w-full items-center gap-3 rounded-lg px-3 py-3 hover:bg-[#304e34]/10 focus-visible:outline-2 focus-visible:outline-[#304e34]">
              <Eye size={20} aria-hidden="true" />Species directory
            </Link>}
            {user.role === 'administrator' && <Link to="/users" onClick={() => setOpen(false)} className="mt-3 flex w-full items-center gap-3 rounded-lg px-3 py-3 hover:bg-[#304e34]/10 focus-visible:outline-2 focus-visible:outline-[#304e34]">
              <Users size={20} aria-hidden="true" />Manage users
            </Link>}
            {user.role === 'administrator' && <Link to="/species" onClick={() => setOpen(false)} className="mt-3 flex w-full items-center gap-3 rounded-lg px-3 py-3 hover:bg-[#304e34]/10 focus-visible:outline-2 focus-visible:outline-[#304e34]">
              <Bird size={20} aria-hidden="true" />Manage species
            </Link>}
            {user.role === 'administrator' && <Link to="/sites" onClick={() => setOpen(false)} className="mt-3 flex w-full items-center gap-3 rounded-lg px-3 py-3 hover:bg-[#304e34]/10 focus-visible:outline-2 focus-visible:outline-[#304e34]">
              <MapPinned size={20} aria-hidden="true" />Manage sites
            </Link>}
            <button type="button" disabled={loggingOut} onClick={handleLogout} className="mt-3 flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-3 text-left hover:bg-[#304e34]/10 focus-visible:outline-2 focus-visible:outline-[#304e34] disabled:opacity-60">
              <LogOut size={20} aria-hidden="true" />{loggingOut ? 'Logging out…' : 'Log out'}
            </button>
          </div>}
        </div>
        </div>}
      </div>
      {pathname === '/' && <h1 className="relative mx-auto max-w-[1200px] px-6 pt-5 pb-12 text-2xl sm:px-10 sm:pt-8">
        {greeting()},{' '}<span className="mt-1 block break-words text-4xl font-bold sm:text-5xl">{user?.displayName || user?.username || 'Ranger'}</span>
      </h1>}
    </header>
  )
}

