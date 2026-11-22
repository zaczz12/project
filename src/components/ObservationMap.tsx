import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { CloudOff } from 'lucide-react'
import type { MapObservation, MapSite } from '../helper/mapApi'
import { observationPopup, sitePopup } from './mapPopups'

// Walgett, for when there is nothing to show yet
const DEFAULT_CENTER: L.LatLngTuple = [-30.0236, 148.1157]
const DEFAULT_ZOOM = 10

// Markers are at least 32px so they are easy to tap on an iPad
const observationIcon = (draft: boolean) =>
  L.divIcon({
    className: '',
    html: `<span class="block size-8 rounded-full border-[3px] border-white ${draft ? 'bg-[#b7791f]' : 'bg-[#304e34]'} shadow-md"></span>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -14],
  })

const siteIcon = L.divIcon({
  className: '',
  html: '<span class="block size-8 rotate-45 rounded-md border-[3px] border-[#304e34] bg-white shadow-md"></span>',
  iconSize: [32, 32],
  iconAnchor: [16, 16],
  popupAnchor: [0, -14],
})

// Keeps the whole popup on the map when it opens near an edge, clear of the zoom buttons
const POPUP_OPTIONS: L.PopupOptions = { autoPanPaddingTopLeft: [56, 16], autoPanPaddingBottomRight: [16, 16] }

type Props = {
  sites: MapSite[]
  observations: MapObservation[]
  // Opens an observation from its marker's popup
  onOpen: (id: string) => void
  // Tailwind height class
  className?: string
  label: string
}

// Leaflet map of monitoring sites and observations. Supports touch: drag to pan, pinch to zoom,
// tap a marker for a summary. The background tiles need a connection; markers do not.
export default function ObservationMap({ sites, observations, onOpen, className = 'h-[28rem]', label }: Props) {
  const container = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const markers = useRef<L.LayerGroup | null>(null)
  const openRef = useRef(onOpen)
  const [tilesFailed, setTilesFailed] = useState(false)
  const [online, setOnline] = useState(() => navigator.onLine)

  useEffect(() => {
    openRef.current = onOpen
  }, [onOpen])

  useEffect(() => {
    const update = () => {
      setOnline(navigator.onLine)
      if (navigator.onLine) setTilesFailed(false)
    }
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])

  // Creates the map once
  useEffect(() => {
    if (!container.current) return
    const instance = L.map(container.current, { center: DEFAULT_CENTER, zoom: DEFAULT_ZOOM, zoomControl: true })
    const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    })
    tiles.on('tileerror', () => setTilesFailed(true))
    tiles.on('load', () => setTilesFailed(false))
    tiles.addTo(instance)
    markers.current = L.layerGroup().addTo(instance)
    map.current = instance

    // The map is sized when it is created, so measure again if the page layout changes
    const resize = new ResizeObserver(() => instance.invalidateSize())
    resize.observe(container.current)
    return () => {
      resize.disconnect()
      instance.remove()
      map.current = null
      markers.current = null
    }
  }, [])

  // Redraws the markers when the data changes
  useEffect(() => {
    const instance = map.current
    const layer = markers.current
    if (!instance || !layer) return
    layer.clearLayers()

    for (const site of sites) {
      L.marker([site.latitude, site.longitude], { icon: siteIcon, title: site.name, alt: `Site: ${site.name}`, keyboard: true })
        .bindPopup(sitePopup(site), POPUP_OPTIONS)
        .addTo(layer)
    }
    for (const obs of observations) {
      L.marker([obs.latitude, obs.longitude], {
        icon: observationIcon(obs.status === 'draft'),
        title: obs.categoryName ?? 'Observation',
        alt: `Observation: ${obs.categoryName ?? 'no activity'}`,
        keyboard: true,
        riseOnHover: true,
      })
        .bindPopup(() => observationPopup(obs, (id) => openRef.current(id)), POPUP_OPTIONS)
        .addTo(layer)
    }

    const points = [...sites, ...observations].map((p): L.LatLngTuple => [p.latitude, p.longitude])
    if (points.length === 1) instance.setView(points[0], 14)
    else if (points.length > 1) instance.fitBounds(L.latLngBounds(points), { padding: [40, 40], maxZoom: 15 })
  }, [sites, observations])

  const showOffline = !online || tilesFailed

  return (
    <div className="relative isolate">
      <div ref={container} role="region" aria-label={label} className={`${className} w-full overflow-hidden rounded-xl border border-[#dfe4dc] bg-[#e8ece6] [&_.leaflet-control-attribution]:text-[10px]`} />
      {showOffline && (
        <p role="status" className="pointer-events-none absolute inset-x-3 top-3 z-[1000] flex items-start gap-2 rounded-lg border border-[#e8b49c] bg-[#fff2eb]/95 px-3 py-2 text-sm text-[#8a3413] shadow">
          <CloudOff size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
          The map background can't load without an internet connection. Markers and the list still work.
        </p>
      )}
    </div>
  )
}
