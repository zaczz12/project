import { Camera, Check, CloudUpload, ImagePlus, Images, LoaderCircle, ShieldCheck, Trash2, TriangleAlert } from 'lucide-react'
import { useContext, useEffect, useState, useRef } from 'react'
import { useAuth } from '../auth/AuthContext'
import { apiRequest, errorMessage } from '../helper/api'
import { offlineDb } from '../helper/offlineDb'
import { attachPhoto, removePhoto } from '../helper/photos'

import { PhotoObservationContext } from '../helper/photoContext'

function LocalImage({ blob }: { blob: Blob }) {
  const image = useRef<HTMLImageElement>(null)
  useEffect(() => {
    const next = URL.createObjectURL(blob)
    if (image.current) image.current.src = next
    return () => URL.revokeObjectURL(next)
  }, [blob])
  return <img ref={image} alt="Attached observation photo" className="h-full w-full object-contain" />
}

export default function ObservationPhotos({ fieldKey = null, readOnly = false }: { fieldKey?: string | null; readOnly?: boolean }) {
  const { id: observationId, persisted } = useContext(PhotoObservationContext)
  const { user } = useAuth()
  const userId = user?.id
  const [photos, setPhotos] = useState<{ id: string; blob?: Blob; pending?: boolean }[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const attachmentRevision = useRef(0)
  const removedIds = useRef(new Set<string>())
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null)
  const [notice, setNotice] = useState('')
  useEffect(() => {
    let active = true

    const revision = attachmentRevision.current
    const showLoaded = (loaded: { id: string; blob?: Blob; pending?: boolean }[]) => {
      loaded = loaded.filter((photo) => !removedIds.current.has(photo.id))
      // Update photos if the revision hasn't changed
      if (active) {
        setPhotos((current) => revision === attachmentRevision.current ? loaded : 
        [...loaded, ...current.filter((photo) => !loaded.some((item) => item.id === photo.id))])
      }
    }

    if (!observationId || !userId) return

    async function load() {
      const stored = await offlineDb.photos.where('observationId').equals(observationId).toArray().catch(() => [])

      // Remove photos that were deleted on the device
      for (const photo of stored) {
        if (photo.deleted && photo.ownerId === userId) {
          removedIds.current.add(photo.id)
        }
      }

      // Show stored photos that are active
      const local = stored.filter((photo) => !photo.deleted && photo.ownerId === userId &&
       (readOnly || photo.fieldKey === fieldKey))
      showLoaded(local)

      if (!navigator.onLine || !persisted) return
      
      const remote = await apiRequest<{ id: string; fieldKey: string | null }[]>(`/observations/${observationId}/photos`)
      showLoaded([...local, ...remote.filter((photo) => (readOnly || 
        photo.fieldKey === fieldKey) && !local.some((item) => item.id === photo.id))])
    }

    void load().catch((err) => { if (active && err?.status !== 404) setError(errorMessage(err)) }) 
    return () => { active = false }
  }, [observationId, persisted, userId, fieldKey, readOnly])

  if (!observationId || !user) return null

  async function attach(files: FileList | null) {
    if (!files || !user) return
    // Increase revision count by 1 to prevent useEffect from overwriting photos
    attachmentRevision.current++
    setBusy(true)
    setError('')
    try {
      for (const file of Array.from(files)) {
        const photo = await attachPhoto(file, observationId, user.id, fieldKey)
        setPhotos((current) => [...current, photo])
      }
    } catch (err) { 
      setError(errorMessage(err)) 
    } finally { 
      setBusy(false) 
    }
  }

  async function handleRemove(photoId: string) {
    if (!user || busy) return
    setBusy(true)
    setError('')
    setNotice('')
    attachmentRevision.current++
    try {
      // Remove photo from the observation and mark as deleted
      const queued = await removePhoto(observationId, photoId, user.id, persisted)
      removedIds.current.add(photoId)
      setPhotos((current) => current.filter((photo) => photo.id !== photoId))
      setConfirmRemove(null)
      setNotice(queued ? 'Photo removed on this device. The removal will sync when you save or reconnect.' : 'Photo removed.')
    } catch (err) { 
      setError(errorMessage(err)) 
    } finally { 
      setBusy(false) 
    }
  }
  
  return (
    <section className="my-4 overflow-hidden rounded-xl border border-[#dfe4dc] bg-white shadow-sm" aria-label="Photographs" aria-busy={busy}>
      <div className="flex items-start gap-3 border-b border-[#dfe4dc] bg-[#e5ebe1] px-4 py-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-[#cbd7c6] bg-white/75 text-[#36553a]">
          <Images size={20} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-bold text-[#1c291e]">Photographs</h2>
            <span className="rounded-full bg-white/80 px-2 py-0.5 text-xs font-semibold tabular-nums text-[#36553a]">{photos.length} attached</span>
          </div>
          <p className="mt-0.5 text-xs leading-5 text-[#52634f]">{readOnly ? 'Photos recorded with this observation.' : fieldKey ? 'Capture details of this record in the field.' : 'Add a visual record of what you observed.'}</p>
        </div>
      </div>

      <div className="space-y-4 p-4">
        {!readOnly && (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <label className={`relative flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[#304e34] px-4 py-3 text-sm font-semibold text-white transition focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#36553a] ${busy ? 'cursor-wait opacity-60' : 'cursor-pointer hover:bg-[#243e28]'}`}>
              <Camera size={18} aria-hidden="true" />
              Take photo
              <input className="sr-only" type="file" aria-label="Take photo" accept="image/*" capture="environment" disabled={busy} onChange={(event) => { void attach(event.target.files); event.target.value = '' }} />
            </label>
            <label className={`relative flex min-h-12 items-center justify-center gap-2 rounded-lg border border-[#a8b7a3] bg-[#f7f9f5] px-4 py-3 text-sm font-semibold text-[#36553a] transition focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#36553a] ${busy ? 'cursor-wait opacity-60' : 'cursor-pointer hover:border-[#36553a] hover:bg-[#edf2e9]'}`}>
              <ImagePlus size={18} aria-hidden="true" />
              Choose from library
              <input className="sr-only" type="file" aria-label="Photo library" accept="image/*" multiple disabled={busy} onChange={(event) => { void attach(event.target.files); event.target.value = '' }} />
            </label>
          </div>
        )}

        {busy && (
          <p role="status" className="flex items-center gap-2 rounded-lg border border-[#d5dfd0] bg-[#f0f5ed] px-3 py-2.5 text-sm text-[#36553a]">
            <LoaderCircle size={17} className="shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" />
            {confirmRemove ? 'Removing photo\u2026' : 'Preparing and saving your photos\u2026'}
          </p>
        )}
        {notice && <p role="status" className="rounded-lg bg-[#f0f5ed] px-3 py-2.5 text-sm text-[#36553a]">{notice}</p>}
        {error && (
          <p role="alert" className="flex items-start gap-2 rounded-lg border border-[#e6c4bf] bg-[#fbeceb] px-3 py-2.5 text-sm leading-5 text-[#7a2620]">
            <TriangleAlert size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
            {error}
          </p>
        )}

        {photos.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {photos.map((photo, index) => (
              <figure key={photo.id} className="min-w-0 overflow-hidden rounded-lg border border-[#dfe4dc] bg-white">
                <div className="aspect-[4/3] overflow-hidden bg-[#f0f2ed] p-1">
                  {photo.blob ? <LocalImage blob={photo.blob} /> : <img src={`/api/observations/${observationId}/photos/${photo.id}`} alt="Attached observation photo" className="h-full w-full object-contain" loading="lazy" />}
                </div>
                <figcaption className="space-y-1 border-t border-[#e8ece5] px-3 py-2.5">
                  <div className="flex items-center justify-between gap-1">
                    <p className="text-xs font-semibold text-[#243c29]">Photo {index + 1}</p>
                    {!readOnly && <button type="button" aria-label={`Remove photo ${index + 1}`} disabled={busy} onClick={() => setConfirmRemove(photo.id)} className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-md text-[#8a3830] transition hover:bg-[#fbeceb] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8a3830] disabled:cursor-wait disabled:opacity-50"><Trash2 size={16} aria-hidden="true" /></button>}
                  </div>
                  <p className="flex items-center gap-1.5 text-[11px] text-[#60705c]">
                    {photo.pending ? <CloudUpload size={13} className="shrink-0" aria-hidden="true" /> : <Check size={13} className="shrink-0" aria-hidden="true" />}
                    {photo.pending ? 'Saved on device' : 'Uploaded'}
                  </p>
                </figcaption>
                {!readOnly && confirmRemove === photo.id && <div className="space-y-2 border-t border-[#e6c4bf] bg-[#fff5f3] p-3">
                  <p className="text-xs font-semibold text-[#7a2620]">Remove this photo?</p>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" disabled={busy} onClick={() => void handleRemove(photo.id)} className="min-h-10 flex-1 rounded-md bg-[#8a3830] px-3 py-2 text-xs font-semibold text-white hover:bg-[#702a24] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8a3830] disabled:opacity-50">Remove</button>
                    <button type="button" disabled={busy} onClick={() => setConfirmRemove(null)} className="min-h-10 flex-1 rounded-md border border-[#d9c4bf] bg-white px-3 py-2 text-xs font-semibold text-[#62463f] hover:bg-[#f8ece8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8a3830] disabled:opacity-50">Cancel</button>
                  </div>
                </div>}
              </figure>
            ))}
          </div>
        ) : !busy && (
          <div className="flex flex-col items-center rounded-lg border border-dashed border-[#c9d3c3] bg-[#f8faf6] px-4 py-6 text-center">
            <span className="mb-2 flex size-11 items-center justify-center rounded-full bg-[#e9efe3] text-[#698261]"><Images size={21} aria-hidden="true" /></span>
            <p className="text-sm font-semibold text-[#40523b]">No photographs attached yet</p>
            {!readOnly && <p className="mt-1 max-w-64 text-xs leading-5 text-[#6a7665]">Take a photo or choose one or more images from your library.</p>}
          </div>
        )}

        {!readOnly && (
          <div className="flex items-start gap-2 border-t border-[#edf0e9] pt-3 text-xs leading-5 text-[#60705c]">
            <ShieldCheck size={16} className="mt-0.5 shrink-0 text-[#698261]" aria-hidden="true" />
            <p>Photos are saved on this device, even offline. Save the observation to upload them securely.</p>
          </div>
        )}
      </div>
    </section>
  )
}
