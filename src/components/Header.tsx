import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

const ROLE_LABELS = { ranger: 'Ranger', supervisor: 'Supervisor', administrator: 'Administrator' }

export default function Header() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  async function handleLogout() {
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <header>
      <div>Ngarrangarra-li Walaaybaa Rangers</div>
      <div>
        {user && (
          <span>
            {user.displayName} ({ROLE_LABELS[user.role]})
          </span>
        )}
        <button type="button" className="profile-button" onClick={handleLogout}>
          Log out
        </button>
      </div>
    </header>
  )
}
