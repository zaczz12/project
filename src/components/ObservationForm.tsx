import type { ActivityCategory, StaffMember, MonitoringSite, ObservationForm as ObservationFormValues} from '../types/observation'
import CoordinateInput from './Coordinate'
import './ObservationForm.css'

type Props = {
  categories: ActivityCategory[]
  staff: StaffMember[]
  sites: MonitoringSite[]
  form: ObservationFormValues
  onChange: (form: ObservationFormValues) => void
}

export default function ObservationForm({categories, staff, sites, form, onChange}: Props) {

  function updateField<K extends keyof ObservationFormValues>( field: K, value: ObservationFormValues[K]) {
    onChange({
      ...form,
      [field]: value,
    })
  }

  function selectStaff(id: string) {
    updateField(
      'staffIds',
      form.staffIds.includes(id)
        ? form.staffIds.filter((staffId) => staffId !== id)
        : [...form.staffIds, id],
    )
  }

  function gpsLocation() {
    if (!navigator.geolocation) {
      alert('GPS Location not supported')
      return
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        onChange({
          ...form,
          latitude: coords.latitude,
          longitude: coords.longitude,
        })
      },
      () => alert('Unable to retrieve GPS location.'),
    )
  }

  return (
    <section>
      <h2>Observation details</h2>

      {/* Activity category */}
      <div>
        <label>Activity category</label>

        <select
          value={form.categoryId ?? ''}
          onChange={(e) => {
            const selected = categories.find(
              (category) => category.id === e.target.value
            )

            onChange({
              ...form,
              categoryId: selected?.id ?? null,
              categoryVersionId: selected?.categoryVersionId ?? null,
            })
          }}
        >
          <option value="">Select an activity</option>

          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
      </div>

      {/* Date and time */}
      <div>
        <label>Date and time</label>

        <input
          type="datetime-local"
          value={form.observedAt}
          onChange={(e) =>
            updateField('observedAt', e.target.value)
          }
        />
      </div>

      {/* Staff selection */}
      <fieldset>
        <legend>Staff present</legend>

        <div>
          {staff.map((users) => (
            <label key={users.id}>
              <input
                type="checkbox"
                checked={form.staffIds.includes(users.id)}
                onChange={() => selectStaff(users.id)}
              />

              {users.displayName}
            </label>
          ))}
        </div>

        {staff.length === 0 && (
          <p>No staff accounts available.</p>
        )}
      </fieldset>

      {/* Location */}
      <div>
        <label>Location (or type a location below)</label>

        <select
          value={form.siteId ?? ''}
          onChange={(e) =>
            updateField('siteId', e.target.value || null)
          }
        >
          <option value="">Choose a site</option>

          {sites.map((site) => (
            <option key={site.id} value={site.id}>
              {site.name}
            </option>
          ))}
        </select>
      </div>

      {/* Manual location name */}
      <div>
        <label>Enter a custom location</label>

        <input
          type="text"
          maxLength={100}
          placeholder="Enter a location name"
          value={form.locationName}
          onChange={(e) =>
            updateField('locationName', e.target.value)
          }
        />
      </div>

      {/* Manual coordinates and GPS from main. The current API does not persist these fields. */}
      <div className="gps-section">
        <CoordinateInput
          id="latitude-value"
          label="latitude: "
          value={form.latitude}
          min={-90}
          max={90}
          onChange={(value) => updateField('latitude', value)}
        />
        <CoordinateInput
          id="longitude-value"
          label="longitude: "
          value={form.longitude}
          min={-180}
          max={180}
          onChange={(value) => updateField('longitude', value)}
        />
        <button type="button" onClick={gpsLocation}>Get Current Coordinates</button>
      </div>

      {/* Notes */}
      <div>
        <label>Notes</label>

        <textarea
          maxLength={5_000}
          rows={4}
          value={form.notes}
          onChange={(e) =>
            updateField('notes', e.target.value)
          }
          placeholder="Enter additional notes"
        />
      </div>
    </section>
  )
}