import { useEffect, useState, type FormEvent } from 'react'
import { KeyRound, UserPlus, Users } from 'lucide-react'
import type { UserRole } from '../auth/api'
import { useAuth } from '../auth/AuthContext'
import { errorMessage } from '../helper/api'
import { createUser, listUsers, setUserPassword, updateUser, type ManagedUser } from '../helper/usersApi'

const ROLE_LABELS: Record<UserRole, string> = { ranger: 'Ranger', supervisor: 'Supervisor', administrator: 'Administrator' }
const ROLES = Object.keys(ROLE_LABELS) as UserRole[]

// Same styles as the Records page
const panelStyle = 'overflow-hidden rounded-xl border border-[#dfe4dc] bg-[#d7d7d7]'
const panelHeadingStyle = 'flex flex-wrap items-center gap-2 bg-[#e5ebe1] px-4 py-3'
const buttonStyle =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#36553a] disabled:cursor-not-allowed disabled:opacity-50'
const primaryButton = `${buttonStyle} bg-[#304e34] text-white hover:bg-[#243e28]`
const secondaryButton = `${buttonStyle} border border-[#91a390] bg-[#e0e5dc] text-[#36553a] hover:bg-[#d1dbcc]`
const dangerButton = `${buttonStyle} border border-[#d8a99b] bg-white text-[#a3261c] hover:bg-[#fff2eb]`
const badgeStyle = 'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold'
const inputStyle =
  'mt-1 min-h-11 w-full rounded-lg border border-[#91a390] bg-white px-3 text-base outline-none focus:outline-2 focus:outline-[#36553a]'
const labelStyle = 'block text-sm font-semibold text-[#36553a]'

function TemporaryCheckbox({ name }: { name: string }) {
  return (
    <label className="flex items-start gap-2 text-sm text-[#36553a]">
      <input type="checkbox" name={name} defaultChecked className="mt-1 size-4 accent-[#304e34]" />
      Ask them to choose their own password when they next log in
    </label>
  )
}

function AddUserForm({ onCreated }: { onCreated: (user: ManagedUser) => void }) {
  const [message, setMessage] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    setSaving(true)
    setMessage(null)
    try {
      const user = await createUser({
        displayName: String(form.get('displayName')),
        username: String(form.get('username')),
        email: String(form.get('email')) || undefined,
        role: String(form.get('role')) as UserRole,
        password: String(form.get('password')),
        temporary: form.get('temporary') === 'on',
      })
      formElement.reset()
      onCreated(user)
    } catch (err) {
      setMessage(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className={panelStyle} aria-labelledby="add-user-heading">
      <div className={panelHeadingStyle}>
        <UserPlus size={20} aria-hidden="true" />
        <h2 id="add-user-heading" className="font-semibold">Add a staff member</h2>
      </div>
      <form onSubmit={handleSubmit} className="grid gap-4 p-4 sm:grid-cols-2">
        <label className={labelStyle}>
          Name
          <input name="displayName" required className={inputStyle} />
        </label>
        <label className={labelStyle}>
          Username
          <input name="username" required autoCapitalize="none" autoCorrect="off" spellCheck={false} className={inputStyle} />
        </label>
        <label className={labelStyle}>
          Email (optional)
          <input name="email" type="email" className={inputStyle} />
        </label>
        <label className={labelStyle}>
          Role
          <select name="role" defaultValue="ranger" className={inputStyle}>
            {ROLES.map((role) => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}
          </select>
        </label>
        <label className={`${labelStyle} sm:col-span-2`}>
          Password
          <input name="password" type="text" required autoComplete="off" autoCapitalize="none" className={inputStyle} />
        </label>
        <div className="sm:col-span-2"><TemporaryCheckbox name="temporary" /></div>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <button type="submit" disabled={saving} className={primaryButton}>{saving ? 'Adding…' : 'Add staff member'}</button>
          {message && <p role="alert" className="font-semibold text-[#a3261c]">{message}</p>}
        </div>
      </form>
    </section>
  )
}

function UserCard({ user, isSelf, onChanged }: { user: ManagedUser; isSelf: boolean; onChanged: (user: ManagedUser) => void }) {
  const [resetting, setResetting] = useState(false)
  const [confirmingDeactivate, setConfirmingDeactivate] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function run(action: () => Promise<ManagedUser>, done?: string) {
    setBusy(true)
    setMessage(null)
    try {
      onChanged(await action())
      if (done) setMessage(done)
      return true
    } catch (err) {
      setMessage(errorMessage(err))
      return false
    } finally {
      setBusy(false)
    }
  }

  async function handleReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const ok = await run(
      () => setUserPassword(user.id, String(form.get('password')), form.get('temporary') === 'on'),
      'Password changed. Give the new password to them in person.',
    )
    if (ok) setResetting(false)
  }

  return (
    <li className="rounded-xl border border-[#dfe4dc] bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-lg font-semibold text-[#304e34]">{user.displayName}{isSelf && ' (you)'}</p>
          <p className="text-sm text-[#5f5f63]">@{user.username}{user.email && ` · ${user.email}`}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {!user.isActive && <span className={`${badgeStyle} bg-[#f6ded7] text-[#a3261c]`}>Deactivated</span>}
            {user.mustChangePassword && <span className={`${badgeStyle} bg-[#f3ecd2] text-[#6b5a1e]`}>Must choose a new password</span>}
          </div>
        </div>
        <label className={labelStyle}>
          Role
          <select
            aria-label={`Role for ${user.displayName}`}
            value={user.role}
            disabled={isSelf || busy}
            onChange={(event) => run(() => updateUser(user.id, { role: event.target.value as UserRole }))}
            className={inputStyle}
          >
            {ROLES.map((role) => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}
          </select>
        </label>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className={secondaryButton} disabled={busy} onClick={() => setResetting(!resetting)}>
          <KeyRound size={16} aria-hidden="true" />Reset password
        </button>
        {user.isActive ? (
          !isSelf && (confirmingDeactivate ? (
            <>
              <button type="button" className={dangerButton} disabled={busy} onClick={() => run(() => updateUser(user.id, { isActive: false })).then(() => setConfirmingDeactivate(false))}>
                Yes, deactivate {user.displayName}
              </button>
              <button type="button" className={secondaryButton} onClick={() => setConfirmingDeactivate(false)}>Cancel</button>
            </>
          ) : (
            <button type="button" className={dangerButton} disabled={busy} onClick={() => setConfirmingDeactivate(true)}>Deactivate</button>
          ))
        ) : (
          <button type="button" className={secondaryButton} disabled={busy} onClick={() => run(() => updateUser(user.id, { isActive: true }))}>Reactivate</button>
        )}
      </div>

      {resetting && (
        <form onSubmit={handleReset} className="mt-3 grid gap-3 rounded-lg bg-[#f2f4f0] p-3">
          <label className={labelStyle}>
            New password for {user.displayName}
            <input name="password" type="text" required autoComplete="off" autoCapitalize="none" className={inputStyle} />
          </label>
          <TemporaryCheckbox name="temporary" />
          <div><button type="submit" disabled={busy} className={primaryButton}>Save new password</button></div>
        </form>
      )}

      {message && <p role="status" className="mt-3 text-sm font-semibold text-[#36553a]">{message}</p>}
    </li>
  )
}

export default function ManageUsers() {
  const { user: me } = useAuth()
  const [users, setUsers] = useState<ManagedUser[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    listUsers()
      .then(setUsers)
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false))
  }, [])

  function replace(updated: ManagedUser) {
    setUsers((current) => current.map((u) => (u.id === updated.id ? updated : u)))
  }

  return (
    <section className="mx-auto grid max-w-4xl gap-6 px-6 py-8 pb-24">
      <div className="flex items-center gap-3">
        <Users size={28} className="text-[#304e34]" aria-hidden="true" />
        <h1 className="text-3xl font-bold text-[#304e34]">Manage users</h1>
      </div>

      <AddUserForm onCreated={(created) => setUsers((current) => [...current, created])} />

      <section className={panelStyle} aria-labelledby="staff-heading">
        <div className={panelHeadingStyle}>
          <h2 id="staff-heading" className="font-semibold">Staff ({users.length})</h2>
        </div>
        <div className="p-4">
          {loading && <p>Loading staff…</p>}
          {error && <p role="alert" className="font-semibold text-[#a3261c]">{error}</p>}
          <ul className="grid gap-3">
            {users.map((u) => <UserCard key={u.id} user={u} isSelf={u.id === me?.id} onChanged={replace} />)}
          </ul>
        </div>
      </section>
    </section>
  )
}
