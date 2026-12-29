const prefix = 'tafsir:v1:'
const maxEntries = 60
const maxCharacters = 450_000

export type CachedInterpretation = { text: string; savedAt: number }

function parse(value: string | null): CachedInterpretation | undefined {
  if (!value) return undefined
  try {
    const data = JSON.parse(value)
    if (
      typeof data?.text === 'string' &&
      data.text.trim() &&
      Number.isFinite(data.savedAt) &&
      data.savedAt > 0
    )
      return { text: data.text, savedAt: data.savedAt }
  } catch {
    return undefined
  }
  return undefined
}

export function readInterpretation(key: string) {
  try {
    return parse(localStorage.getItem(prefix + key))
  } catch {
    return undefined
  }
}

export function saveInterpretation(key: string, text: string | null) {
  const storageKey = prefix + key
  try {
    if (text === null) {
      localStorage.removeItem(storageKey)
      return
    }
    const value = JSON.stringify({ text, savedAt: Date.now() })
    if (value.length > maxCharacters) return
    const entries: { key: string; size: number; savedAt: number }[] = []
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i)
      if (!key?.startsWith(prefix) || key === storageKey) continue
      const stored = localStorage.getItem(key)
      if (stored) entries.push({ key, size: stored.length, savedAt: parse(stored)?.savedAt ?? 0 })
    }
    let total = value.length + entries.reduce((length, entry) => length + entry.size, 0)
    entries.sort((a, b) => b.savedAt - a.savedAt)
    while (entries.length >= maxEntries || total > maxCharacters) {
      const oldest = entries.pop()
      if (!oldest) break
      localStorage.removeItem(oldest.key)
      total -= oldest.size
    }
    localStorage.setItem(storageKey, value)
  } catch {
    // The online result remains available in the query cache if storage is blocked or full.
  }
}
