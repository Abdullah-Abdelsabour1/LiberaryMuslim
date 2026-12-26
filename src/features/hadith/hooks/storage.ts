import { useSyncExternalStore } from 'react'
import { z } from 'zod'
import { hadithSchema, type Hadith } from '../api/hadith'
import { toast } from '@/shared/ui'
const schema = z.object({
  favorites: z.array(hadithSchema),
  recent: z.array(hadithSchema),
  history: z.array(z.string()),
  font: z.number().min(18).max(32),
  resume: z.string(),
  daily: z.object({ day: z.string(), item: hadithSchema }).nullable(),
})
type State = z.infer<typeof schema>
const key = 'muslim.hadith.v1'
const initial: State = { favorites: [], recent: [], history: [], font: 22, resume: '', daily: null }
function read(): State {
  try {
    return schema.parse(JSON.parse(localStorage.getItem(key) || 'null'))
  } catch {
    return initial
  }
}
let state = read()
const listeners = new Set<() => void>()
function emit() {
  listeners.forEach((fn) => fn())
}
function onStorage(e: StorageEvent) {
  if (e.key === key || e.key === null) {
    state = read()
    emit()
  }
}
function subscribe(fn: () => void) {
  listeners.add(fn)
  if (listeners.size === 1) window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(fn)
    if (!listeners.size) window.removeEventListener('storage', onStorage)
  }
}
export function update(fn: (s: State) => State) {
  state = fn(state)
  try {
    localStorage.setItem(key, JSON.stringify(state))
  } catch {
    toast('تعذر حفظ البيانات على الجهاز', true)
  }
  emit()
}
export function useHadithStorage() {
  return useSyncExternalStore(subscribe, () => state)
}
export function toggleFavorite(item: Hadith) {
  update((s) => ({
    ...s,
    favorites: s.favorites.some((h) => h.id === item.id)
      ? s.favorites.filter((h) => h.id !== item.id)
      : [item, ...s.favorites],
  }))
}
export function localDay() {
  const d = new Date()
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
}
export function getSavedDay(day: string) {
  return state.daily?.day === day ? state.daily.item : undefined
}
