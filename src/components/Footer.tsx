import { NavLink } from 'react-router-dom'
import { House, NotepadText, Map, ChartColumnIncreasing } from 'lucide-react'

export default function Footer() {
  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `flex flex-1 flex-col items-center justify-center gap-[3px] text-[13px] font-[Arial,sans-serif] transition-colors 
      ${
        isActive
          ? 'text-black font-semibold'
          : 'text-[#333333] hover:text-black'
      }
    `

  return (
    <nav className="fixed inset-x-0 bottom-0 z-[100] bg-white rounded-t-[30px] shadow-[0_-2px_5px_rgba(112,112,112,0.15)] pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto flex h-[60px] max-w-[1200px] items-center justify-around">
        <NavLink to="/" end className={linkClass}>
          <House size={25} strokeWidth={1.5} />
          <span>Home</span>
        </NavLink>

        <NavLink to="/records" className={linkClass}>
          <NotepadText size={25} strokeWidth={1.5} />
          <span>Records</span>
        </NavLink>

        <NavLink to="/maps" className={linkClass}>
          <Map size={25} strokeWidth={1.5} />
          <span>Maps</span>
        </NavLink>

        <NavLink to="/report" className={linkClass}>
          <ChartColumnIncreasing size={25} strokeWidth={1.5} />
          <span>Reports</span>
        </NavLink>
      </div>
    </nav>
  )
}