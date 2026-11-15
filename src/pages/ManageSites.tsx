import { useEffect, useState, type FormEvent } from 'react'
import { LocateFixed, MapPinned, Pencil, Plus } from 'lucide-react'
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
import { addSite, listAllSites, updateSite, type ManagedSite, type SiteChanges, type SiteFields } from '../helper/referenceApi'

function fieldsFrom(form: FormData): SiteFields {
  const text = (name: string) => String(form.get(name) ?? '').trim()
  const number = (name: string) => (text(name) === '' ? null : Number(text(name)))
  const latitude = number('latitude')
  const longitude = number('longitude')

  if ((latitude === null) !== (longitude === null)) throw new Error('Enter both latitude and longitude, or leave both empty.')
  if (latitude !== null && (Number.isNaN(latitude) || latitude < -90 || latitude > 90)) {
    throw new Error('Latitude must be a number between -90 and 90.')
  }
  if (longitude !== null && (Number.isNaN(longitude) || longitude < -180 || longitude > 180)) {
    throw new Error('Longitude must be a number between -180 and 180.')
  }
  return { name: text('name'), description: text('description') || null, latitude, longitude }
}

// The same fields are used to add and to edit a site
function SiteInputs({ site, idPrefix }: { site?: ManagedSite; idPrefix: string }) {
  const [latitude, setLatitude] = useState(site?.latitude?.toString() ?? '')
  const [longitude, setLongitude] = useState(site?.longitude?.toString() ?? '')
  const [locating, setLocating] = useState(false)
  const [locationError, setLocationError] = useState<string | null>(null)

  // Fills in the coordinates from the iPad's location, for adding a site while standing at it
  function fillCurrentLocation() {
    if (!navigator.geolocation) {
      setLocationError('This device cannot share its location.')
      return
    }
    setLocating(true)
    setLocationError(null)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLatitude(position.coords.latitude.toFixed(6))
        setLongitude(position.coords.longitude.toFixed(6))
        setLocating(false)
      },
      () => {
        setLocationError('Could not get your location. Check that location access is allowed.')
        setLocating(false)
      },
      { enableHighAccuracy: true, timeout: 15_000 },
    )
  }

  return (
    <>
      <label className={labelStyle} htmlFor={`${idPrefix}-name`}>
        Name
        <input id={`${idPrefix}-name`} name="name" required defaultValue={site?.name} className={inputStyle} />
      </label>
      <label className={labelStyle} htmlFor={`${idPrefix}-description`}>
        Description (optional)
        <input id={`${idPrefix}-description`} name="description" defaultValue={site?.description ?? ''} className={inputStyle} />
      </label>
      <label className={labelStyle} htmlFor={`${idPrefix}-latitude`}>
        Latitude (optional)
        <input id={`${idPrefix}-latitude`} name="latitude" inputMode="decimal" value={latitude} onChange={(event) => setLatitude(event.target.value)} placeholder="-30.0123" className={inputStyle} />
      </label>
      <label className={labelStyle} htmlFor={`${idPrefix}-longitude`}>
        Longitude (optional)
        <input id={`${idPrefix}-longitude`} name="longitude" inputMode="decimal" value={longitude} onChange={(event) => setLongitude(event.target.value)} placeholder="148.1234" className={inputStyle} />
      </label>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button type="button" disabled={locating} onClick={fillCurrentLocation} className={secondaryButton}>
          <LocateFixed size={16} aria-hidden="true" />{locating ? 'Finding location…' : 'Use my current location'}
        </button>
        {locationError && <p role="alert" className="text-sm font-semibold text-[#a3261c]">{locationError}</p>}
      </div>
    </>
  )
}

function AddSiteForm({ onAdded }: { onAdded: (site: ManagedSite) => void }) {
  const [message, setMessage] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  // Changing the key clears the form, including the coordinates
  const [formKey, setFormKey] = useState(0)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setMessage(null)
    try {
      const site = await addSite(fieldsFrom(new FormData(event.currentTarget)))
      setFormKey((key) => key + 1)
      onAdded(site)
    } catch (err) {
      setMessage(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className={panelStyle} aria-labelledby="add-site-heading">
      <div className={panelHeadingStyle}>
        <Plus size={20} aria-hidden="true" />
        <h2 id="add-site-heading" className="font-semibold">Add a monitoring site</h2>
      </div>
      <form key={formKey} onSubmit={handleSubmit} className="grid gap-4 p-4 sm:grid-cols-2">
        <SiteInputs idPrefix="new-site" />
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <button type="submit" disabled={saving} className={primaryButton}>{saving ? 'Adding…' : 'Add site'}</button>
          {message && <p role="alert" className="font-semibold text-[#a3261c]">{message}</p>}
        </div>
      </form>
    </section>
  )
}

function SiteCard({ site, onChanged }: { site: ManagedSite; onChanged: (site: ManagedSite) => void }) {
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  async function save(changes: () => SiteChanges) {
    setBusy(true)
    setMessage(null)
    try {
      onChanged(await updateSite(site.id, changes()))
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
    const form = new FormData(event.currentTarget)
    if (await save(() => fieldsFrom(form))) setEditing(false)
  }

  const hasCoordinates = site.latitude !== null && site.longitude !== null

  return (
    <li className="rounded-xl border border-[#dfe4dc] bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-lg font-semibold text-[#304e34]">{site.name}</p>
          {site.description && <p className="text-sm text-[#5f5f63]">{site.description}</p>}
          <p className="mt-1 text-sm text-[#333a32]">
            {hasCoordinates ? `${site.latitude}, ${site.longitude}` : 'No coordinates'}
          </p>
          {!site.isActive && <span className={`${badgeStyle} mt-2 bg-[#f6ded7] text-[#a3261c]`}>Archived</span>}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy} onClick={() => setEditing(!editing)} className={secondaryButton} aria-label={`Edit ${site.name}`} aria-expanded={editing}>
            <Pencil size={16} aria-hidden="true" />Edit
          </button>
          {site.isActive ? (
            <button type="button" disabled={busy} onClick={() => void save(() => ({ isActive: false }))} className={dangerButton} aria-label={`Archive ${site.name}`}>
              Archive
            </button>
          ) : (
            <button type="button" disabled={busy} onClick={() => void save(() => ({ isActive: true }))} className={secondaryButton} aria-label={`Restore ${site.name}`}>
              Restore
            </button>
          )}
        </div>
      </div>

      {editing && (
        <form onSubmit={handleEdit} className="mt-3 grid gap-3 rounded-lg bg-[#f2f4f0] p-3 sm:grid-cols-2">
          <SiteInputs site={site} idPrefix={`site-${site.id}`} />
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

// Administrators keep the list of monitoring sites used by the observation form (W18DAPPLE-22)
export default function ManageSites() {
  const [sites, setSites] = useState<ManagedSite[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showArchived, setShowArchived] = useState(false)

  useEffect(() => {
    listAllSites()
      .then(setSites)
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false))
  }, [])

  function replace(updated: ManagedSite) {
    setSites((current) => current.map((s) => (s.id === updated.id ? updated : s)))
  }

  const shown = sites.filter((s) => showArchived || s.isActive)

  return (
    <section className="mx-auto grid max-w-4xl gap-6 px-6 py-8 pb-24">
      <div className="flex items-center gap-3">
        <MapPinned size={28} className="text-[#304e34]" aria-hidden="true" />
        <h1 className="text-3xl font-bold text-[#304e34]">Manage monitoring sites</h1>
      </div>
      <p className="text-[#5f5f63]">
        These are the named sites Rangers choose from when recording observations. Archived sites are no longer offered,
        but observations made at them keep them. Site locations may be culturally sensitive, so only add what is needed.
      </p>

      <AddSiteForm onAdded={(site) => setSites((current) => [...current, site].sort((a, b) => a.name.localeCompare(b.name)))} />

      <section className={panelStyle} aria-labelledby="sites-heading">
        <div className={panelHeadingStyle}>
          <h2 id="sites-heading" className="mr-auto font-semibold">Sites ({shown.length})</h2>
          <label className="flex items-center gap-2 text-sm font-semibold text-[#36553a]">
            <input type="checkbox" checked={showArchived} onChange={(event) => setShowArchived(event.target.checked)} className="size-4 accent-[#304e34]" />
            Show archived
          </label>
        </div>
        <div className="p-4">
          {loading && <p>Loading sites…</p>}
          {error && <p role="alert" className="font-semibold text-[#a3261c]">{error}</p>}
          {!loading && !error && shown.length === 0 && <p>No sites yet.</p>}
          <ul className="grid gap-3">
            {shown.map((s) => <SiteCard key={s.id} site={s} onChanged={replace} />)}
          </ul>
        </div>
      </section>
    </section>
  )
}
