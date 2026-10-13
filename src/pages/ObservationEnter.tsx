import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useLocation, useParams } from 'react-router-dom'
import ObservationForm from '../components/ObservationForm'
import { emptyObservation, newObservationPayload, observationPayload, observationToForm, validateObservation } from '../helper/ObservationCheck'
import { errorMessage } from '../helper/api'
import { createObservation, getCategories, getObservation, getSites, getStaff, updateObservation } from '../helper/observationsApi'
import { offlineDb } from '../helper/offlineDb'
import type { ActivityCategory, CompletionStatus, MonitoringSite, ObservationForm as ObservationFormValues, StaffMember } from '../types/observation'

export default function ObservationEnter() {
  const { category, id } = useParams<'category' | 'id'>()

  const navigate = useNavigate()
  const location = useLocation()

  const [form, setForm] = useState<ObservationFormValues>(() => emptyObservation())
  const [categories, setCategories] = useState<ActivityCategory[]>([])
  const [staff, setStaff] = useState<StaffMember[]>([])
  const [sites, setSites] = useState<MonitoringSite[]>([])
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
          availableStaff,
          availableSites,
          previous,
        ] = await Promise.all([
          getCategories(),
          getStaff(),
          getSites(),
          id ? getObservation(id) : Promise.resolve(null),
        ])

        if (!active) return

        setCategories(availableCategories)
        setStaff(availableStaff)
        setSites(availableSites)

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

  return (
    <section>
      <Link to={id ? '/records' : '/new-observation'}>← Back</Link>

      <h1>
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
          <ObservationForm form={form} onChange={setForm} categories={categories} sites={sites} staff={staff} />

          <div>
            <button
              type="button"
              disabled={savedStatus === 'complete'}
              onClick={() => void handleSave('draft')}
            >
              Save Draft
            </button>

            <button type="submit">Submit</button>
          </div>
        </form>
      )}
    </section>
  )
}