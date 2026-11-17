// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import App from '../App'

const admin = { id: 'admin-1', username: 'zoe', displayName: 'Zoe', role: 'administrator', mustChangePassword: false }

function species(fields: Record<string, unknown>) {
  return {
    id: 'sp-1', group: 'bird', commonName: 'Galah', scientificName: 'Eolophus roseicapilla', gamilaraayYuwaalaraayName: null,
    needsReview: false, isActive: true, createdBy: null, createdByName: null,
    createdAt: '2026-11-01T00:00:00.000Z', updatedAt: '2026-11-01T00:00:00.000Z', ...fields,
  }
}

const galah = species({})
const emu = species({ id: 'sp-2', commonName: 'Emu', scientificName: null, needsReview: true, createdBy: 'r-1', createdByName: 'Kevin B' })
const typo = species({ id: 'sp-3', commonName: 'Galahh', isActive: false })

function site(fields: Record<string, unknown>) {
  return {
    id: 'site-1', name: 'Bird Survey Site 1', description: null, latitude: -30.01, longitude: 148.1, isActive: true,
    createdAt: '2026-11-01T00:00:00.000Z', updatedAt: '2026-11-01T00:00:00.000Z', ...fields,
  }
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  localStorage.clear()
})

function openPage(me: typeof admin, path: string) {
  let speciesList = [galah, emu, typo]
  let siteList = [site({}), site({ id: 'site-2', name: 'Old Site', isActive: false })]
  const fetchMock = vi.fn(async (url: string, init: RequestInit = {}) => {
    const route = `${init.method ?? 'GET'} ${url}`
    const body = init.body ? JSON.parse(String(init.body)) : undefined
    if (route === 'GET /api/auth/me') return Response.json({ user: me, expiresAt: '2026-12-01T00:00:00.000Z' })
    if (route === 'GET /api/species/all') return Response.json(speciesList)
    if (route === 'POST /api/species') {
      const existing = speciesList.find((s) => s.commonName.toLowerCase() === body.commonName.toLowerCase())
      if (existing) return Response.json(existing)
      const created = species({ id: 'sp-new', ...body })
      speciesList = [...speciesList, created]
      return Response.json(created, { status: 201 })
    }
    if (init.method === 'PATCH' && url.startsWith('/api/species/')) {
      const id = url.split('/').pop()
      speciesList = speciesList.map((s) => (s.id === id ? { ...s, ...body } : s))
      return Response.json(speciesList.find((s) => s.id === id))
    }
    if (route === 'GET /api/sites/all') return Response.json(siteList)
    if (route === 'POST /api/sites') {
      if (body.name === 'Bird Survey Site 1') {
        return Response.json({ error: 'name_taken', message: 'There is already a site with that name.' }, { status: 409 })
      }
      return Response.json(site({ id: 'site-new', ...body }), { status: 201 })
    }
    if (init.method === 'PATCH' && url.startsWith('/api/sites/')) {
      const id = url.split('/').pop()
      siteList = siteList.map((s) => (s.id === id ? { ...s, ...body } : s))
      return Response.json(siteList.find((s) => s.id === id))
    }
    return Response.json([], { status: 200 })
  })
  vi.stubGlobal('fetch', fetchMock)
  window.history.pushState({}, '', path)
  render(<App />)
  return fetchMock
}

function sentBody(fetchMock: ReturnType<typeof openPage>, method: string, url: string) {
  const call = fetchMock.mock.calls.find(([u, init]) => u === url && init?.method === method)
  return call && JSON.parse(String(call[1]!.body))
}

test.each(['ranger', 'supervisor'])('a %s cannot open the species or sites pages', async (role) => {
  openPage({ ...admin, role }, '/species')
  expect(await screen.findByRole('heading', { name: 'Not permitted' })).toBeDefined()
  cleanup()

  openPage({ ...admin, role }, '/sites')
  expect(await screen.findByRole('heading', { name: 'Not permitted' })).toBeDefined()
})

test('lists species, with ones added by staff waiting for review first', async () => {
  openPage(admin, '/species')

  const review = await screen.findByRole('region', { name: 'Needs review (1)' })
  expect(within(review).getByText('Emu')).toBeDefined()
  expect(within(review).getByText(/Added by Kevin B/)).toBeDefined()
  const list = screen.getByRole('region', { name: 'Species (1)' })
  expect(within(list).getByText('Galah')).toBeDefined()
  // Archived species are hidden until asked for
  expect(within(list).queryByText('Galahh')).toBeNull()
  fireEvent.click(within(list).getByLabelText('Show archived'))
  expect(await within(list).findByText('Galahh')).toBeDefined()
})

test('an administrator can approve a species', async () => {
  const fetchMock = openPage(admin, '/species')

  fireEvent.click(await screen.findByRole('button', { name: 'Approve Emu' }))

  await waitFor(() => expect(screen.queryByRole('region', { name: /Needs review/ })).toBeNull())
  expect(sentBody(fetchMock, 'PATCH', '/api/species/sp-2')).toEqual({ needsReview: false })
})

test('an administrator can add a species', async () => {
  const fetchMock = openPage(admin, '/species')
  await screen.findByText('Galah')
  const form = screen.getByRole('region', { name: 'Add a species' })

  fireEvent.change(within(form).getByLabelText('Common name'), { target: { value: 'Murray River Turtle' } })
  fireEvent.change(within(form).getByLabelText('Group'), { target: { value: 'turtle' } })
  fireEvent.change(within(form).getByLabelText('Scientific name (optional)'), { target: { value: 'Emydura macquarii' } })
  fireEvent.click(within(form).getByRole('button', { name: 'Add species' }))

  expect(await screen.findByText('Murray River Turtle added.')).toBeDefined()
  expect(sentBody(fetchMock, 'POST', '/api/species')).toEqual({
    commonName: 'Murray River Turtle', group: 'turtle', scientificName: 'Emydura macquarii', gamilaraayYuwaalaraayName: null,
  })
})

test('an administrator can edit and archive a species', async () => {
  const fetchMock = openPage(admin, '/species')

  fireEvent.click(await screen.findByRole('button', { name: 'Edit Galah' }))
  fireEvent.change(screen.getByLabelText('Gamilaraay/Yuwaalaraay name (optional)', { selector: '#species-sp-1-gamilaraayYuwaalaraayName' }), {
    target: { value: 'Gilaa' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))

  expect(await screen.findByText('Gilaa')).toBeDefined()
  expect(sentBody(fetchMock, 'PATCH', '/api/species/sp-1')).toMatchObject({ commonName: 'Galah', gamilaraayYuwaalaraayName: 'Gilaa' })

  fireEvent.click(screen.getByRole('button', { name: 'Archive Galah' }))
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Archive Galah' })).toBeNull())
})

test('lists sites and hides archived ones until asked for', async () => {
  openPage(admin, '/sites')

  expect(await screen.findByText('Bird Survey Site 1')).toBeDefined()
  expect(screen.getByText('-30.01, 148.1')).toBeDefined()
  expect(screen.queryByText('Old Site')).toBeNull()

  fireEvent.click(screen.getByLabelText('Show archived'))
  expect(await screen.findByText('Old Site')).toBeDefined()
})

test('an administrator can add a site with coordinates', async () => {
  const fetchMock = openPage(admin, '/sites')
  await screen.findByText('Bird Survey Site 1')
  const form = screen.getByRole('region', { name: 'Add a monitoring site' })

  fireEvent.change(within(form).getByLabelText('Name'), { target: { value: 'Namoi River Bend' } })
  fireEvent.change(within(form).getByLabelText('Latitude (optional)'), { target: { value: '-30.02' } })
  fireEvent.change(within(form).getByLabelText('Longitude (optional)'), { target: { value: '148.12' } })
  fireEvent.click(within(form).getByRole('button', { name: 'Add site' }))

  expect(await screen.findByText('Namoi River Bend')).toBeDefined()
  expect(sentBody(fetchMock, 'POST', '/api/sites')).toEqual({ name: 'Namoi River Bend', description: null, latitude: -30.02, longitude: 148.12 })
})

test('a site needs both coordinates or neither', async () => {
  const fetchMock = openPage(admin, '/sites')
  await screen.findByText('Bird Survey Site 1')
  const form = screen.getByRole('region', { name: 'Add a monitoring site' })

  fireEvent.change(within(form).getByLabelText('Name'), { target: { value: 'Half' } })
  fireEvent.change(within(form).getByLabelText('Latitude (optional)'), { target: { value: '-30.02' } })
  fireEvent.click(within(form).getByRole('button', { name: 'Add site' }))

  expect(await within(form).findByText('Enter both latitude and longitude, or leave both empty.')).toBeDefined()
  expect(sentBody(fetchMock, 'POST', '/api/sites')).toBeUndefined()
})

test('an administrator can edit, archive and restore a site', async () => {
  const fetchMock = openPage(admin, '/sites')

  fireEvent.click(await screen.findByRole('button', { name: 'Edit Bird Survey Site 1' }))
  fireEvent.change(screen.getByLabelText('Name', { selector: '#site-site-1-name' }), { target: { value: 'Bird Site One' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))
  expect(await screen.findByText('Bird Site One')).toBeDefined()
  expect(sentBody(fetchMock, 'PATCH', '/api/sites/site-1')).toMatchObject({ name: 'Bird Site One' })

  fireEvent.click(screen.getByRole('button', { name: 'Archive Bird Site One' }))
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Archive Bird Site One' })).toBeNull())
  fireEvent.click(screen.getByLabelText('Show archived'))
  fireEvent.click(await screen.findByRole('button', { name: 'Restore Bird Site One' }))
  expect(await screen.findByRole('button', { name: 'Archive Bird Site One' })).toBeDefined()
})

test('the add site form fills in coordinates from the device, and says when it cannot', async () => {
  const getCurrentPosition = vi.fn()
  vi.stubGlobal('navigator', { ...navigator, geolocation: { getCurrentPosition } })
  openPage(admin, '/sites')
  await screen.findByText('Bird Survey Site 1')
  const form = screen.getByRole('region', { name: 'Add a monitoring site' })

  getCurrentPosition.mockImplementationOnce((ok: PositionCallback) => ok({ coords: { latitude: -30.5, longitude: 148.25 } } as GeolocationPosition))
  fireEvent.click(within(form).getByRole('button', { name: 'Use my current location' }))
  await waitFor(() => expect((within(form).getByLabelText('Latitude (optional)') as HTMLInputElement).value).toBe('-30.500000'))
  expect((within(form).getByLabelText('Longitude (optional)') as HTMLInputElement).value).toBe('148.250000')

  getCurrentPosition.mockImplementationOnce((_ok: PositionCallback, fail: PositionErrorCallback) => fail({} as GeolocationPositionError))
  fireEvent.click(within(form).getByRole('button', { name: 'Use my current location' }))
  expect(await within(form).findByText(/Could not get your location/)).toBeDefined()
})
