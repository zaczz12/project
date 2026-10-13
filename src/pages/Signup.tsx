import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'


export default function Signup() {
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [createdName, setCreatedName] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = new FormData(event.currentTarget)
    const password = String(form.get('password'))
    setMessage('')
    setErrors({})
    if (password !== form.get('confirmPassword')) {
      setErrors({ confirmPassword: 'Your passwords do not match.' })
      return
    }
    setBusy(true)
    try {
      const response = await fetch('/api/auth/signup', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ displayName: form.get('displayName'), username: form.get('username'), email: form.get('email'), password }),
      })
      const result = await response.json()
      if (!response.ok) {
        setErrors(result.errors ?? {})
        setMessage(result.message ?? 'Unable to create your account. Please try again.')
      } else {
        setCreatedName(result.user.displayName)
      }
    } catch {
      setMessage('Unable to connect to the server. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="flex min-h-svh items-center justify-center bg-[url('/assets/loginBackground.png')] bg-cover bg-center bg-no-repeat px-6 py-12 font-[Arial,Helvetica,sans-serif] text-[#252525] max-[600px]:px-4 max-[600px]:py-6">
      <section className="w-full max-w-[604px] rounded-[64px] bg-[#dddbd8]/88 px-12 pt-12 pb-10 max-[600px]:rounded-[36px] max-[600px]:px-6 max-[600px]:pt-10 max-[600px]:pb-8" aria-label="Create a ranger account">
        <Link className="mb-8 flex justify-center border-b border-[#737773] pb-8 [&_img]:h-auto [&_img]:w-90 [&_img]:max-w-full [&_img]:object-contain" to="/login" aria-label="Dharriwaa Elders Group sign in"><img src="/assets/logo.png" alt="Dharriwaa Elders Group" width={360} height={120} /></Link>
        {createdName ? <div className="space-y-4 py-4 text-[#304e34] [&_h2]:text-3xl [&_h2]:font-bold [&_p]:leading-relaxed" role="status"><span className="flex size-16 items-center justify-center rounded-full bg-[#304e34] text-3xl text-white" aria-hidden="true">✓</span><span className="block text-xs font-bold tracking-widest">YOU’RE ALL SET</span><h2>Welcome, {createdName}.</h2><p>Your ranger account has been created. Keep your username and password safe for signing in.</p><Link className="mt-6 flex min-h-14.5 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#304e34] px-4 py-3 text-lg font-semibold text-white hover:bg-[#243e28] focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-[#55735a] disabled:cursor-wait disabled:opacity-70" to="/login">Sign in <span aria-hidden="true">→</span></Link></div> : <div className="[&_h2]:mb-4 [&_h2]:text-4xl [&_h2]:font-bold [&_h2]:text-[#304e34]">
          <h2>Create your account</h2><p className="mb-5 text-lg leading-relaxed text-[#62635f]">Join the Ranger Field Data System</p>
          <form onSubmit={submit} className="[&_fieldset]:min-w-0 [&_fieldset:disabled]:opacity-65 [&_label]:mt-5 [&_label]:mb-1.5 [&_label]:block [&_label]:text-lg [&_label]:font-semibold [&_label]:text-[#747477] [&_input]:min-h-14 [&_input]:w-full [&_input]:rounded-2xl [&_input]:border-[1.5px] [&_input]:border-[#252525] [&_input]:bg-white [&_input]:px-4 [&_input]:py-3 [&_input]:text-lg [&_input]:placeholder:text-[#8b8b92] [&_input:focus-visible]:outline-3 [&_input:focus-visible]:outline-offset-3 [&_input:focus-visible]:outline-[#55735a] [&_input[aria-invalid=true]]:border-[#a3261c]">
            <fieldset disabled={busy}>
              <label htmlFor="displayName">Full name</label><input id="displayName" name="displayName" autoComplete="name" placeholder="Your full name" required maxLength={100} aria-invalid={!!errors.displayName} aria-describedby={errors.displayName ? 'displayName-error' : undefined} />
              {errors.displayName && <p className="mt-1.5 text-sm text-[#a3261c] empty:hidden" id="displayName-error">{errors.displayName}</p>}
              <label htmlFor="username">Username</label><input id="username" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder="e.g. river_ranger" required minLength={3} maxLength={30} pattern="[A-Za-z0-9_]{3,30}" aria-invalid={!!errors.username} aria-describedby="username-help username-error" />
              <p className="mt-1.5 text-xs leading-relaxed text-[#62635f]" id="username-help">3–30 letters, numbers or underscores. You’ll use this to sign in.</p><p className="mt-1.5 text-sm text-[#a3261c] empty:hidden" id="username-error">{errors.username}</p>
              <label htmlFor="email">Email <span className="text-sm font-normal">(optional)</span></label><input id="email" name="email" type="email" autoComplete="email" placeholder="you@example.com" maxLength={254} aria-invalid={!!errors.email} aria-describedby={errors.email ? 'email-error' : undefined} />
              {errors.email && <p className="mt-1.5 text-sm text-[#a3261c] empty:hidden" id="email-error">{errors.email}</p>}
              <label htmlFor="password">Password</label><div className="relative [&_input]:pr-20 [&_button]:absolute [&_button]:right-3 [&_button]:top-3 [&_button]:min-h-8 [&_button]:cursor-pointer [&_button]:rounded-lg [&_button]:px-2 [&_button]:text-sm [&_button]:font-semibold [&_button]:text-[#304e34] [&_button:focus-visible]:outline-3 [&_button:focus-visible]:outline-[#55735a]"><input id="password" name="password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" placeholder="Choose a strong password" required minLength={8} maxLength={128} aria-invalid={!!errors.password} aria-describedby="password-help password-error" /><button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} onClick={() => setShowPassword(!showPassword)}>{showPassword ? 'Hide' : 'Show'}</button></div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#62635f]" id="password-help">At least 8 characters (up to 72 bytes). A few memorable words work well.</p><p className="mt-1.5 text-sm text-[#a3261c] empty:hidden" id="password-error">{errors.password}</p>
              <label htmlFor="confirmPassword">Confirm password</label><input id="confirmPassword" name="confirmPassword" type={showPassword ? 'text' : 'password'} autoComplete="new-password" placeholder="Enter your password again" required minLength={8} maxLength={128} aria-invalid={!!errors.confirmPassword} aria-describedby={errors.confirmPassword ? 'confirmPassword-error' : undefined} />
              {errors.confirmPassword && <p className="mt-1.5 text-sm text-[#a3261c] empty:hidden" id="confirmPassword-error">{errors.confirmPassword}</p>}
              {message && <p className="mt-4 rounded-xl border border-[#d8a99b] bg-[#fff2eb] p-3 text-sm text-[#a3261c]" role="alert">{message}</p>}
              <button className="mt-6 flex min-h-14.5 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#304e34] px-4 py-3 text-lg font-semibold text-white hover:bg-[#243e28] focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-[#55735a] disabled:cursor-wait disabled:opacity-70" type="submit" disabled={busy}>{busy ? 'Creating your account…' : 'Create account'}<span aria-hidden="true">→</span></button>
            </fieldset>
            <p className="mt-3 text-center text-xs text-[#62635f]">Your account is created with ranger access.</p>
          </form>
        </div>}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#737773] pt-4 text-xs text-[#62635f]"><Link className="text-[#304e34] underline underline-offset-3 focus-visible:outline-3 focus-visible:outline-[#55735a]" to="/login">← Already have an account? Sign in</Link><span>Ngarrangarra-li Walaaybaa Rangers</span></div>
      </section>
    </main>
  )
}

