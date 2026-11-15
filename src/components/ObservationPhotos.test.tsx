import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import ObservationPhotos from './ObservationPhotos'
import { PhotoObservationContext } from '../helper/photoContext'
import { apiRequest } from '../helper/api'
import { attachPhoto, removePhoto } from '../helper/photos'
import { DisplayField } from '../helper/ActivityHelper'

vi.mock('../auth/AuthContext', () => ({ useAuth: () => ({ user: { id: 'ranger' } }) }))
vi.mock('../helper/offlineDb', () => ({ offlineDb: { photos: { where: () => ({ equals: () => ({ toArray: async () => [] }) }) } } }))
vi.mock('../helper/api', () => ({ apiRequest: vi.fn(), errorMessage: (error: Error) => error.message }))
vi.mock('../helper/photos', () => ({ attachPhoto: vi.fn(), removePhoto: vi.fn() }))
beforeEach(() => {
  vi.clearAllMocks()
  vi.stubGlobal('URL', { createObjectURL: () => 'blob:preview', revokeObjectURL: vi.fn() })
  vi.mocked(apiRequest).mockResolvedValue([])
})
afterEach(cleanup)

test('an old photo remains visible and can be explicitly removed from the form', () => {
  const onValueChange = vi.fn()
  const image = 'data:image/jpeg;base64,old-photo'
  render(<DisplayField field={{ key: 'photo', label: 'Bird photo', type: 'photo' }} value={image} onValueChange={onValueChange} species={[]} />)
  expect(screen.getByAltText('Previously saved Bird photo').getAttribute('src')).toBe(image)
  expect(onValueChange).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Remove previously saved photo' }))
  expect(onValueChange).toHaveBeenCalledWith(undefined)
})

test('uses an ellipsis while preparing photos', async () => {
  let finish!: (photo: Awaited<ReturnType<typeof attachPhoto>>) => void
  vi.mocked(attachPhoto).mockReturnValueOnce(new Promise((resolve) => { finish = resolve }))
  render(<PhotoObservationContext.Provider value={{ id: 'new-observation', persisted: false }}><ObservationPhotos /></PhotoObservationContext.Provider>)
  fireEvent.change(screen.getByLabelText('Photo library'), { target: { files: [new File(['raw'], 'bird.jpg')] } })
  expect(screen.getByRole('status').textContent).toContain('Preparing and saving your photos\u2026')
  finish({ id: 'photo', observationId: 'new-observation', ownerId: 'ranger', fieldKey: null, blob: new Blob(['image']), pending: true })
  await screen.findByAltText('Attached observation photo')
})

test('offers camera and multiple library attachments without fetching unsaved observation photos', async () => {
  render(<PhotoObservationContext.Provider value={{ id: 'new-observation', persisted: false }}><ObservationPhotos fieldKey="birds.bird-id.photos" /></PhotoObservationContext.Provider>)
  expect(screen.getByLabelText('Take photo').getAttribute('capture')).toBe('environment')
  expect(screen.getByLabelText('Photo library').hasAttribute('multiple')).toBe(true)
  vi.mocked(attachPhoto).mockResolvedValue({ id: 'photo', observationId: 'new-observation', ownerId: 'ranger', fieldKey: 'birds.bird-id.photos', blob: new Blob(['image']), pending: true })
  fireEvent.change(screen.getByLabelText('Photo library'), { target: { files: [new File(['raw'], 'bird.jpg')] } })
  await screen.findByAltText('Attached observation photo')
  expect(attachPhoto).toHaveBeenCalledWith(expect.any(File), 'new-observation', 'ranger', 'birds.bird-id.photos')
  expect(apiRequest).not.toHaveBeenCalled()
})

test('viewing an observation lazily loads photos, including individual bird attachments', async () => {
  vi.mocked(apiRequest).mockResolvedValue([{ id: 'photo', fieldKey: 'birds.bird-id.photos' }])
  const { rerender } = render(<div>Observation list</div>)
  expect(apiRequest).not.toHaveBeenCalled()
  rerender(<PhotoObservationContext.Provider value={{ id: 'saved-observation', persisted: true }}><ObservationPhotos readOnly /></PhotoObservationContext.Provider>)
  await waitFor(() => expect(screen.getByAltText('Attached observation photo').getAttribute('src')).toBe('/api/observations/saved-observation/photos/photo'))
  expect(apiRequest).toHaveBeenCalledWith('/observations/saved-observation/photos')
  expect(screen.queryByLabelText('Take photo')).toBeNull()
  expect(screen.queryByRole('button', { name: /Remove photo/ })).toBeNull()
})

test('removal requires confirmation and updates the photo cards', async () => {
  vi.mocked(apiRequest).mockResolvedValue([{ id: 'photo', fieldKey: null }])
  vi.mocked(removePhoto).mockResolvedValue(true)
  render(<PhotoObservationContext.Provider value={{ id: 'observation', persisted: true }}><ObservationPhotos /></PhotoObservationContext.Provider>)
  fireEvent.click(await screen.findByRole('button', { name: 'Remove photo 1' }))
  expect(removePhoto).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(screen.queryByText('Remove this photo?')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Remove photo 1' }))
  fireEvent.click(screen.getByRole('button', { name: /^Remove$/ }))
  await waitFor(() => expect(screen.queryByAltText('Attached observation photo')).toBeNull())
  expect(removePhoto).toHaveBeenCalledWith('observation', 'photo', 'ranger', true)
  expect(screen.getByText(/The removal will sync/)).toBeTruthy()
})
