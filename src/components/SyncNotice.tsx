import { CircleCheck, TriangleAlert, X } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { useSync } from '../sync/SyncContext'

const noticeStyle = 'mx-4 mt-4 flex items-start gap-2 rounded-lg border px-3 py-2.5 text-sm font-semibold sm:mx-6'
const warningStyle = `${noticeStyle} border-[#e3c48f] bg-[#fdf6e7] text-[#6b4a12]`

const plural = (count: number) => (count === 1 ? 'observation' : 'observations')

export default function SyncNotice() {
  const { lastResult, dismiss } = useSync()
  const { logout } = useAuth()
  const navigate = useNavigate()

  if (!lastResult) return null

  const close = (
    <button type="button" onClick={dismiss} aria-label="Dismiss" className="ml-auto cursor-pointer rounded p-0.5 hover:bg-black/10">
      <X size={16} aria-hidden="true" />
    </button>
  )

  if (lastResult.needsLogin) {
    return (
      <div role="alert" className={warningStyle}>
        <TriangleAlert size={18} className="shrink-0" aria-hidden="true" />
        <span>Your login has expired. Observations saved on this device are kept and will upload after you log in again.</span>
        <button
          type="button"
          onClick={async () => {
            if (await logout()) {
              dismiss()
              navigate('/login', { replace: true })
            }
          }}
          className="ml-auto shrink-0 cursor-pointer rounded-md bg-[#304e34] px-3 py-1 text-white hover:bg-[#243e28]"
        >
          Log in again
        </button>
      </div>
    )
  }

  if (lastResult.conflicts.length || lastResult.failed) {
    return (
      <div role="alert" className={warningStyle}>
        <TriangleAlert size={18} className="shrink-0" aria-hidden="true" />
        <div className="space-y-1">
          {lastResult.conflicts.map((message) => <p key={message}>{message}</p>)}
          {lastResult.failed > 0 && (
            <p>
              {lastResult.failed} {plural(lastResult.failed)} could not be uploaded.{' '}
              <Link to="/records" onClick={dismiss} className="underline">See Records</Link> to fix and try again.
            </p>
          )}
        </div>
        {close}
      </div>
    )
  }

  return (
    <div role="status" className={`${noticeStyle} border-[#b9cbb5] bg-[#eef3ec] text-[#304e34]`}>
      <CircleCheck size={18} className="shrink-0" aria-hidden="true" />
      <span>{lastResult.synced} {plural(lastResult.synced)} uploaded.</span>
      {close}
    </div>
  )
}
