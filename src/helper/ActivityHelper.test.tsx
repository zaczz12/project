import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DisplayField } from './ActivityHelper'
import type { FieldDefinition, SpeciesOption } from '../types/observation'

vi.mock('../components/ObservationPhotos', () => ({
  default: ({ fieldKey }: { fieldKey: string }) => <div data-testid="photo-attachments">{fieldKey}</div>,
}))

afterEach(cleanup)

const species: SpeciesOption[] = [
  { id: 'brolga', commonName: 'Brolga', scientificName: 'Antigone rubicunda', group: 'bird' },
  { id: 'emu', commonName: 'Emu', scientificName: 'Dromaius novaehollandiae', group: 'bird' },
] as SpeciesOption[]

function show(field: FieldDefinition, value?: unknown) {
  const onValueChange = vi.fn()
  const onCreateSpecies = vi.fn()
  render(<DisplayField field={field} value={value} onValueChange={onValueChange} species={species} onCreateSpecies={onCreateSpecies} />)
  return { onValueChange, onCreateSpecies }
}

describe('DisplayField', () => {
  it('sends numbers as numbers and an empty box as undefined', () => {
    const { onValueChange } = show({ key: 'count', label: 'Count', type: 'number', min: 0 }, 5)
    const box = screen.getByRole('spinbutton')
    fireEvent.change(box, { target: { value: '12' } })
    expect(onValueChange).toHaveBeenLastCalledWith(12)
    fireEvent.change(box, { target: { value: '' } })
    expect(onValueChange).toHaveBeenLastCalledWith(undefined)
  })

  it('offers the select options and clears the value when none is chosen', () => {
    const field: FieldDefinition = { key: 'nest', label: 'Nest', type: 'select', options: [{ value: 'active', label: 'Active' }] }
    const { onValueChange } = show(field, 'active')
    const select = screen.getByRole('combobox')
    expect((select as HTMLSelectElement).value).toBe('active')
    fireEvent.change(select, { target: { value: '' } })
    expect(onValueChange).toHaveBeenLastCalledWith(undefined)
  })

  it('stores the species ID when a suggestion is picked, and the typed text when it is new', () => {
    const { onValueChange, onCreateSpecies } = show({ key: 'bird', label: 'Bird', type: 'species', speciesGroup: 'bird' })
    const box = screen.getByPlaceholderText('Enter species name')
    fireEvent.change(box, { target: { value: 'bro' } })
    fireEvent.click(screen.getByRole('button', { name: /Brolga/ }))
    expect(onValueChange).toHaveBeenLastCalledWith('brolga')

    fireEvent.change(box, { target: { value: 'Jabiru' } })
    fireEvent.blur(box)
    expect(onValueChange).toHaveBeenLastCalledWith('Jabiru')
    expect(onCreateSpecies).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: /Add 'Jabiru'/ })).toBeTruthy()
  })

  it('adds and removes items in a repeatable group', () => {
    const field: FieldDefinition = {
      key: 'turtles', label: 'Turtle', type: 'group', repeatable: true,
      fields: [{ key: 'length', label: 'Length', type: 'number' }],
    }
    const { onValueChange } = show(field, [{ length: 10 }, { length: 20 }])

    fireEvent.click(screen.getByRole('button', { name: 'Add Turtle' }))
    expect(onValueChange).toHaveBeenLastCalledWith([{ length: 10 }, { length: 20 }, {}])

    fireEvent.click(screen.getAllByRole('button', { name: 'Remove' })[0])
    expect(onValueChange).toHaveBeenLastCalledWith([{ length: 20 }])
  })

  it('uses separate attachments for a photo field', () => {
    show({ key: 'photo', label: 'Photo', type: 'photo' })
    expect(screen.getByTestId('photo-attachments').textContent).toBe('photo')
  })

  it('shows a saved photo and lets it be removed', () => {
    const { onValueChange } = show({ key: 'photo', label: 'Photo', type: 'photo' }, 'data:image/png;base64,AAAA')
    expect(screen.getByRole('img', { name: 'Previously saved Photo' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Remove previously saved photo' }))
    expect(onValueChange).toHaveBeenCalledWith(undefined)
  })
})
