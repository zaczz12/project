import { useEffect, useState } from 'react'
import { History } from 'lucide-react'
import { errorMessage } from '../helper/api'
import { getObservationHistory } from '../helper/observationsApi'
import type { HistoryEntry } from '../types/observation'

const ACTION_LABELS: Record<HistoryEntry['action'], string> = {
  created: 'Created',
  updated: 'Edited',
  deleted: 'Deleted',
  conflict_copy: 'Not kept (sync conflict)',
}

function formatTime(value: string) {
  return new Date(value).toLocaleString('en-AU', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

// Read only list of every saved version of an observation, for supervisors and administrators
export default function ObservationHistory({ observationId }: { observationId: string }) {
  const [entries, setEntries] = useState<HistoryEntry[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    getObservationHistory(observationId)
      .then((list) => {
        if (active) setEntries(list)
      })
      .catch((err: unknown) => {
        if (active) setError(errorMessage(err))
      })
    return () => {active = false}
  }, [observationId])

  return (
    <details className="rounded-xl border border-[#dce2d8] bg-white px-4 py-3">
      <summary className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-[#36553a]">
        <History size={18} aria-hidden="true" />Edit history
      </summary>

      {error && <p role="alert" className="mt-3 text-sm text-[#7a2620]">{error}</p>}
      {!error && !entries && <p className="mt-3 text-sm text-[#52634f]">Loading history...</p>}
      {entries?.length === 0 && <p className="mt-3 text-sm text-[#52634f]">No history has been recorded yet.</p>}

      {entries && entries.length > 0 && (
        <ol className="mt-3 space-y-2">
          {entries.map((entry) => (
            <li
              key={entry.id}
              className={`rounded-lg px-3 py-2 text-sm ${entry.action === 'conflict_copy' ? 'bg-[#fff2eb] text-[#7a2620]' : 'bg-[#f0f2ef] text-[#243c29]'}`}
            >
              <p className="font-semibold">
                Version {entry.version}: {ACTION_LABELS[entry.action]}
              </p>
              <p>
                {entry.changedByName || 'Unknown user'}, {formatTime(entry.changedAt)}
              </p>
            </li>
          ))}
        </ol>
      )}
    </details>
  )
}
