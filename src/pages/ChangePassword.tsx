import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { AuthError, changePassword, OFFLINE_MESSAGE } from '../auth/api'
import { useAuth } from '../auth/AuthContext'
import ShowPasswordButton from '../components/ShowPasswordButton'

function PasswordField({ id, label, autoComplete }: { id: string; label: string; autoComplete: string }) {
  const [shown, setShown] = useState(false)

  return (
    <div className="mb-5">
      <label className="block text-xl font-semibold text-[#747477]" htmlFor={id}>
        {label}
      </label>
      <div className="mt-1.5 flex min-h-14 items-center gap-3 rounded-2xl border-[1.5px] border-[#252525] bg-white px-4 focus-within:outline-3 focus-within:outline-offset-3 focus-within:outline-[#55735a]">
        <input
          className="min-w-0 w-full border-0 bg-transparent text-xl outline-none"
          id={id}
          name={id}
          type={shown ? 'text' : 'password'}
          autoComplete={autoComplete}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required
        />
        <ShowPasswordButton shown={shown} onToggle={() => setShown((s) => !s)} />
      </div>
    </div>
  )
}

export default function ChangePassword() {
  const { user, updateUser, logout } = useAuth()
  const navigate = useNavigate()
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const newPassword = String(form.get('newPassword'))
    if (newPassword !== String(form.get('confirmPassword'))) {
      setMessage('The new passwords do not match.')
      return
    }
    setSubmitting(true)
    setMessage('')
    try {
      const { user: updated } = await changePassword(String(form.get('currentPassword')), newPassword)
      updateUser(updated)
      navigate('/', { replace: true })
    } catch (err) {
      setMessage(err instanceof AuthError ? err.message : OFFLINE_MESSAGE)
    } finally {
      setSubmitting(false)
    }
  }

  async function handleLogout() {
    if (await logout()) navigate('/login', { replace: true })
  }

  return (
    <main className="flex min-h-svh items-center justify-center bg-[url('/assets/loginBackground.png')] bg-cover bg-center px-6 py-12 font-[Arial,Helvetica,sans-serif] text-[#252525] max-[600px]:px-4">
      <section
        className="w-full max-w-[604px] rounded-[48px] bg-[#dddbd8]/90 px-12 py-14 max-[600px]:rounded-[32px] max-[600px]:px-6 max-[600px]:py-9"
        aria-labelledby="change-password-heading"
      >
        <h1 className="mb-3 text-4xl font-bold text-[#304e34]" id="change-password-heading">
          Choose a new password
        </h1>
        <p className="mb-6 text-xl leading-snug text-[#5f5f63]">
          {user ? `Hi ${user.displayName}, ` : ''}please choose your own password before you start. Two or three
          words together work well, like a place and an animal.
        </p>

        <form onSubmit={handleSubmit}>
          <PasswordField id="currentPassword" label="Current password" autoComplete="current-password" />
          <PasswordField id="newPassword" label="New password" autoComplete="new-password" />
          <PasswordField id="confirmPassword" label="Type the new password again" autoComplete="new-password" />

          <button
            className="mt-1 min-h-14 w-full cursor-pointer rounded-2xl border-0 bg-[#304e34] text-lg font-semibold text-white hover:bg-[#243e28] disabled:cursor-wait disabled:opacity-70"
            type="submit"
            disabled={submitting}
          >
            {submitting ? 'Saving…' : 'Save new password'}
          </button>

          {message && (
            <p className="mt-4 font-semibold leading-normal text-[#a3261c]" role="alert">
              {message}
            </p>
          )}

          <button
            className="mt-5 cursor-pointer border-0 bg-transparent p-0 text-base text-[#5d7561] underline underline-offset-3"
            type="button"
            onClick={handleLogout}
          >
            Log out
          </button>
        </form>
      </section>
    </main>
  )
}
