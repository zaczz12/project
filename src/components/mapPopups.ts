// Popup contents for map markers. Built as DOM elements with textContent, so names typed by
// staff are never treated as HTML.
import type { MapObservation, MapSite } from '../helper/mapApi'

// Leaflet gives popup paragraphs a 17px margin, which is why the margin classes below end in !
// Without it a popup is over 300px tall and does not fit on a small map.
function element<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string) {
  const el = document.createElement(tag)
  el.className = className
  if (text !== undefined) el.textContent = text
  return el
}

export function formatMapDate(value: string | null) {
  if (!value) return 'No date'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'No date' : date.toLocaleString('en-AU', { dateStyle: 'medium', timeStyle: 'short' })
}

// Activity, date and site, with a button that opens the observation
export function observationPopup(obs: MapObservation, onOpen: (id: string) => void) {
  const root = element('div', 'grid gap-1 text-sm text-[#202820]')
  const title = element('p', 'm-0! font-semibold text-[#304e34]', obs.categoryName ?? 'No activity selected')
  if (obs.status === 'draft') title.append(element('span', 'ml-2 rounded-full bg-[#f6e7c1] px-2 py-0.5 text-xs text-[#6b4e00]', 'Draft'))
  root.append(
    title,
    element('p', 'm-0!', formatMapDate(obs.observedAt)),
    element('p', 'm-0!', `Site: ${obs.place ?? 'No location'}`),
    element('p', 'm-0! text-xs text-[#52634f]', `Recorded by ${obs.recordedBy}`),
  )
  const open = element(
    'button',
    'mt-1 min-h-11 cursor-pointer rounded-lg bg-[#304e34] px-3 text-sm font-semibold text-white hover:bg-[#243e28]',
    'Open observation',
  )
  open.type = 'button'
  open.addEventListener('click', () => onOpen(obs.id))
  root.append(open)
  return root
}

export function sitePopup(site: MapSite) {
  const root = element('div', 'grid gap-1 text-sm text-[#202820]')
  root.append(element('p', 'm-0! font-semibold text-[#304e34]', site.name), element('p', 'm-0! text-xs text-[#52634f]', 'Monitoring site'))
  if (site.description) root.append(element('p', 'm-0!', site.description))
  return root
}
