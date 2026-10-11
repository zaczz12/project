import { NavLink } from 'react-router-dom'

export default function Footer() {
  return (
    <nav>
      <NavLink to="/" end>
        Home
      </NavLink>

      <NavLink to="/records">
        Records
      </NavLink>

      <NavLink to="/maps">
        Maps
      </NavLink>

      <NavLink to="/report">
        Report
      </NavLink>
    </nav>
  )
}