import { useEffect, useRef, useState } from 'react'

export default function UnsyncedRecordsDialog({ count, onSync, onClose }: {
  count: number
  onSync: () => Promise<boolean>
  onClose: (proceed: boolean) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [syncing, setSyncing] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => { dialog.current?.showModal() }, [])

  async function syncFirst() {
    setSyncing(true)
    setError('')
    try {
      if (await onSync()) onClose(true)
      else setError('Some records are still unsynchronised. Check your connection and review Records for upload errors, then try again.')
    } catch {
      setError('Unable to sync records. Check your connection and try again.')
    } finally {
      setSyncing(false)
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby="unsynced-title" aria-describedby="unsynced-description" onCancel={(event) => { event.preventDefault(); if (!syncing) onClose(false) }} className="m-auto w-full max-w-lg rounded-2xl bg-white p-6 text-[#304e34] shadow-xl backdrop:bg-black/50">
      <h2 id="unsynced-title" className="text-2xl font-bold">Unsynchronised records</h2>
      <p id="unsynced-description" className="mt-3">{count} {count === 1 ? 'record has' : 'records have'} not been uploaded. Sync before logging out or switching user. If you leave without syncing, these records stay on this device until you log in again.</p>
      {error && <p role="alert" className="mt-3 text-[#a3261c]">{error}</p>}
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button autoFocus type="button" disabled={syncing} onClick={() => onClose(false)} className="rounded-lg border px-4 py-2 disabled:opacity-60">Cancel</button>
        <button type="button" disabled={syncing} onClick={() => onClose(true)} className="rounded-lg border px-4 py-2 disabled:opacity-60">Continue without syncing</button>
        <button type="button" disabled={syncing} onClick={() => void syncFirst()} className="rounded-lg bg-[#304e34] px-4 py-2 text-white disabled:opacity-60">{syncing ? 'Syncing…' : 'Sync first'}</button>
      </div>
    </dialog>
  )
}
