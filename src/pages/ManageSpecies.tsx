import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Bird, CircleCheck, Pencil, Plus, TriangleAlert } from 'lucide-react'
import { Link } from 'react-router-dom'
import {
  badgeStyle,
  dangerButton,
  inputStyle,
  labelStyle,
  panelHeadingStyle,
  panelStyle,
  primaryButton,
  secondaryButton,
} from '../components/manageStyles'
import { errorMessage } from '../helper/api'
import {
  GROUP_LABELS,
  addSpecies,
  listAllSpecies,
  updateSpecies,
  type ManagedSpecies,
  type SpeciesChanges,
  type SpeciesFields,
  type SpeciesGroup,
} from '../helper/referenceApi'

const GROUPS = Object.keys(GROUP_LABELS) as SpeciesGroup[]

function formatDate(value: string) {
  return new Date(value).toLocaleDateString('en-AU', { dateStyle: 'medium' })
}

function fieldsFrom(form: FormData): SpeciesFields {
  const text = (name: string) => String(form.get(name) ?? '').trim()
  return {
    commonName: text('commonName'),
    group: text('group') as SpeciesGroup,
    scientificName: text('scientificName') || null,
    gamilaraayYuwaalaraayName: text('gamilaraayYuwaalaraayName') || null,
  }
}

// The same fields are used to add and to edit a species
function SpeciesInputs({ species, idPrefix }: { species?: ManagedSpecies; idPrefix: string }) {
  return (
    <>
      <label className={labelStyle} htmlFor={`${idPrefix}-commonName`}>
        Common name
        <input id={`${idPrefix}-commonName`} name="commonName" required defaultValue={species?.commonName} className={inputStyle} />
      </label>
      <label className={labelStyle} htmlFor={`${idPrefix}-group`}>
        Group
        <select id={`${idPrefix}-group`} name="group" defaultValue={species?.group ?? 'bird'} className={inputStyle}>
          {GROUPS.map((group) => <option key={group} value={group}>{GROUP_LABELS[group]}</option>)}
        </select>
      </label>
      <label className={labelStyle} htmlFor={`${idPrefix}-scientificName`}>
        Scientific name (optional)
        <input id={`${idPrefix}-scientificName`} name="scientificName" defaultValue={species?.scientificName ?? ''} className={`${inputStyle} italic`} />
      </label>
      <label className={labelStyle} htmlFor={`${idPrefix}-gamilaraayYuwaalaraayName`}>
        Gamilaraay/Yuwaalaraay name (optional)
        <input id={`${idPrefix}-gamilaraayYuwaalaraayName`} name="gamilaraayYuwaalaraayName" defaultValue={species?.gamilaraayYuwaalaraayName ?? ''} className={inputStyle} />
      </label>
    </>
  )
}

function AddSpeciesForm({ known, onAdded }: { known: ManagedSpecies[]; onAdded: () => Promise<void> }) {
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null)
  const [saving, setSaving] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formElement = event.currentTarget
    const fields = fieldsFrom(new FormData(formElement))
    setSaving(true)
    setMessage(null)
    try {
      const saved = await addSpecies(fields)
      // Adding a name that is already in the group returns the existing species
      const existing = known.find((s) => s.id === saved.id)
      if (existing) {
        setMessage({ text: `${existing.commonName} is already in the list${existing.isActive ? '' : ' (archived)'}.`, error: true })
      } else {
        formElement.reset()
        setMessage({ text: `${saved.commonName} added.`, error: false })
        await onAdded()
      }
    } catch (err) {
      setMessage({ text: errorMessage(err), error: true })
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className={panelStyle} aria-labelledby="add-species-heading">
      <div className={panelHeadingStyle}>
        <Plus size={20} aria-hidden="true" />
        <h2 id="add-species-heading" className="font-semibold">Add a species</h2>
      </div>
      <form onSubmit={handleSubmit} className="grid gap-4 p-4 sm:grid-cols-2">
        <SpeciesInputs idPrefix="new-species" />
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <button type="submit" disabled={saving} className={primaryButton}>{saving ? 'Adding…' : 'Add species'}</button>
          {message && (
            <p role={message.error ? 'alert' : 'status'} className={`font-semibold ${message.error ? 'text-[#a3261c]' : 'text-[#36553a]'}`}>
              {message.text}
            </p>
          )}
        </div>
      </form>
    </section>
  )
}

function SpeciesCard({ species, onChanged }: { species: ManagedSpecies; onChanged: (species: ManagedSpecies) => void }) {
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  async function save(changes: SpeciesChanges) {
    setBusy(true)
    setMessage(null)
    try {
      onChanged(await updateSpecies(species.id, changes))
      return true
    } catch (err) {
      setMessage(errorMessage(err))
      return false
    } finally {
      setBusy(false)
    }
  }

  async function handleEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (await save(fieldsFrom(new FormData(event.currentTarget)))) setEditing(false)
  }

  return (
    <li className="rounded-xl border border-[#dfe4dc] bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-lg font-semibold text-[#304e34]">{species.commonName}</p>
          {species.scientificName && <p className="text-sm italic text-[#5f5f63]">{species.scientificName}</p>}
          {species.gamilaraayYuwaalaraayName && <p className="text-sm text-[#5f5f63]">{species.gamilaraayYuwaalaraayName}</p>}
          <div className="mt-2 flex flex-wrap gap-2">
            <span className={`${badgeStyle} bg-[#e5ebe1] text-[#36553a]`}>{GROUP_LABELS[species.group]}</span>
            {!species.isActive && <span className={`${badgeStyle} bg-[#f6ded7] text-[#a3261c]`}>Archived</span>}
            {species.needsReview && (
              <span className={`${badgeStyle} bg-[#f3ecd2] text-[#6b5a1e]`}>
                <TriangleAlert size={14} aria-hidden="true" />Needs review
              </span>
            )}
          </div>
          {species.needsReview && (
            <p className="mt-2 text-sm text-[#5f5f63]">
              Added by {species.createdByName ?? 'a staff member'} on {formatDate(species.createdAt)}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {species.needsReview && (
            <button type="button" disabled={busy} onClick={() => void save({ needsReview: false })} className={primaryButton} aria-label={`Approve ${species.commonName}`}>
              <CircleCheck size={16} aria-hidden="true" />Approve
            </button>
          )}
          <button type="button" disabled={busy} onClick={() => setEditing(!editing)} className={secondaryButton} aria-label={`Edit ${species.commonName}`} aria-expanded={editing}>
            <Pencil size={16} aria-hidden="true" />Edit
          </button>
          {species.isActive ? (
            <button type="button" disabled={busy} onClick={() => void save({ isActive: false })} className={dangerButton} aria-label={`Archive ${species.commonName}`}>
              Archive
            </button>
          ) : (
            <button type="button" disabled={busy} onClick={() => void save({ isActive: true })} className={secondaryButton} aria-label={`Restore ${species.commonName}`}>
              Restore
            </button>
          )}
        </div>
      </div>

      {editing && (
        <form onSubmit={handleEdit} className="mt-3 grid gap-3 rounded-lg bg-[#f2f4f0] p-3 sm:grid-cols-2">
          <SpeciesInputs species={species} idPrefix={`species-${species.id}`} />
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <button type="submit" disabled={busy} className={primaryButton}>Save changes</button>
            <button type="button" onClick={() => setEditing(false)} className={secondaryButton}>Cancel</button>
          </div>
        </form>
      )}

      {message && <p role="alert" className="mt-3 text-sm font-semibold text-[#a3261c]">{message}</p>}
    </li>
  )
}

// Administrators keep the species list used by species fields on the observation form (W18DAPPLE-22).
// Species Rangers add from the form or offline sync are listed first to be checked.
export default function ManageSpecies() {
  const [species, setSpecies] = useState<ManagedSpecies[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [group, setGroup] = useState<SpeciesGroup | 'all'>('all')
  const [showArchived, setShowArchived] = useState(false)

  useEffect(() => {
    listAllSpecies()
      .then(setSpecies)
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false))
  }, [])

  // After adding, so the new species shows with everything the list has
  async function reload() {
    try {
      setSpecies(await listAllSpecies())
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  function replace(updated: ManagedSpecies) {
    setSpecies((current) => current.map((s) => (s.id === updated.id ? updated : s)))
  }

  const toReview = species.filter((s) => s.needsReview)
  const shown = useMemo(() => {
    const term = search.trim().toLowerCase()
    return species.filter(
      (s) =>
        !s.needsReview &&
        (showArchived || s.isActive) &&
        (group === 'all' || s.group === group) &&
        (!term ||
          [s.commonName, s.scientificName, s.gamilaraayYuwaalaraayName].some((name) => name?.toLowerCase().includes(term))),
    )
  }, [species, search, group, showArchived])

  return (
    <section className="mx-auto grid max-w-4xl gap-6 px-6 py-8 pb-24">
      <div className="flex items-center gap-3">
        <Bird size={28} className="text-[#304e34]" aria-hidden="true" />
        <h1 className="text-3xl font-bold text-[#304e34]">Manage species</h1>
      </div>
      <p className="text-[#5f5f63]">
        These are the species Rangers choose from when recording observations. Archived species are no longer offered,
        but observations that used them keep them.{' '}
        <Link to="/species/directory" className="font-semibold text-[#36553a] underline">See how often each species has been recorded</Link>.
      </p>

      {error && <p role="alert" className="font-semibold text-[#a3261c]">{error}</p>}

      {toReview.length > 0 && (
        <section className={panelStyle} aria-labelledby="review-species-heading">
          <div className={panelHeadingStyle}>
            <TriangleAlert size={20} aria-hidden="true" />
            <h2 id="review-species-heading" className="font-semibold">Needs review ({toReview.length})</h2>
          </div>
          <div className="grid gap-3 p-4">
            <p className="text-sm text-[#36553a]">
              Added by staff from the observation form. They can already be used. Check the name and group, fix them if
              needed, then approve, or archive any that are mistakes.
            </p>
            <ul className="grid gap-3">
              {toReview.map((s) => <SpeciesCard key={s.id} species={s} onChanged={replace} />)}
            </ul>
          </div>
        </section>
      )}

      <AddSpeciesForm known={species} onAdded={reload} />

      <section className={panelStyle} aria-labelledby="species-heading">
        <div className={panelHeadingStyle}>
          <h2 id="species-heading" className="font-semibold">Species ({shown.length})</h2>
        </div>
        <div className="grid gap-4 p-4">
          <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
            <label className={labelStyle}>
              Search
              <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} className={inputStyle} />
            </label>
            <label className={labelStyle}>
              Group
              <select value={group} onChange={(event) => setGroup(event.target.value as SpeciesGroup | 'all')} className={inputStyle}>
                <option value="all">All groups</option>
                {GROUPS.map((g) => <option key={g} value={g}>{GROUP_LABELS[g]}</option>)}
              </select>
            </label>
            <label className="flex min-h-11 items-center gap-2 text-sm font-semibold text-[#36553a]">
              <input type="checkbox" checked={showArchived} onChange={(event) => setShowArchived(event.target.checked)} className="size-4 accent-[#304e34]" />
              Show archived
            </label>
          </div>
          {loading && <p>Loading species…</p>}
          {!loading && shown.length === 0 && <p>No species match.</p>}
          <ul className="grid gap-3">
            {shown.map((s) => <SpeciesCard key={s.id} species={s} onChanged={replace} />)}
          </ul>
        </div>
      </section>
    </section>
  )
}
