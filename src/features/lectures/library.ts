import { useSyncExternalStore } from 'react'
import { z } from 'zod'
import { lectureId } from './model'

const key = 'lecture-library-v1'
const id = z.string().regex(lectureId)
const time = z.number().nonnegative()
const dates = z.record(id, time)
const progressEntry = z.object({
  at: time,
  seconds: time,
  duration: time.nullable(),
  complete: z.boolean(),
  seriesId: z.string().optional(),
})
const noteEntry = z.object({
  id: z.string(),
  lecture: id,
  text: z.string().max(5000),
  seconds: time.nullable(),
  at: time,
})
const schema = z.object({
  version: z.literal(1),
  favorites: dates,
  later: dates,
  progress: z.record(id, progressEntry),
  notes: z.array(noteEntry),
})
type Library = z.infer<typeof schema>
export type Note = z.infer<typeof noteEntry>
const empty: Library = { version: 1, favorites: {}, later: {}, progress: {}, notes: [] }
const listeners = new Set<() => void>()
let snapshot = { library: empty, error: '' }
let currentRaw: string | null | undefined

function get() {
  try {
    const raw = localStorage.getItem(key)
    if (raw !== currentRaw) {
      currentRaw = raw
      const result = schema.safeParse(raw ? JSON.parse(raw) : empty)
      snapshot = result.success
        ? { library: result.data, error: '' }
        : { library: empty, error: 'تعذّر قراءة البيانات المحلية السابقة.' }
    }
  } catch {
    if (!snapshot.error) snapshot = { library: empty, error: 'تعذّر قراءة التخزين المحلي.' }
  }
  return snapshot
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  const onStorage = (event: StorageEvent) => {
    if (event.key === key || event.key === null) listener()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

export const useLectureLibrary = () => useSyncExternalStore(subscribe, get)

function update(fn: (library: Library) => Library) {
  const library = fn(get().library)
  try {
    const raw = JSON.stringify(library)
    localStorage.setItem(key, raw)
    currentRaw = raw
    snapshot = { library, error: '' }
  } catch {
    snapshot = { ...snapshot, error: 'تعذّر حفظ البيانات. قد تكون مساحة التخزين المحلي ممتلئة.' }
  }
  listeners.forEach((listener) => listener())
  return !snapshot.error
}

export function toggleSaved(group: 'favorites' | 'later', media: string) {
  update((state) => {
    const records = { ...state[group] }
    if (Object.hasOwn(records, media)) delete records[media]
    else records[media] = Date.now()
    return { ...state, [group]: records }
  })
}

export function saveProgress(media: string, seconds: number, duration: number | null, complete: boolean) {
  if (!Number.isFinite(seconds) || seconds < 0) return
  update((state) => ({
    ...state,
    progress: {
      ...state.progress,
      [media]: {
        seconds: duration ? Math.min(seconds, duration) : seconds,
        duration,
        complete: complete || !!state.progress[media]?.complete,
        at: Date.now(),
      },
    },
  }))
}

export function deleteProgress(media: string) {
  update((state) => {
    const progress = { ...state.progress }
    delete progress[media]
    return { ...state, progress }
  })
}

export function saveNote(note: Note) {
  return update((state) => ({
    ...state,
    notes: [note, ...state.notes.filter((previous) => previous.id !== note.id)],
  }))
}
export function deleteNote(id: string) {
  update((state) => ({ ...state, notes: state.notes.filter((note) => note.id !== id) }))
}
export function clearLibrary() {
  update(() => empty)
}
