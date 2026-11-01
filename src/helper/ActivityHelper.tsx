import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import type { FieldDefinition, SpeciesOption } from "../types/observation"
import { inputStyle, labelStyle } from "../components/ObservationForm"

export type ActivityFieldKeys = {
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

function DisplayBooleanField(field: FieldDefinition, value: unknown, onValueChange: (value: unknown) => void): ReactNode {
  return (
    <label className={activityButtonStyle}>
      <input
        type="checkbox"
        checked={Boolean(value)}
        onChange={(event) => onValueChange(event.target.checked)}
      />
      {field.label}
    </label>
  )
}

function DisplayNumberField(field: FieldDefinition, value: unknown, onValueChange: (value: unknown) => void): ReactNode {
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

function DisplayDateField(value: unknown, onValueChange: (value: unknown) => void): ReactNode {
  return (
    <input
      type="date"
      className={inputStyle}
      value={String(value ?? '')}
      onChange={(event) => onValueChange(event.target.value || undefined)}
    />
  )
}

function DisplayTimeField(value: unknown, onValueChange: (value: unknown) => void): ReactNode {
  return (
    <input
      type="time"
      className={inputStyle}
      value={String(value ?? '')}
      onChange={(event) => onValueChange(event.target.value || undefined)}
    />
  )
}

function DisplaySelectField(field: FieldDefinition, value: unknown, onValueChange: (value: unknown) => void): ReactNode {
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

function DisplayGroupField(prop: ActivityFieldKeys): ReactNode {
  const { field, value, onValueChange, species, onCreateSpecies } = prop
  const itemIds = useRef(new WeakMap<object, string>())
  const subFields = Array.isArray(value) && value.length > 0
      ? (value as Record<string, unknown>[])
      : [{}]

  // Using manually generated key due to json structure
  const getGroupItemKey = (item: Record<string, unknown>, index: number): string => {
    if (!itemIds.current.has(item)) {
      itemIds.current.set(item, `${field.key}-${index}-${crypto.randomUUID()}`)
    }

    return itemIds.current.get(item) ?? `${field.key}-${index}`
  }

  return (
    <div className="space-y-2">
      {subFields.map((item, index) => {
        const itemKey = getGroupItemKey(item, index)

        return (
          <div key={itemKey} className={subPanelStyle}>
            {(field.fields ?? []).map((subField) => (
              <div key={`${itemKey}-${subField.key}`} className="mb-3 last:mb-0">
                <label className={labelStyle}>{subField.label}</label>
                <DisplayField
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

            {/* Remove item and keeps subsequent items. Return nothing if no more items exist */}
            {field.repeatable && subFields.length > 1 && (
              <button
                type="button"
                className={activityButtonStyle}
                onClick={() => {
                  const next = subFields.filter((_, itemIndex) => itemIndex !== index)
                  onValueChange(next.length === 0 ? [{}] : next)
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


function DisplayDefaultField(field: FieldDefinition, value: unknown, onValueChange: (value: unknown) => void): ReactNode {
  return (
    <input
      type={field.type === 'date' ? 'date' : field.type === 'time' ? 'time' : 'text'}
      className={inputStyle}
      value={String(value ?? '')}
      onChange={(event) => onValueChange(event.target.value || undefined)}
    />
  )
}

function DisplaySpeciesField(prop: ActivityFieldKeys): ReactNode {
  const { field, value, onValueChange, species, onCreateSpecies } = prop
  const selectedSpecies = species.find((animal) => animal.id === value) ?? null
  const fallbackValue = typeof value === 'string' ? value : value == null ? '' : String(value)
  const [search, setSearch] = useState(() => selectedSpecies?.commonName ?? fallbackValue)
  const [isVisible, setIsVisible] = useState(false)

  useEffect(() => {
    const nextSearch = selectedSpecies?.commonName ?? fallbackValue
    setSearch((current) => current === nextSearch ? current : nextSearch)
  }, [fallbackValue, selectedSpecies])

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
    
    <div className="flex flex-col gap-y-2">
      <input
        type="text"
        className={inputStyle}
        value={search}
        placeholder={"Enter species name"}
        onChange={(event) => {
          const nextValue = event.target.value
          setSearch(nextValue)
        }}
        onBlur={() => {
          setIsVisible(false)
          enterSearchValue()
        }}
        onClick={() => setIsVisible(true)}
      />
      
      {isVisible && search.trim() && filteredSpecies.length > 0 && (
        <div className="rounded-md border border-[#c7cbc5] bg-white p-1.5">
          {filteredSpecies.map((animal) => (
            <button
              key={animal.id}
              className="flex w-full justify-between text-left gap-2 px-2 py-1.5 text-sm hover:bg-[#edf3ee]"
              type="button"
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


// function DisplayPhotoField(value: unknown, onValueChange: (value: unknown) => void): ReactNode {
//   
// }

export function DisplayField(prop: ActivityFieldKeys): ReactNode {
  const { field, value, onValueChange, species, onCreateSpecies } = prop
  switch (field.type) {
    case 'boolean':
      return DisplayBooleanField(field, value, onValueChange)
    case 'date':
      return DisplayDateField(value, onValueChange)
    case 'number':
      return DisplayNumberField(field, value, onValueChange)
    case 'time':
      return DisplayTimeField(value, onValueChange)
    case 'select':
      return DisplaySelectField(field, value, onValueChange)
    case 'species':
      return DisplaySpeciesField({ field, value, onValueChange, species, onCreateSpecies })
    case 'group':
      return DisplayGroupField({ field, value, onValueChange, species, onCreateSpecies })
    // case 'photo':
    //   return DisplayPhotoField(value, onValueChange)
    default:
      return DisplayDefaultField(field, value, onValueChange)
  }
}