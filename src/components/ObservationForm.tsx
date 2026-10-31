<<<<<<< src/components/ObservationForm.tsx
import type {
  ActivityCategory,
  FieldDefinition,
  MonitoringSite,
  ObservationForm as ObservationFormValues,
  SpeciesOption,
  StaffMember,
} from '../types/observation'

=======
import type { ActivityCategory, MonitoringSite, ObservationForm as ObservationFormValues, StaffMember } from '../types/observation'
>>>>>>> src/components/ObservationForm.tsx
import CoordinateInput from './Coordinate'
import { activityButtonStyle, DisplayField, subPanelStyle } from '../helper/ActivityHelper.tsx'

type Props = {
  categories: ActivityCategory[]
  staff: StaffMember[]
  sites: MonitoringSite[]
  form: ObservationFormValues
  onChange: (form: ObservationFormValues) => void,
  species: SpeciesOption[]
  onCreateSpecies?: (
    commonName: string,
    speciesGroup: 'bird' | 'turtle' | 'other',
    fieldKey?: string,
  ) => Promise<SpeciesOption | null> | SpeciesOption | null
}

export const inputStyle = 'w-full min-w-0 rounded-md border border-[#c7cbc5] bg-white px-3 py-2.5 text-sm text-[#202820] outline-none transition focus:border-[#36553a] focus:ring-2 focus:ring-[#36553a]/20 h-10'

export const labelStyle = 'mb-1.5 block text-xs font-semibold text-[#333a32]'

const panelStyle = 'overflow-hidden rounded-xl border border-[#dfe4dc] bg-[#d7d7d7]'

const panelHeadingStyle = 'bg-[#e5ebe1] px-4 py-3 text-base font-bold text-[#1c291e]'

export default function ObservationForm({ categories, staff, sites, form, onChange, species, onCreateSpecies }: Props) {
  const selectedCategory = categories.find(
    (item) => item.id === form.categoryId
  )

  function updateField<K extends keyof ObservationFormValues>(
    field: K,
    value: ObservationFormValues[K],
  ) {
    onChange({ ...form, [field]: value })
  }
  
  function updateActivityFields(key: string, value: unknown) {
    onChange({
      ...form,
      data: {
        ...(form.data ?? {}),
        [key]: value,
      },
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

  // Check if the category has fields to display
  const categoryFields = (selectedCategory?.fields ?? []) as FieldDefinition[]


  return (
    <div className="space-y-4">

      {/* Activity details */}
      <section className={panelStyle}>
        <h2 className={panelHeadingStyle}>
          {selectedCategory
            ? `${selectedCategory.name} details`
            : 'Activity details'}
        </h2>

        <div className="px-3 py-4 sm:px-5">
          <label className={labelStyle}>
            Activity category
          </label>

          <select
            className={inputStyle}
            value={form.categoryId ?? ''}
            onChange={(event) => {
              const selected = categories.find(
                (item) => item.id === event.target.value
              )

              onChange({
                ...form,
                categoryId: selected?.id ?? null,
                categoryVersionId: selected?.categoryVersionId ?? null,
              })
            }}
          >
            <option value="">Select an activity</option>

            {categories.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>

          {selectedCategory?.description && (
            <p className="mt-2 text-xs text-[#505c51]">{selectedCategory.description}</p>
          )}
        </div>
      </section>

      {/* Observation details */}
      <section className={panelStyle}>
        <h2 className={panelHeadingStyle}>Observation details</h2>

        <div className="space-y-4 px-3 py-4 sm:px-5">

          {/* Date and location */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">

            <div>
              <label className={labelStyle}>Date &amp; time</label>
              <div className="relative">
                <input
                  id="observation-date"
                  type="datetime-local"
                  className={inputStyle}
                  value={form.observedAt}
                  onChange={(event) =>
                    updateField('observedAt', event.target.value)
                  }
                />
              </div>
            </div>

            <div>
              <label className={labelStyle}>Location</label>
              <div className="relative">
                <select
                  id="observation-site"
                  className={inputStyle}
                  value={form.siteId ?? ''}
                  onChange={(event) =>
                    updateField('siteId', event.target.value || null)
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
            </div>
          </div>

          {/* Staff present */}
          <fieldset>
            <legend className={labelStyle}>Staff present</legend>

            <div className="flex max-h-36 flex-wrap items-start gap-2 overflow-y-auto rounded-md border border-[#c7cbc5] bg-white p-2.5">

              {staff.map((member) => (
                <label
                  key={member.id}
                  className={`flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs transition ${
                    form.staffIds.includes(member.id)
                      ? 'border-[#36553a] bg-[#e6ece3] text-[#25402a]'
                      : 'border-[#d4d8d2] bg-[#f7f8f6] text-[#333a32] hover:bg-[#edf1eb]'
                  }`}
                >
                  <input
                    type="checkbox"
                    className="size-4 accent-[#36553a]"
                    checked={form.staffIds.includes(member.id)}
                    onChange={() => selectStaff(member.id)}
                  />

                  {member.displayName}
                </label>
              ))}

              {staff.length === 0 && (
                <p className="px-1 py-1 text-xs text-[#606b60]">
                  No staff accounts available.
                </p>
              )}
            </div>
          </fieldset>

          {/* Custom location */}
          <div>
            <label className={labelStyle}>Custom location{' '}</label>

            <input
              className={inputStyle}
              type="text"
              maxLength={100}
              placeholder="Enter a location name"
              value={form.locationName}
              onChange={(event) =>
                updateField('locationName', event.target.value)
              }
            />
          </div>

          {/* GPS and manual coordinates */}
          <p className={labelStyle}>Coordinates</p>
          <div className={`${subPanelStyle} flex flex-col gap-4`}>
            <div className='flex flex-col sm:flex-row gap-4'>
              <div className='flex-1 flex flex-col gap'>
                <div>
                  <CoordinateInput
                    label='Latitude'
                    id="latitude-value"
                    value={form.latitude}
                    min={-90}
                    max={90}
                    onChange={(value) =>
                      updateField('latitude', value)
                    }
                  />
                </div>
              </div>
              <div className='flex-1 flex flex-col gap'>
                <div>
                  <CoordinateInput
                    id="longitude-value"
                    label="Longitude"
                    value={form.longitude}
                    min={-180}
                    max={180}
                    onChange={(value) =>
                      updateField('longitude', value)
                    }
                  />
                </div>
              </div>
            </div>
            
            <button
              type="button"
              onClick={gpsLocation}
              className={`${activityButtonStyle} w-fit`}
            >
              Get Current Coordinates
            </button>
          </div>
        </div>
      </section>

      {/* Activity details */}
      
      <section className={panelStyle}>
        <h2 className={panelHeadingStyle}>
          {selectedCategory ? `${selectedCategory.name} details` : 'Activity details'}
        </h2>
        <div className="px-3 py-4 sm:px-5">
          <label className={labelStyle}>Activity category</label>
          <select
            className={inputStyle}
            value={form.categoryId ?? ''}
            onChange={(event) => {
              const selected = categories.find(
                (item) => item.id === event.target.value
              )
              onChange({
                ...form,
                categoryId: selected?.id ?? null,
                categoryVersionId:
                  selected?.categoryVersionId ?? null,
              })
            }}
          >
            <option value="">Select an activity</option>
            {categories.map((item) => (
              <option key={item.id} value={item.id}>{item.name}</option>
            ))}
          </select>

          {selectedCategory?.description && (
            <p className="mt-2 text-xs text-[#505c51]">{selectedCategory.description}</p>
          )}
            {selectedCategory && categoryFields.length > 0 && (
            <div className="mt-4 space-y-4">
              {categoryFields.map((field) => (
                <div key={field.key}>
                  <label className={labelStyle}>{field.label}</label>
                  <DisplayField
                    field={field}
                    value={form.data?.[field.key]}
                    onValueChange={(value) => updateActivityFields(field.key, value)}
                    species={species}
                    onCreateSpecies={onCreateSpecies}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Notes */}
      <section className={panelStyle}>
        <h2 className={panelHeadingStyle}>Notes</h2>

        <div className="px-3 py-4 sm:px-5">
          <label className={labelStyle}>Additional notes{' '}</label>

          <textarea
            className={`${inputStyle} min-h-28 resize-y`}
            maxLength={5_000}
            rows={4}
            value={form.notes}
            onChange={(event) =>
              updateField('notes', event.target.value)
            }
            placeholder="Enter additional notes"
          />
        </div>
      </section>

    </div>
  )
}
