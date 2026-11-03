  import { useState, type FormEvent, type ReactNode } from 'react'
  import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
  import { AuthError, OFFLINE_MESSAGE } from '../auth/api'
  import { useAuth } from '../auth/AuthContext'
  import ShowPasswordButton from '../components/ShowPasswordButton'

  type LoginFieldProps = {
    id: string
    label: string
    name: string
    type: 'text' | 'password'
    autoComplete: 'username' | 'current-password'
    placeholder: string
    children: ReactNode
  }

  const buttonFocusClasses =
    'focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-[#55735a]'

  function LoginField({
    id,
    label,
    name,
    type,
    autoComplete,
    placeholder,
    children,
  }: LoginFieldProps) {
    const [shown, setShown] = useState(false)
    const isPassword = type === 'password'

    return (
      <div className="mb-5.5">
        <label
          className="mb-1.25 block text-xl font-semibold text-[#616163] max-[600px]:text-lg"
          htmlFor={id}
        >
          {label}
        </label>
        <div className="flex min-h-14.5 items-center gap-4 rounded-2xl border-[1.5px] border-[#252525] bg-white px-4 py-2.5 focus-within:outline-3 focus-within:outline-offset-3 focus-within:outline-[#55735a]">
          <svg
            className="size-7 shrink-0"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            aria-hidden="true"
          >
            {children}
          </svg>
          <input
            className="min-w-0 w-full border-0 bg-transparent text-[21px] outline-none placeholder:text-[#8b8b92] placeholder:opacity-100 max-[600px]:text-[17px]"
            id={id}
            name={name}
            type={isPassword && !shown ? 'password' : 'text'}
            autoComplete={autoComplete}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder={placeholder}
            required
          />
          {isPassword && <ShowPasswordButton shown={shown} onToggle={() => setShown((s) => !s)} />}
        </div>
      </div>
    )
  }

  export default function Login() {
    const { user, loading, login } = useAuth()
    const navigate = useNavigate()
    const location = useLocation()
    const [message, setMessage] = useState('')
    const [isError, setIsError] = useState(false)
    const [submitting, setSubmitting] = useState(false)

    const from = (location.state as { from?: string } | null)?.from ?? '/'

    if (!loading && user) return <Navigate to={from} replace />

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
      event.preventDefault()
      const form = new FormData(event.currentTarget)
      setSubmitting(true)
      setMessage('')
      try {
        await login(String(form.get('username')), String(form.get('password')))
        navigate(from, { replace: true })
      } catch (err) {
        setIsError(true)
        setMessage(err instanceof AuthError ? err.message : OFFLINE_MESSAGE)
      } finally {
        setSubmitting(false)
      }
    }

    function handleForgotPassword() {
      setIsError(false)
      setMessage('Please ask your manager to reset your password.')
    }

    return (
      <main
        className="flex items-center justify-center min-h-svh px-6 py-12 font-[Arial,Helvetica,sans-serif] text-[#252525] max-[600px]:px-4 max-[600px]:py-6 
        bg-[repeating-radial-gradient(circle_at_0_0,_transparent_0,#f5f0e9d9_11px),repeating-linear-gradient(#cccb8d2e),linear-gradient(135deg,#f5f0e9_0%,#e6eadf_54%,#cad8c7_100%)]"
      >

      <div className="flex w-full max-w-[1208px] justify-center">
        <div className="relative hidden min-w-0 overflow-hidden rounded-l-[64px] md:block md:w-1/2 md:flex-none">
          <img src = "assets/loginBackground.png" 
          alt="background image"
          className="absolute h-full w-full object-cover object-[47%_center]"/>
        </div>

        <section
          className="w-full max-w-[604px] min-w-0 rounded-[64px] md:w-1/2 md:max-w-none md:flex-none md:rounded-l-none bg-[#faf9f6] shadow-[0_15px_45px_rgba(61,152,77,0.05)] px-12 pt-15 pb-15 max-[600px]:rounded-[36px] max-[600px]:px-6 max-[600px]:pt-10 max-[600px]:pb-8"
          aria-labelledby="login-heading"
        >
          <div className="mb-8.5 flex justify-center border-b border-[#737773] pb-8.5 max-[600px]:mb-6.5 max-[600px]:pb-6.5">
            <img
              className="h-auto w-105 max-w-full object-contain"
              src="/assets/image.png"
              alt="Dharriwaa Elders Group"
            />
          </div>

          <h1
            className="mb-4.5 text-[46px] leading-[1.2] font-bold text-[#304e34] max-[600px]:text-4xl"
            id="login-heading"
          >
            Sign in
          </h1>
          <p className="mb-5 text-[21px] leading-[1.4] text-[#616163] max-[600px]:text-[17px]">
            Access the Ranger Field Data System
          </p>

          <form onSubmit={handleSubmit}>
            <LoginField
              id="login-username"
              label="Username"
              name="username"
              type="text"
              autoComplete="username"
              placeholder="Your username"
            >
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21a8 8 0 0 1 16 0" />
            </LoginField>

            <LoginField
              id="login-password"
              label="Password"
              name="password"
              type="password"
              autoComplete="current-password"
              placeholder="Your password"
            >
              <rect x="2" y="10" width="20" height="12" rx="2" />
              <path d="M7 10V6a5 5 0 0 1 10 0v4" />
            </LoginField>

            <button
              className={`mt-1 min-h-14.5 w-full cursor-pointer rounded-2xl border-0 bg-[#304e34] text-lg font-semibold text-white hover:bg-[#243e28] disabled:cursor-wait disabled:opacity-70 ${buttonFocusClasses}`}
              type="submit"
              disabled={submitting}
            >
              {submitting ? 'Signing in…' : <>Sign in <span aria-hidden="true">→</span></>}
            </button>

            <div className="flex items-center justify-between gap-4 border-b border-[#737773] pt-4.5 pb-3.5 text-base max-[600px]:flex-wrap max-[600px]:gap-3 max-[600px]:text-sm">
              <p className="text-[#62635f]">
                Don't have an account?{' '}
                <Link to="/signup" className={`text-[#304e34] underline underline-offset-3 ${buttonFocusClasses}`}>Sign up</Link>
              </p>
              <button
                className={`cursor-pointer border-0 bg-transparent p-0 text-[#5d7561] underline underline-offset-3 ${buttonFocusClasses}`}
                type="button"
                onClick={handleForgotPassword}
              >
                Forgot password?
              </button>
            </div>
            {message && (
              <p
                className={`mt-4 leading-normal ${isError ? 'font-semibold text-[#a3261c]' : 'text-[#304e34]'}`}
                role={isError ? 'alert' : 'status'}
              >
                {message}
              </p>
            )}
          </form>
        </section>
        </div>
      </main>
    )
  }
