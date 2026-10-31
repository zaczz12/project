import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useLocation, useParams } from 'react-router-dom'
import ObservationForm from '../components/ObservationForm'
import { emptyObservation, newObservationPayload, observationPayload, observationToForm, validateObservation } from '../helper/ObservationCheck'
import { errorMessage } from '../helper/api'
import { createObservation, createSpecies, getCategories, getObservation, getSites, getSpecies, getStaff, updateObservation } from '../helper/observationsApi'
import { offlineDb } from '../helper/offlineDb'
import type { ActivityCategory, CompletionStatus, MonitoringSite, ObservationForm as ObservationFormValues, SpeciesOption, StaffMember } from '../types/observation'
import { speciesGroup } from '../../server/db/schema'

export default function ObservationEnter() {
  const { category, id } = useParams<'category' | 'id'>()

  const navigate = useNavigate()
  const location = useLocation()

  const [form, setForm] = useState<ObservationFormValues>(() => emptyObservation())
  const [categories, setCategories] = useState<ActivityCategory[]>([])
  const [staff, setStaff] = useState<StaffMember[]>([])
  const [sites, setSites] = useState<MonitoringSite[]>([])
  const [species, setSpecies] = useState<SpeciesOption[]>([])
  const [loading, setLoading] = useState(true)
  const [loadFailed] = useState(false)
  const [error, setError] = useState('')
  const [savedStatus, setSavedStatus] = useState<CompletionStatus | null>(null)

  const newId = useRef(crypto.randomUUID())
  const createdAt = useRef(new Date().toISOString())

  // Prevent duplicate save requests
  const savingRef = useRef(false)

  useEffect(() => {
    let active = true

    async function load() {
      try {
        const [
          availableCategories,
          availableSpecies,
          availableStaff,
          availableSites,
          previous,
        ] = await Promise.all([
          getCategories(),
          getSpecies(),
          getStaff(),
          getSites(),
          id ? getObservation(id) : Promise.resolve(null),
        ])

        if (!active) return

        setCategories(availableCategories)
        setStaff(availableStaff)
        setSites(availableSites)
        setSpecies(availableSpecies)

        if (previous) {
          setForm(observationToForm(previous))
          setSavedStatus(previous.status)
        } else {
          const chosenCategory = availableCategories.find(
            (item) => item.id === category
          )
          setForm(emptyObservation(chosenCategory))
          setSavedStatus(null)
        }
      } catch (err) {
        if (!active) return
          setCategories([])
          setStaff([])
          setSites([])
          setSpecies([])
          setForm(emptyObservation())
          setSavedStatus(null)
          setLoading(false)
          console.error('Offline draft template. ', errorMessage(err))
          return
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    void load()

    return () => {active = false}
  }, [id, category, location.key])

  async function handleSave(status: CompletionStatus) {
    // Check if the user is offline or if it is a draft unspecified
    if (!navigator.onLine || category === 'unspecified') {
      const payload = newObservationPayload(
        form,
        status,
        createdAt.current,
        newId.current
      )

      await offlineDb.observations.put({
        ...payload,
        createdBy: '',
        updatedBy: '',
        version: 0,
        syncStatus: 'pending'
      })

      navigate('/records', {
        replace: true,
        state: {
          notice: 'Unsynced record.',
        },
      })

      return
    }
    
    if (savingRef.current) return

    setError('')

    // No need to validate if it is a draft
    if (status === 'complete') {
      const validationError = validateObservation(form)

      if (validationError) {
        setError(validationError)
        return
      }
    }

    savingRef.current = true


    try {
      if (id) {
        // Edit a previously saved observation
        await updateObservation(id, observationPayload(form, status))
      } else {
        // Create a new observation
        await createObservation(newObservationPayload(form, status, createdAt.current, newId.current))
      }

      navigate('/records', {
        replace: true,
        state: {
          notice: status === 'draft'
            ? 'Draft saved successfully.'
            : 'Observation saved successfully.',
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
    try {
      const newSpecies = await createSpecies({ commonName: name, group: group })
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
        <p className="validation-error">{error}</p>
      )}

      {!loading && !loadFailed && (
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            void handleSave('complete')
          }}
        >
          <ObservationForm form={form} onChange={setForm} categories={categories} sites={sites} staff={staff} species={species} onCreateSpecies={handleCreateSpecies} />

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