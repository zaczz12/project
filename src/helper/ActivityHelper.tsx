import { useEffect, useMemo, useState, type ReactNode } from "react"
import type { FieldDefinition, SpeciesOption } from "../types/observation"
import { inputStyle } from "../components/ObservationForm"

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

  function displayDateField(value: unknown, onValueChange: (value: unknown) => void): ReactNode {
    return (
      <input
        type="date"
        className={inputStyle}
        value={String(value ?? '')}
        onChange={(event) => onValueChange(event.target.value || undefined)}
      />
    )
  }

  function displayTimeField(value: unknown, onValueChange: (value: unknown) => void): ReactNode {
    return (
      <input
        type="time"
        className={inputStyle}
        value={String(value ?? '')}
        onChange={(event) => onValueChange(event.target.value || undefined)}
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

  function displaySpeciesField(prop: ActivityFieldKeys): ReactNode {
    const { field, value, onValueChange, species, onCreateSpecies } = prop
    const selectedSpecies = species.find((animal) => animal.id === value) ?? null
    const [search, setSearch] = useState(selectedSpecies?.commonName ?? '')
    const [isVisible, setIsVisible] = useState(true);

    useEffect(() => {
      setSearch(selectedSpecies?.commonName ?? '')}, [selectedSpecies?.commonName, value])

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

    return (
      <div className="relative">
        <input
          type="text"
          className={inputStyle}
          value={search}
          placeholder={"Enter species name"}
          onChange={(event) => setSearch(event.target.value)}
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
                  <span className="text-xs text-[#586558]"><i>{animal.scientificName}</i></span>
                )}
              </button>
            ))}
          </div>
        )}

        {search.trim() && !hasExactTextMatch && onCreateSpecies && (
          <button
            type="button"
            className="flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs transition border-[#36553a] bg-[#e6ece3] text-[#25402a] hover:bg-[#edf3ee]"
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


  // function displayGroupField(field: FieldDefinition, value: unknown, onValueChange: (value: unknown) => void): ReactNode {
  //  
  // }

  // function displayPhotoField(value: unknown, onValueChange: (value: unknown) => void): ReactNode {
  //   
  // }

  export function DisplayField(prop: ActivityFieldKeys): ReactNode {
    const { field, value, onValueChange, species, onCreateSpecies } = prop
    switch (field.type) {
      case 'boolean':
        return displayBooleanField(field, value, onValueChange)
      case 'date':
        return displayDateField(value, onValueChange)
      case 'number':
        return displayNumberField(field, value, onValueChange)
      case 'time':
        return displayTimeField(value, onValueChange)
      case 'select':
        return displaySelectField(field, value, onValueChange)
      case 'species':
        return displaySpeciesField({ field, value, onValueChange, species, onCreateSpecies })
      // case 'group':
      //   return displayGroupField(field, value, onValueChange)
      // case 'photo':
      //   return displayPhotoField(value, onValueChange)
      default:
        return displayDefaultField(field, value, onValueChange)
    }
  }