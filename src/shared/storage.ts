import { useState, useSyncExternalStore } from 'react'
import type { ZodType } from 'zod'
type Key =
  | 'daily-v1'
  | 'daily-verse-cache-v1'
  | 'reader-font-scale'
  | 'prayer-governorate'
  | 'tasbih-v1'
  | 'lecture'
  | 'qibla-location-v1'
  | 'dua-favorites-v1'
export function read(key: Key) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
export function load<T>(key: Key, schema: ZodType<T>, fallback: T): T {
  try {
    const result = schema.safeParse(JSON.parse(read(key) ?? 'null'))
    return result.success ? result.data : fallback
  } catch {
    return fallback
  }
}
export function save(key: Key, value: unknown) {
  try {
    localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value))
    return true
  } catch {
    return false
  }
}
export function remove(key: Key) {
  try {
    localStorage.removeItem(key)
    return true
  } catch {
    return false
  }
}
const subscribe = () => () => {}
export function useClient() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  )
}
export function useInitial<T>(initial: T, restore: () => T) {
  const ready = useClient()
  const [value, set] = useState(restore)
  return [ready ? value : initial, set] as const
}
