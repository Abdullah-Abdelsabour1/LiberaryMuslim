import { useEffect, useRef } from 'react'
import { z } from 'zod'
import { load, save, useInitial } from '@/shared/storage'
import { fmt, toast } from '@/shared/ui'
export const presets = [
  { id: 'p1', text: 'سبحان الله' },
  { id: 'p2', text: 'الحمد لله' },
  { id: 'p3', text: 'الله أكبر' },
  { id: 'p4', text: 'أستغفر الله' },
  { id: 'p5', text: 'لا إله إلا الله' },
  { id: 'p6', text: 'سبحان الله وبحمده' },
]
export type Item = (typeof presets)[number]
export const clean = (text: string) => text.replace(/\s+/g, ' ').trim().slice(0, 120)
const schema = z.object({
  selected: z.string().catch('p1'),
  goal: z.coerce.number().int().min(1).max(100000).catch(33),
  counts: z.record(z.string(), z.coerce.number().int().min(0).max(999999).catch(0)).catch({}),
  custom: z.array(z.object({ id: z.string(), text: z.string() })).catch([]),
})
type State = z.infer<typeof schema>
const initial: State = { selected: 'p1', goal: 33, counts: {}, custom: [] }
export function restore() {
  const state = load('tasbih-v1', schema, initial)
  const custom = state.custom.filter((x) => /^c[\w-]{1,30}$/.test(x.id) && clean(x.text))
  const selected = presets.concat(custom).some((x) => x.id === state.selected) ? state.selected : 'p1'
  return { ...state, custom, selected }
}
export function useCounter() {
  const [state, set] = useInitial(initial, restore),
    failed = useRef(false)
  useEffect(() => {
    function sync(e: StorageEvent) {
      if (e.key === 'tasbih-v1') set(restore())
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [set])
  const all = presets.concat(state.custom),
    index = all.findIndex((x) => x.id === state.selected),
    item = all[index]
  const n = state.counts[item.id] ?? 0,
    pct = Math.min(100, Math.floor((n / state.goal) * 100))
  function update(change: Partial<State>) {
    const next = { ...state, ...change }
    set(next)
    const ok = save('tasbih-v1', next)
    if (!ok && !failed.current) toast('تعذّر حفظ التقدم على هذا المتصفح', true)
    failed.current = !ok
  }
  function step(d: number) {
    update({ selected: all[(index + d + all.length) % all.length].id })
  }
  function tap(button: HTMLButtonElement) {
    if (n >= 999999) {
      toast('وصلت إلى الحد الأقصى للعدّاد، أعد ضبطه للمتابعة', true)
      return
    }
    update({ counts: { ...state.counts, [item.id]: n + 1 } })
    navigator.vibrate?.(n + 1 === state.goal ? [60, 40, 60] : 12)
    if (n + 1 === state.goal) toast('ما شاء الله! بلغت هدفك: ' + fmt(state.goal))
    button.classList.remove('is-pulse')
    void button.offsetWidth
    button.classList.add('is-pulse')
  }
  function validate(value: string, id?: string) {
    if (!value) return id ? 'الذكر لا يمكن أن يكون فارغاً.' : 'اكتب الذكر قبل الإضافة.'
    return all.some((x) => x.id !== id && x.text === value) ? 'هذا الذكر موجود بالفعل.' : ''
  }
  return { state, update, tap, step, item, n, pct, validate }
}
