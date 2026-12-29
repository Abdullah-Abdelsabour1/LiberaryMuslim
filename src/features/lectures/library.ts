import { useSyncExternalStore } from 'react'
type Progress = { at: number; seconds: number; duration: number | null; complete: boolean }
export type Note = { id: string; lecture: string; text: string; seconds: number | null; at: number }
type Library = {
  favorites: Record<string, number>
  later: Record<string, number>
  progress: Record<string, Progress>
  notes: Note[]
}
const empty: Library = { favorites: {}, later: {}, progress: {}, notes: [] }
const listeners = new Set<() => void>()
let library = empty

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const useLectureLibrary = () => useSyncExternalStore(subscribe, () => library)

function update(fn: (state: Library) => Library) {
  library = fn(library)
  listeners.forEach((listener) => listener())
  return true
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
