import ObservationPhotos from '../components/ObservationPhotos'
import { PhotoObservationContext } from '../helper/photoContext'
import { editingObservation, uploadPhotos, waitForPhotoAttachments, observationPhotoKeys } from '../helper/photos'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useLocation, useParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import ObservationForm from '../components/ObservationForm'
import { emptyObservation, newObservationPayload, observationPayload, observationToForm, validateObservation, validateOnlineSpeciesEntries } from '../helper/ObservationCheck'
import { createObservation, createSpecies, getCategories, getObservation, getSites, getSpecies, getStaff, updateObservation } from '../helper/observationsApi'
import type { ActivityCategory, CompletionStatus, MonitoringSite, Observation, ObservationForm as ObservationFormValues, SpeciesOption, StaffMember } from '../types/observation'
import ObservationHistory from '../components/ObservationHistory'
import { errorMessage, isNetworkError } from '../helper/api'
import { offlineDb, type offlineObservation } from '../helper/offlineDb'
import { categoryVersion } from '../helper/categories'
import { validateActivityFields } from '../helper/ObservationCheck'
export const NOT_ON_DEVICE_MESSAGE =
  'This observation is not saved on this device, so it can only be opened when you are online.'

export default function ObservationEnter() {
  const { category, id } = useParams<'category' | 'id'>()
  const { user } = useAuth()

  const navigate = useNavigate()
  const location = useLocation()

  const [form, setForm] = useState<ObservationFormValues>(() => emptyObservation())
  const [categories, setCategories] = useState<ActivityCategory[]>([])
  const [staff, setStaff] = useState<StaffMember[]>([])
  const [sites, setSites] = useState<MonitoringSite[]>([])
  const [species, setSpecies] = useState<SpeciesOption[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [error, setError] = useState('')
  const [savedStatus, setSavedStatus] = useState<CompletionStatus | null>(null)
  const [speciesNote, setSpeciesNote] = useState('')
  // Set when the observation being edited has changes on this device that are not uploaded yet
  const [localRecord, setLocalRecord] = useState<offlineObservation | null>(null)
  // The uploaded observation that was opened. Its version lets the server detect
  // if someone else saved it while this edit was being made (W18DAPPLE-24)
  const [uploaded, setUploaded] = useState<Observation | null>(null)

  const [newId] = useState(() => crypto.randomUUID())
  const createdAt = useRef(new Date().toISOString())

  // Prevent duplicate save requests
  const savingRef = useRef(false)
  const errorRef = useRef<HTMLParagraphElement>(null)

  useEffect(() => editingObservation(id ?? newId), [id, newId])

  // Errors show above the form, so bring them into view from the save buttons at the bottom
  useEffect(() => {
    if (error) errorRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
  }, [error])

  useEffect(() => {
    let active = true

    async function load() {
      // The lists come from the device when offline (see observationsApi), and an
      // empty list is better than no form at all
      const [availableCategories, availableStaff, availableSites, availableSpecies] = await Promise.all([
        getCategories().catch(() => []),
        getStaff().catch(() => []),
        getSites().catch(() => []),
        getSpecies().catch(() => []),
      ])

      // Changes not uploaded yet are opened from the device. Otherwise the server has the
      // latest copy, and the copy kept on the device is used when the server can't be reached.
      let local: offlineObservation | null = null
      let previous: Observation | null = null
      let failed = ''
      if (id) {
        const onDevice = await offlineDb.observations.get(id).catch(() => undefined)
        if (onDevice?.deleted) {
          failed = 'This observation has been deleted.'
        } else if (onDevice && onDevice.syncStatus !== 'synced') {
          local = onDevice
        } else {
          try {
            previous = await getObservation(id)
          } catch (err) {
            if (isNetworkError(err) && onDevice) previous = onDevice
            else failed = isNetworkError(err) ? NOT_ON_DEVICE_MESSAGE : errorMessage(err)
          }
        }
      }

      if (!active) return

      const existingRecord = local ?? previous
      if (existingRecord?.categoryVersionId && !availableCategories.some((item) => item.categoryVersionId === existingRecord.categoryVersionId)) {
        try {
          const historical = await categoryVersion(existingRecord.categoryVersionId)
          if (!active) return
          setCategories([...availableCategories.filter((item) => item.id !== historical.id), historical])
        } catch {
          failed = 'The original form version could not be loaded. Connect to the internet and try again.'
        }
      } else {
        setCategories(availableCategories)
      }
      setStaff(availableStaff)
      setSites(availableSites)
      setSpecies(availableSpecies)
      setLocalRecord(local)
      setUploaded(previous)
      setLoadError(failed)

      const existing = local ?? previous
      if (existing) {
        setForm(observationToForm(existing))
        setSavedStatus(existing.status)
      } else {
        setForm(emptyObservation(availableCategories.find((item) => item.id === category)))
        setSavedStatus(null)
      }
      setLoading(false)
    }

    void load()

    return () => {active = false}
  }, [id, category, location.key])

  // Saves the observation on this device, marked Pending, to be uploaded by sync later.
  // An edit to an uploaded observation keeps the version it was opened at for the server to compare.
  async function saveOnDevice(status: CompletionStatus) {
    if (!user) throw new Error('Log in again to save this observation.')
    const existing = localRecord ?? uploaded
    const base = localRecord ? localRecord.baseVersion : uploaded?.version
    await offlineDb.observations.put({
      ...newObservationPayload(form, status, new Date().toISOString()),
      id: id ?? newId,
      createdAt: existing?.createdAt ?? createdAt.current,
      createdBy: existing?.createdBy ?? user.id,
      updatedBy: user.id,
      version: existing?.version ?? 1,
      baseVersion: base,
      syncStatus: 'pending',
    })

    let notice = status === 'draft'
      ? 'Draft saved on this device. It has not been uploaded yet.'
      : 'Observation saved on this device. It has not been uploaded yet.'
    if (base !== undefined) notice = 'Changes saved on this device. They will upload when you are back online.'
    navigate('/records', { replace: true, state: { notice } })
  }

  

  async function handleSave(status: CompletionStatus) {
    if (savingRef.current) return

    setError('')

    // A complete observation needs its required fields, online or offline
    if (status === 'complete') {
      const observationError = validateObservation(form)

      let photoKeys = new Set<string>()
      const hasPhotoField = (fields: ActivityCategory['fields']): boolean => fields.some((field) => field.type === 'photo' || (field.fields && hasPhotoField(field.fields)))
      if (user && hasPhotoField(selectedCategory?.fields ?? [])) {
        try {
          await waitForPhotoAttachments(id ?? newId)
          photoKeys = await observationPhotoKeys(id ?? newId, user.id, !!id && (!localRecord || localRecord.baseVersion !== undefined))
        } catch (err) { setError(errorMessage(err)); return }
      }
      const fieldError = validateActivityFields(selectedCategory?.fields ?? [], form.data ?? {}, photoKeys)
      const speciesValidationError = navigator.onLine && !localRecord
        ? validateOnlineSpeciesEntries(selectedCategory?.fields ?? [], form.data ?? {}, species)
        : null

      // Combine all error messages and return
      const fieldErrors = [observationError, fieldError, speciesValidationError].filter((message): message is string => message !== null)
      if (fieldErrors.length) {
        setError(fieldErrors.join('\n'))
        return
      }
    }

    if (savingRef.current) return
    savingRef.current = true

    try {
      await waitForPhotoAttachments(id ?? newId)
      // Changes already waiting on this device stay there until sync uploads them, so they upload in order.
      // Offline, or with a category the server doesn't have yet, there is no point trying the server.
      if (localRecord || !navigator.onLine || (selectedCategory as { pending?: boolean } | undefined)?.pending) {
        await saveOnDevice(status)
        return
      }

      try {
        if (id) {
          // Edit a previously saved observation
          const saved = await updateObservation(id, {
            ...observationPayload(form, status),
            ...(uploaded && { baseVersion: uploaded.version }),
          })
          // Someone else changed it too. The server kept the later edit and says which.
          if (saved?.conflict) {
            navigate('/records', { replace: true, state: { notice: saved.conflict.message, warning: true } })
            return
          }
        } else {
          // Create a new observation
          await createObservation(newObservationPayload(form, status, createdAt.current, newId))
        }
      } catch (err) {
        if (!isNetworkError(err)) throw err
        // Weak or no signal: keep the changes on this device instead of losing them
        await saveOnDevice(status)
        return
      }

      let photoNotice = ''
      if (user) {
        try { await uploadPhotos(id ?? newId, user.id) }
        catch { photoNotice = ' Photos remain saved on this device awaiting upload. Sync again to retry.' }
      }
      navigate('/records', {
        replace: true,
        state: {
          notice: status === 'draft'
            ? `Draft saved successfully.${photoNotice}`
            : `Observation saved successfully.${photoNotice}`,
        },
      })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      savingRef.current = false
    }
  }

  const selectedCategory = categories.find(
    (item) => item.id === form.categoryId
  )

  // Function to handle new species when entered in an observation
  async function handleCreateSpecies(commonName: string, group: 'bird' | 'turtle' | 'other',
    fieldKey?: string,
  ): Promise<SpeciesOption | null> {
    
    const name = commonName.trim()
    if (!name) {
      return null
    }
    // The typed name is kept, and sync adds it to the species list before uploading the observation
    const addLater = () => {
      setSpeciesNote(`'${name}' will be added to the species list when you are back online.`)
      return null
    }
    if (!navigator.onLine) return addLater()
    try {
      const newSpecies = await createSpecies({ commonName: name, group: group })
      // Species added by anyone but an administrator are checked later (W18DAPPLE-22)
      setSpeciesNote(newSpecies.needsReview ? `'${newSpecies.commonName}' was added to the species list. An administrator will check it.` : '')
      setSpecies((curr) => {
        // If species exists, don't add it again
        const exists = curr.some((item) => item.id === newSpecies.id)
        return exists ? curr : [...curr, newSpecies]
      })

      // Update the form with the new species id
      if (fieldKey) {
        setForm((current) => ({
          ...current,
          data: {
            ...current.data,
            [fieldKey]: newSpecies.id,
          },
        }))
      }
      return newSpecies
    } 
    catch (err) {
      if (isNetworkError(err)) return addLater()
      console.error('Species not created', err)
      return null
    }
  }

  return (
    <section className="mx-auto max-w-[720px] space-y-4 px-4 py-5 pb-12 sm:px-6">
      <Link to={id ? '/records' : '/new-observation'} className="inline-flex items-center text-sm font-semibold text-[#36553a] hover:underline">← Back</Link>

      <h1 className="text-xl font-bold text-[#243c29] sm:text-2xl">
        {selectedCategory?.name ??
          (id ? 'Edit Observation' : 'New Observation')}
      </h1>

      {error && (
        <p ref={errorRef} role="alert" className="whitespace-pre-line rounded-xl bg-[#fbeceb] px-4 py-3 text-sm font-semibold text-[#7a2620]">{error}</p>
      )}

      {speciesNote && (
        <p role="status" className="rounded-xl bg-[#f0f2ef] px-4 py-3 text-sm text-[#52634f]">{speciesNote}</p>
      )}

      {loadError && (
        <p role="alert" className="rounded-xl bg-[#fbeceb] px-4 py-3 text-sm text-[#7a2620]">{loadError}</p>
      )}

      {!loading && !loadError && localRecord?.syncStatus === 'failed' && (
        <p role="alert" className="rounded-xl bg-[#fbeceb] px-4 py-3 text-sm text-[#7a2620]">
          This observation could not be uploaded: {localRecord.lastError || 'the server rejected it.'} Fix it and save again to retry.
        </p>
      )}

      {!loading && !loadError && localRecord?.syncStatus === 'pending' && (
        <p className="rounded-xl bg-[#f0f2ef] px-4 py-3 text-sm text-[#52634f]">
          {localRecord.baseVersion === undefined
            ? 'This observation is saved on this device and has not been uploaded yet.'
            : 'Changes to this observation are saved on this device and have not been uploaded yet.'}
        </p>
      )}

      {!loading && !loadError && id && !localRecord && (user?.role === 'supervisor' || user?.role === 'administrator') && (
        <ObservationHistory observationId={id} />
      )}

      {!loading && !loadError && (
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            void handleSave('complete')
          }}
        >
          <PhotoObservationContext.Provider value={{ id: id ?? newId, persisted: !!id && (!localRecord || localRecord.baseVersion !== undefined) }}>
          <ObservationPhotos />
          <ObservationForm form={form} onChange={setForm} categories={categories} sites={sites} staff={staff} species={species} onCreateSpecies={handleCreateSpecies} />
          </PhotoObservationContext.Provider>

          <div className="sticky bottom-[68px] z-20 mt-4 grid grid-cols-2 gap-3 rounded-xl border border-[#dce2d8] bg-white/95 p-3 shadow-[0_-4px_16px_rgba(0,0,0,0.08)] backdrop-blur-sm">
            <button
              type="button"
              disabled={savedStatus === 'complete'}
              onClick={() => void handleSave('draft')}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-[#91a390] bg-[#e0e5dc] px-3 py-2 text-sm font-semibold text-[#36553a] transition hover:bg-[#d1dbcc] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#36553a] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Save Draft
            </button>

            <button type="submit" className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg bg-[#304e34] px-3 py-2 text-sm font-semibold text-white transition hover:bg-[#243e28] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#36553a]">Submit</button>
          </div>
        </form>
      )}
    </section>
  )
}
