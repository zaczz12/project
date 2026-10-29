import type { ReactNode } from 'react'
import type {
  ActivityCategory,
  FieldDefinition,
  MonitoringSite,
  ObservationForm as ObservationFormValues,
  StaffMember,
} from '../types/observation'

import CoordinateInput from './Coordinate'

type Props = {
  categories: ActivityCategory[]
  staff: StaffMember[]
  sites: MonitoringSite[]
  form: ObservationFormValues
  onChange: (form: ObservationFormValues) => void
}

const inputStyle = 'w-full min-w-0 rounded-md border border-[#c7cbc5] bg-white px-3 py-2.5 text-sm text-[#202820] outline-none transition focus:border-[#36553a] focus:ring-2 focus:ring-[#36553a]/20 h-10'

const labelStyle = 'mb-1.5 block text-xs font-semibold text-[#333a32]'

const panelStyle = 'overflow-hidden rounded-xl border border-[#dfe4dc] bg-[#d7d7d7]'

const panelHeadingStyle = 'bg-[#e5ebe1] px-4 py-3 text-base font-bold text-[#1c291e]'

export default function ObservationForm({ categories, staff, sites, form, onChange }: Props) {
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
  function displayBooleanField(field: FieldDefinition, value: unknown, onValueChange: (value: unknown) => void): ReactNode {
    return (
      <label className="flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs transition border-[#36553a] bg-[#e6ece3] text-[#25402a]">
        <input
          type="checkbox"
          checked={Boolean(value)}
          onChange={(event) => onValueChange(event.target.checked)}
          className="size-4 accent-[#36553a]"
        />
        {field.label}
      </label>
    )
  }

  function displayNumberField(field: FieldDefinition, value: unknown, onValueChange: (value: unknown) => void): ReactNode {
    return (
      <input
        type="number"
        className={inputStyle}
        value={String(value ?? '')}
        min={field.min}
        max={field.max}
        onChange={(event) => onValueChange(event.target.value === '' ? undefined : Number(event.target.value))}
      />
    )
  }
  function displaySelectField(field: FieldDefinition, value: unknown, onValueChange: (value: unknown) => void): ReactNode {
    return (
      <select
        className={inputStyle}
        value={String(value ?? '')}
        onChange={(event) => onValueChange(event.target.value || undefined)}
      >
        <option value="">{field.required ? 'Select an option' : 'No selection'}</option>
        {(field.options ?? []).map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    )
  }

  function displayDefaultField(field: FieldDefinition, value: unknown, onValueChange: (value: unknown) => void): ReactNode {
    return (
      <input
        type={field.type === 'date' ? 'date' : field.type === 'time' ? 'time' : 'text'}
        className={inputStyle}
        value={String(value ?? '')}
        onChange={(event) => onValueChange(event.target.value || undefined)}
      />
    )
  }
  
  function displayField(field: FieldDefinition, value: unknown, onValueChange: (value: unknown) => void): ReactNode {
    switch (field.type) {
      case 'boolean':
        return displayBooleanField(field, value, onValueChange)
      case 'number':
        return displayNumberField(field, value, onValueChange)

      case 'select':
        return displaySelectField(field, value, onValueChange)
      // Default case: time, date, group, text, species, photo. Implement the rest
      default:
        return displayDefaultField(field, value, onValueChange)
    }
  }

  // Check if the category has fields to display
  const categoryFields = (selectedCategory?.fields ?? []) as FieldDefinition[]


  return (
    <div className="space-y-4">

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
                  className={`${inputStyle}`}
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
          <div className="rounded-lg border border-[#c7cbc5] bg-[#e8e9e7] p-3">

            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#333a32]">Coordinates</p>
              
              <button
                type="button"
                onClick={gpsLocation}
                className="inline-flex cursor-pointer items-center rounded-md border border-[#9cae9b] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#36553a] transition hover:bg-[#f1f6ef] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#36553a]"
              >
                Get Current Coordinates
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 [&_input]:mt-1 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-[#c7cbc5] [&_input]:bg-white [&_input]:px-3 [&_input]:py-2.5 [&_input]:text-sm [&_input]:outline-none [&_input:focus]:border-[#36553a] [&_input:focus]:ring-2 [&_input:focus]:ring-[#36553a]/20 [&_label]:text-xs [&_label]:font-semibold [&_label]:text-[#333a32]">

              <CoordinateInput
                id="latitude-value"
                label="Latitude: "
                value={form.latitude}
                min={-90}
                max={90}
                onChange={(value) =>
                  updateField('latitude', value)
                }
              />

              <CoordinateInput
                id="longitude-value"
                label="Longitude: "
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
      </section>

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
                categoryVersionId:
                  selected?.categoryVersionId ?? null,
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
                    {selectedCategory && categoryFields.length > 0 && (
            <div className="mt-4 space-y-4">
              {categoryFields.map((field) => (
                <div key={field.key}>
                  <label className={labelStyle}>{field.label}</label>
                  {displayField(
                    field,
                    form.data?.[field.key],
                    (value) => updateActivityFields(field.key, value),
                  )}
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
