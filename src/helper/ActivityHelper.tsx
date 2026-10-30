import type { ReactNode } from "react"
import type { FieldDefinition } from "../types/observation"
import { inputStyle } from "../components/ObservationForm"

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
  
  function displaySpeciesField(value: unknown, onValueChange: (value: unknown) => void): ReactNode {
    return (
      <input
        type="text"
        className={inputStyle}
        value={String(value ?? '')}
        onChange={(event) => onValueChange(event.target.value || undefined)}
      />
    )
  }

  // function displayGroupField(field: FieldDefinition, value: unknown, onValueChange: (value: unknown) => void): ReactNode {
  //  
  // }

  // function displayPhotoField(value: unknown, onValueChange: (value: unknown) => void): ReactNode {
  //   
  // }

  export function displayField(field: FieldDefinition, value: unknown, onValueChange: (value: unknown) => void): ReactNode {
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
        return displaySpeciesField(value, onValueChange)
      // case 'group':
      //   return displayGroupField(field, value, onValueChange)
      // case 'photo':
      //   return displayPhotoField(value, onValueChange)
      default:
        return displayDefaultField(field, value, onValueChange)
    }
  }