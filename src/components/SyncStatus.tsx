import { CloudCheck, CloudOff, CloudUpload, RefreshCw, TriangleAlert } from 'lucide-react'
import { useSync } from '../sync/SyncContext'

export default function SyncStatus() {
  const { online, syncing, pending, failed, sync } = useSync()

  let icon = <CloudCheck size={18} aria-hidden="true" />
  let label = 'Up to date'
  if (!online) {
    icon = <CloudOff size={18} aria-hidden="true" />
    label = pending ? `Offline · ${pending} waiting` : 'Offline'
  } else if (syncing) {
    icon = <RefreshCw size={18} className="animate-spin" aria-hidden="true" />
    label = 'Syncing…'
  } else if (failed) {
    icon = <TriangleAlert size={18} aria-hidden="true" />
    label = `${failed} failed`
  } else if (pending) {
    icon = <CloudUpload size={18} aria-hidden="true" />
    label = `${pending} to upload`
  }

  return (
    <div className="flex items-center overflow-hidden whitespace-nowrap rounded-full bg-black/30 text-sm font-semibold text-white" role="status">
      <span className="flex items-center gap-2 px-3 py-2">{icon}{label}</span>
      {online && (
        <button
          type="button"
          disabled={syncing}
          onClick={() => void sync()}
          className="min-h-10 cursor-pointer border-l border-white/30 px-3 hover:bg-black/30 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white disabled:cursor-wait disabled:opacity-60"
        >
          Sync now
        </button>
      )}
    </div>
  )
}
