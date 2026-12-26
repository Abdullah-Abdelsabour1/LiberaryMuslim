import { z } from 'zod'
import { useState } from 'react'
import { useInitial, load, save, useClient } from '@/shared/storage'
import { bank } from './data'
export const units = 8 + bank.habits.length
const keep = 90
const zero = z.number().int().nonnegative().catch(0)
const record = z.looseObject({
  p: z.array(z.number()).length(5).catch([0, 0, 0, 0, 0]),
  h: z.record(z.string(), z.number()).catch({}),
  ch: zero,
  v: zero,
  vo: zero,
  co: zero,
  mo: zero,
  q: z.number().nullable().catch(null),
})
const schema = z.object({
  days: z.record(z.string(), record),
  quiz: z.object({ c: zero, t: zero }).catch({ c: 0, t: 0 }),
})
type Day = z.infer<typeof record>
type DB = z.infer<typeof schema>
const blank: DB = { days: {}, quiz: { c: 0, t: 0 } }
export function keyOf(d: Date) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-')
}
function totals(d: Day) {
  const pr = d.p.filter(Boolean).length,
    hb = bank.habits.filter((x) => d.h[x.id]).length
  const done = pr + hb + Number(!!d.ch) + Number(!!d.v) + Number(d.q !== null)
  return { pr, hb, done, pct: Math.round((done / units) * 100) }
}
export type Daily = ReturnType<typeof useDaily>
export function useDaily() {
  const ready = useClient()
  const [local] = useState(() => new Date())
  const now = ready ? local : new Date(2000, 0, 1)
  const number = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000)
  const [db, set] = useInitial(blank, () => load('daily-v1', schema, blank))
  const key = keyOf(now),
    day = db.days[key] ?? record.parse({})
  function commit(change: Partial<Day>, quiz = db.quiz) {
    const days = { ...db.days, [key]: { ...day, ...change } }
    for (const old of Object.keys(days).sort().slice(0, -keep)) delete days[old]
    const next = { days, quiz }
    set(next)
    save('daily-v1', next)
  }
  function ago(offset: number) {
    const d = new Date(now)
    d.setDate(d.getDate() - offset)
    return d
  }
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = ago(6 - i),
      key = keyOf(date),
      entry = db.days[key]
    return {
      key,
      today: i === 6,
      on: entry?.ch,
      pct: entry ? totals(entry).pct : 0,
      long: date.toLocaleDateString('ar', { weekday: 'long' }),
      short: date.toLocaleDateString('ar', { weekday: 'short' }),
    }
  })
  let streak = Number(totals(day).pct >= 50)
  for (let i = 1; i <= keep; i++) {
    const entry = db.days[keyOf(ago(i))]
    if (!entry || totals(entry).pct < 50) break
    streak++
  }
  return { ready, number, now, day, commit, week, score: db.quiz, streak, ...totals(day) }
}
