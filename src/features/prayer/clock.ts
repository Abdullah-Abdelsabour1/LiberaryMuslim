export const order = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as const
const prayers = order.filter((p) => p !== 'Sunrise')
export const ar = (n: number, min = 1) =>
  n.toLocaleString('ar-EG', { minimumIntegerDigits: min, useGrouping: false })
export function seconds(t: string) {
  const m = /(\d{1,2}):(\d{2})/.exec(t)
  return m ? +m[1] * 3600 + +m[2] * 60 : 0
}
export function calculate(times: Record<(typeof order)[number], string>, date: Date, timeZone: string) {
  const [h, m, s] = date.toLocaleTimeString('en-GB', { timeZone, hour12: false }).split(':').map(Number)
  const now = (h % 24) * 3600 + m * 60 + s
  const idx = prayers.findIndex((p) => seconds(times[p]) > now)
  const next = prayers[idx] ?? 'Fajr'
  const target = seconds(times[next]) + (idx < 0 ? 86400 : 0)
  const previous = seconds(times[idx <= 0 ? 'Isha' : prayers[idx - 1]]) - (idx === 0 ? 86400 : 0)
  const left = target - now
  return {
    now,
    next,
    pct: Math.min(100, Math.max(0, (100 * (now - previous)) / (target - previous))),
    countdown: [Math.floor(left / 3600), Math.floor((left % 3600) / 60), left % 60]
      .map((x) => ar(x, 2))
      .join(':'),
  }
}
