import { useState, useRef, useEffect, type CSSProperties, type RefObject } from 'react'
export const fmt = (n: number) => n.toLocaleString('ar-EG')
export const variable = (name: string, value: string | number) => ({ ['--' + name]: value }) as CSSProperties
export function Search({
  label,
  accessibleName,
  id,
  value,
  change,
}: {
  accessibleName?: string
  label: string
  id?: string
  value: string
  change: (q: string) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <div className="search">
      <i className="fa-solid fa-magnifying-glass search__icon" aria-hidden="true" />
      <input
        ref={input}
        type="search"
        className="input"
        id={id}
        aria-label={accessibleName ?? label}
        placeholder={label}
        autoComplete="off"
        value={value}
        onChange={(e) => change(e.target.value)}
      />
      <button
        type="button"
        className="search__clear"
        aria-label="مسح البحث"
        onClick={() => {
          change('')
          input.current?.focus()
        }}
      >
        <i className="fa-solid fa-xmark" aria-hidden="true" />
      </button>
    </div>
  )
}
export function useFilter<T>(all: T[], label: (item: T) => string) {
  const [value, change] = useState('')
  const q = normalize(value)
  const items = q ? all.filter((item) => normalize(label(item)).includes(q)) : all
  const count = all.length ? (
    <>
      <strong>{fmt(items.length)}</strong>
      {q ? ' من ' + fmt(all.length) : ' نتيجة'}
    </>
  ) : null
  return { value, change, items, count, empty: !!all.length && !items.length }
}
export function useModal(open: boolean, dialog: RefObject<HTMLElement | null>, close: () => void) {
  useEffect(() => {
    if (!open) return
    const prev = document.activeElement
    document.body.classList.add('no-scroll')
    const timer = setTimeout(
      () =>
        dialog.current
          ?.querySelector<HTMLElement>(
            dialog.current.id === 'drawer' && matchMedia('(min-width:992px)').matches ? 'input' : 'button',
          )
          ?.focus(),
      60,
    )
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape') close()
      if (e.key !== 'Tab') return
      const nodes = Array.from(
        dialog.current?.querySelectorAll<HTMLElement>('a[href],button:enabled,input,select') ?? [],
      ).filter((n) => !n.hidden && n.offsetParent)
      const edge = e.shiftKey ? nodes[0] : nodes.at(-1)
      if (edge === document.activeElement) {
        e.preventDefault()
        ;(e.shiftKey ? nodes.at(-1) : nodes[0])?.focus()
      }
    }
    document.addEventListener('keydown', key)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('keydown', key)
      document.body.classList.remove('no-scroll')
      if (prev instanceof HTMLElement) prev.focus({ preventScroll: true })
    }
  }, [open, dialog, close])
}
export function toast(message: string, error = false) {
  window.dispatchEvent(new CustomEvent('notice', { detail: { message, error } }))
}
type Notice = { message: string; error: boolean; id: number }
function Toast({ notice, remove }: { notice: Notice; remove: (id: number) => void }) {
  const [leaving, set] = useState(false)
  useEffect(() => {
    const a = setTimeout(() => set(true), 2800),
      b = setTimeout(() => remove(notice.id), 3060)
    return () => {
      clearTimeout(a)
      clearTimeout(b)
    }
  }, [notice.id, remove])
  return (
    <div className={'toast' + (notice.error ? ' toast--error' : '') + (leaving ? ' is-leaving' : '')}>
      <i
        aria-hidden="true"
        className={'fa-solid ' + (notice.error ? 'fa-circle-exclamation' : 'fa-circle-check')}
      />
      <span>{notice.message}</span>
    </div>
  )
}
export function Toasts() {
  const [list, set] = useState<Notice[]>([])
  const [remove] = useState(() => (id: number) => set((l) => l.filter((t) => t.id !== id)))
  useEffect(() => {
    let id = 0
    function receive(e: Event) {
      const item = { ...(e as CustomEvent<Notice>).detail, id: ++id }
      set((l) => [...l, item])
    }
    window.addEventListener('notice', receive)
    return () => window.removeEventListener('notice', receive)
  }, [])
  return list.length ? (
    <div className="toast-region" role="status" aria-live="polite">
      {list.map((t) => (
        <Toast key={t.id} notice={t} remove={remove} />
      ))}
    </div>
  ) : null
}
export async function copy(text: string) {
  let ok = false
  try {
    await navigator.clipboard.writeText(text)
    ok = true
  } catch {
    const field = document.createElement('textarea')
    field.value = text
    field.style.cssText = 'position:fixed;opacity:0;top:0'
    document.body.append(field)
    field.select()
    try {
      ok = document.execCommand('copy')
    } catch {
      ok = false
    } finally {
      field.remove()
    }
  }
  toast(ok ? 'تم النسخ' : 'تعذّر النسخ', !ok)
}
export function share(text: string) {
  if (navigator.share) void navigator.share({ text, title: document.title }).catch(() => {})
  else void copy(text)
}
export function normalize(text: string) {
  return String(text || '')
    .normalize('NFKD')
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '') // tashkeel + tatweel
    .replace(/[\u0622\u0623\u0625\u0671]/g, '\u0627') // آ أ إ ٱ -> ا
    .replace(/\u0649/g, '\u064A') // ى -> ي
    .replace(/\u0629/g, '\u0647') // ة -> ه
    .replace(/\u0624/g, '\u0648') // ؤ -> و
    .replace(/\u0626/g, '\u064A') // ئ -> ي
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .trim()
}
