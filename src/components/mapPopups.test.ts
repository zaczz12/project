// @vitest-environment jsdom
import { expect, test, vi } from 'vitest'
import { observationPopup, sitePopup } from './mapPopups'

const obs = {
  id: 'obs-1', status: 'complete' as const, observedAt: '2026-10-09T09:00:00+11:00', categoryId: 'cat-1',
  categoryName: 'Bird Survey', place: 'Bird Survey Site 1', recordedBy: 'Kevin B', latitude: -30, longitude: 148,
}

test('an observation popup shows the activity, date and site', () => {
  const popup = observationPopup(obs, () => {})

  expect(popup.textContent).toContain('Bird Survey')
  expect(popup.textContent).toContain('9 Oct 2026')
  expect(popup.textContent).toContain('Site: Bird Survey Site 1')
  expect(observationPopup({ ...obs, status: 'draft' }, () => {}).textContent).toContain('Draft')
})

test('the popup button opens the observation', () => {
  const onOpen = vi.fn()
  const popup = observationPopup(obs, onOpen)

  popup.querySelector('button')!.click()

  expect(onOpen).toHaveBeenCalledWith('obs-1')
})

test('names typed by staff are shown as text, not HTML', () => {
  const popup = observationPopup({ ...obs, place: '<img src=x onerror=alert(1)>' }, () => {})
  const site = sitePopup({ id: 's', name: '<b>Site</b>', description: null, latitude: -30, longitude: 148 })

  expect(popup.querySelector('img')).toBeNull()
  expect(popup.textContent).toContain('<img src=x onerror=alert(1)>')
  expect(site.querySelector('b')).toBeNull()
})
