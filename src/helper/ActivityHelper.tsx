import ObservationPhotos from '../components/ObservationPhotos'
import { useMemo, useState, type ReactNode } from "react"
import type { FieldDefinition, SpeciesOption } from "../types/observation"
import { inputStyle, labelStyle } from "../components/ObservationForm"

export type ActivityFieldKeys = {
  photoPath?: string
  field: FieldDefinition
  value: unknown
  onValueChange: (value: unknown) => void
  species: SpeciesOption[]
  onCreateSpecies?: (
    commonName: string,
    speciesGroup: 'bird' | 'turtle' | 'other',
    fieldKey?: string,
  ) => Promise<SpeciesOption | null> | SpeciesOption | null
}

export const activityButtonStyle = "inline-flex cursor-pointer items-center rounded-md border border-[#9cae9b] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#36553a] transition hover:bg-[#f1f6ef] gap-1"
export const subPanelStyle = "rounded-md border border-[#c7cbc5] bg-[#f7f8f6] p-3"

// Reusable component that diplays boolean fields based on the given name
function DisplayBooleanField(prop: ActivityFieldKeys): ReactNode {
  const { field, value, onValueChange } = prop

  return (
    <select className={inputStyle} aria-label={field.label} value={value === true ? 'yes' : value === false ? 'no' : ''} onChange={(event) => onValueChange(event.target.value === '' ? undefined : event.target.value === 'yes')}>
      <option value="">Select yes or no</option><option value="yes">Yes</option><option value="no">No</option>
    </select>
  )
}
// Reusable component that diplays numeric fields with min and max restrictions
function DisplayNumberField(prop: ActivityFieldKeys): ReactNode {
  const { field, value, onValueChange } = prop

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

// Reusable component that diplays date fields
function DisplayDateField(prop: ActivityFieldKeys): ReactNode {
  const { value, onValueChange } = prop

  return (
    <input
      type="date"
      className={inputStyle}
      value={String(value ?? '')}
      onChange={(event) => onValueChange(event.target.value || undefined)}
    />
  )
}

// Reusable component that diplays time fields
function DisplayTimeField(prop: ActivityFieldKeys): ReactNode {
  const { value, onValueChange } = prop

  return (
    <input
      type="time"
      className={inputStyle}
      value={String(value ?? '')}
      onChange={(event) => onValueChange(event.target.value || undefined)}
    />
  )
}

// Reusable component that diplays selection fields with multiple options
function DisplaySelectField(prop: ActivityFieldKeys): ReactNode {
  const { field, value, onValueChange } = prop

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

// Reusable component that diplays a type which can have multiple entries that can be added or deleted 
function DisplayGroupField(prop: ActivityFieldKeys): ReactNode {
  const { field, value, onValueChange, species, onCreateSpecies } = prop

  const subFields = Array.isArray(value) && value.length > 0
      ? (value as Record<string, unknown>[])
      : [{}]

  // GIve grouped items a hiddenID so they can be tracked and deleted correctly
  const createGroupItem = (item: Record<string, unknown> = {}): Record<string, unknown> => ({
    ...item,
    _id: item._id ?? crypto.randomUUID(),
  })
  // Using manually generated key due to json structure
  const getGroupItemKey = (item: Record<string, unknown>, index: number): string => {
    return String(item._id ?? `${field.key}-${index}`)
  }

  return (
    <div className="space-y-2">
      {subFields.map((item, index) => {
        const itemKey = getGroupItemKey(item, index)
        {/* Iteratively return grouped components */}
        return (
          <div key={itemKey} className={subPanelStyle} onFocusCapture={() => {
            if (!item._id) {
              const next = [...subFields]
              next[index] = { ...item, _id: itemKey }
              onValueChange(next)
            }
          }}>
            {(field.fields ?? []).map((subField) => (
              <div key={`${itemKey}-${subField.key}`} className="mb-3 last:mb-0">
                <label className={labelStyle}>{subField.label}</label>
                <DisplayField
                  photoPath={`${prop.photoPath ?? field.key}.${itemKey}.${subField.key}`}
                  field={subField}
                  value={item[subField.key]}
                  onValueChange={(subValue) => {
                    const next = [...subFields]
                    next[index] = {
                      ...next[index],
                      [subField.key]: subValue,
                    }
                    onValueChange(next)
                  }}
                  species={species}
                  onCreateSpecies={onCreateSpecies}
                />
              </div>
            ))}

            {field.fields?.some((entry) => entry.type === 'species' && entry.speciesGroup === 'bird') && !field.fields.some((entry) => entry.type === 'photo') && (
              <ObservationPhotos fieldKey={`${prop.photoPath ?? field.key}.${itemKey}.photos`} />
            )}
            {/* Remove item and keeps subsequent items. Return nothing if no more items exist */}
            {field.repeatable && subFields.length > 1 && (
              <button
                type="button"
                className={activityButtonStyle}
                onClick={() => {
                  const next = subFields.filter((_, itemIndex) => itemIndex !== index)
                  onValueChange(next.length === 0 ? [createGroupItem()] : next)
                }}
              >
                Remove
              </button>
            )}
          </div>
        )
      })}

      {/* Add items if repeatable */}
      {field.repeatable && (
        <button
          type="button"
          className={activityButtonStyle}
          onClick={() => onValueChange([...subFields, {}])}
        >
          Add {field.label}
        </button>
      )}
    </div>
  )
}

// Reusable component that is used when a field is not the regular type and shows a default text field
function DisplayDefaultField(prop: ActivityFieldKeys): ReactNode {
  const { field, value, onValueChange } = prop

  return (
    <input
      type={field.type === 'date' ? 'date' : field.type === 'time' ? 'time' : 'text'}
      className={inputStyle}
      value={String(value ?? '')}
      onChange={(event) => onValueChange(event.target.value || undefined)}
    />
  )
}

// Reusable component that diplays specifcic species, either bird, turtle or other
function DisplaySpeciesField(prop: ActivityFieldKeys): ReactNode {
  const { field, value, onValueChange, species, onCreateSpecies } = prop
  const selectedSpecies = species.find((animal) => animal.id === value) ?? null
  const fallbackValue = typeof value === 'string' ? value : value == null ? '' : String(value)
  const [search, setSearch] = useState(() => selectedSpecies?.commonName ?? fallbackValue)
  const [isVisible, setIsVisible] = useState(false)

  // Filters the species based on the text box
  const filteredSpecies = useMemo(() => {
    const textEntry = search.trim().toLowerCase()
    const filteredSpecies = species.filter((animal) => {
      if (field.speciesGroup && animal.group !== field.speciesGroup) {
        return false
      }
      else if (!textEntry) {
        return true
      }
      else {
        return animal.commonName.toLowerCase().includes(textEntry)
          || (animal.scientificName ?? '').toLowerCase().includes(textEntry)
      }

    })
    return filteredSpecies.slice(0, 10)
  }, [field.speciesGroup, search, species])

  const hasExactTextMatch = filteredSpecies.some(
    (animal) => animal.commonName.toLowerCase() === search.trim().toLowerCase()
  )

  // Trims text and chacks for match
  const enterSearchValue = () => {
    const trimmed = search.trim()
    if (!trimmed) {
      onValueChange(undefined)
      return
    }

    const matchedSpecies = species.find(
      (animal) => animal.commonName.toLowerCase() === trimmed.toLowerCase()
    )

    if (matchedSpecies) {
      setSearch(matchedSpecies.commonName)
      onValueChange(matchedSpecies.id)
      return
    }

    onValueChange(trimmed)
  }

  return (
    // Default text box for entry
    <div className="flex flex-col gap-y-2">
      <input
        type="text"
        className={inputStyle}
        value={search}
        placeholder={"Enter species name"}
        onChange={(event) => {
          const nextValue = event.target.value
          setSearch(nextValue)
          setIsVisible(true)
        }}
        onBlur={() => {
          setIsVisible(false)
          enterSearchValue()
        }}
        onClick={() => setIsVisible(true)}
      />
      
      {/* Dropdown box of filtered species */}
      {isVisible && search.trim() && filteredSpecies.length > 0 && (
        <div className="rounded-md border border-[#c7cbc5] bg-white p-1.5">
          {filteredSpecies.map((animal) => (
            <button
              key={animal.id}
              className="flex w-full justify-between text-left gap-2 px-2 py-1.5 text-sm hover:bg-[#edf3ee]"
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                setSearch(animal.commonName)
                onValueChange(animal.id)
                setIsVisible(false)
            }}
            >
              <span>{animal.commonName}</span>
              {animal.scientificName && (
                <span className="text-xs text-[#586558] w-fit"><i>{animal.scientificName}</i></span>
              )}
            </button>
          ))}
        </div>
      )}
      {/* Button to add new species if no match */}
      {search.trim() && !hasExactTextMatch && onCreateSpecies && (
        <button
          type="button"
          className={`${activityButtonStyle} w-fit`}
          onClick={async () => {
            const speciesGroup = field.speciesGroup ?? 'other'
            const created = await onCreateSpecies(search.trim(), speciesGroup, field.key)
            if (created) {
              setSearch(created.commonName)
              onValueChange(created.id)
            }
          }}
        >
          Add '{search.trim()}' as a new {field.speciesGroup}?
        </button>
      )}
      </div>
  )
}


export function DisplayField(prop: ActivityFieldKeys): ReactNode {

  switch (prop.field.type) {
    case 'photo':
      return <div>
        {typeof prop.value === 'string' && /^data:image\//i.test(prop.value) && <figure className="space-y-2 rounded-lg border border-[#dfe4dc] bg-white p-3">
          <img src={prop.value} alt={`Previously saved ${prop.field.label}`} className="max-h-48 w-full object-contain" />
          <figcaption className="text-xs text-[#60705c]">Previously saved photo</figcaption>
          <button type="button" className={activityButtonStyle} onClick={() => prop.onValueChange(undefined)}>Remove previously saved photo</button>
        </figure>}
        <ObservationPhotos fieldKey={prop.photoPath ?? prop.field.key} />
      </div>
    case 'boolean':
      return <DisplayBooleanField {...prop} />
    case 'date':
      return <DisplayDateField {...prop} />
    case 'number':
      return <DisplayNumberField {...prop} />
    case 'time':
      return <DisplayTimeField {...prop} />
    case 'select':
      return <DisplaySelectField {...prop} />
    case 'species':
      return <DisplaySpeciesField {...prop} />
    case 'group':
      return <DisplayGroupField {...prop} />
    default:
      return <DisplayDefaultField {...prop} />
  }
}
