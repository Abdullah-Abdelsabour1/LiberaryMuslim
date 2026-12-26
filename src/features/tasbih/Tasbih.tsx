import { PageHead } from '@/shared/PageHead'
import { useRef, useState, useEffect } from 'react'
import { fmt, variable, toast } from '@/shared/ui'
import { useCounter, presets, clean, type Item } from './counter'
function show(d: HTMLDialogElement | null) {
  d?.showModal()
  document.body.classList.add('no-scroll')
}
function unlock() {
  if (!document.querySelector('dialog[open]')) document.body.classList.remove('no-scroll')
}
const option = (x: Item) => (
  <option key={x.id} value={x.id}>
    {x.text}
  </option>
)
function Editor({ item, cancel, commit }: { item: Item; cancel: () => void; commit: (x: string) => string }) {
  const field = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    field.current?.focus()
    field.current?.select()
  }, [])
  function submit() {
    const msg = commit(clean(field.current?.value ?? ''))
    if (msg) {
      setError(msg)
      field.current?.focus()
    }
  }
  return (
    <>
      <input
        type="text"
        ref={field}
        aria-invalid={!!error}
        className="input"
        maxLength={120}
        defaultValue={item.text}
        aria-label="تعديل الذكر"
        onKeyDown={(e) => {
          if (e.key === 'Enter') submit()
          if (e.key === 'Escape') {
            e.preventDefault()
            e.stopPropagation()
            cancel()
          }
        }}
      />
      <button type="button" className="icon-btn" aria-label="حفظ التعديل" title="حفظ" onClick={submit}>
        <i className="fa-solid fa-check" aria-hidden="true" />
      </button>
      <button type="button" className="icon-btn" aria-label="إلغاء التعديل" title="إلغاء" onClick={cancel}>
        <i className="fa-solid fa-xmark" aria-hidden="true" />
      </button>
      <span className="field__error" style={{ display: error ? 'block' : 'none' }}>
        {error}
      </span>
    </>
  )
}
export default function Tasbih() {
  useEffect(
    () => () => {
      if (!document.querySelector('dialog[open]')) document.body.classList.remove('no-scroll')
    },
    [],
  )
  const { state, update, tap, step, item, n, pct, validate } = useCounter()
  const { selected, custom, goal } = state
  const goalInput = useRef<HTMLInputElement>(null),
    input = useRef<HTMLInputElement>(null)
  const manage = useRef<HTMLDialogElement>(null),
    confirmDlg = useRef<HTMLDialogElement>(null),
    cancel = useRef<HTMLButtonElement>(null)
  const edits = useRef<Record<string, HTMLButtonElement | null>>({})
  const [text, setText] = useState(''),
    [error, setError] = useState(''),
    [editing, setEditing] = useState(''),
    [bad, setBad] = useState(false)
  const [deleting, setDeleting] = useState<Item | null>(null)
  function finish(id: string) {
    setEditing('')
    requestAnimationFrame(() => edits.current[id]?.focus())
  }
  function setGoal(goal: number) {
    setBad(false)
    update({ goal })
    if (goalInput.current) goalInput.current.value = ''
  }
  function ask(target: Item | null) {
    setDeleting(target)
    show(confirmDlg.current)
    cancel.current?.focus()
  }
  function confirm() {
    confirmDlg.current?.close()
    const counts = { ...state.counts }
    delete counts[deleting?.id ?? selected]
    if (deleting) {
      update({
        custom: custom.filter((c) => c.id !== deleting.id),
        selected: deleting.id === selected ? 'p1' : selected,
        counts,
      })
      toast('تم حذف الذكر')
    } else {
      update({ counts })
      toast('تمت إعادة ضبط العدّاد')
    }
  }
  function add() {
    const value = clean(text)
    input.current?.focus()
    const msg = validate(value)
    if (msg) {
      setError(msg)
      return
    }
    const id = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
    update({ custom: [...custom, { id, text: value }], selected: id })
    setText('')
    setEditing('')
    toast('تمت إضافة الذكر')
  }
  return (
    <main id="main">
      <PageHead
        label="السبحة الإلكترونية"
        title="السبحة الإلكترونية"
        description="اختر الذكر وحدّد هدفك، ثم اضغط على الدائرة للتسبيح. يُحفظ تقدمك تلقائياً على جهازك."
        parent={{ href: '/adhkar', label: 'الأذكار' }}
      />
      <section className="section section--tight container container--narrow">
        <div id="tasbih" className={'tasbih card' + (n >= goal ? ' is-goal' : '')} data-ready={true}>
          <div className="tasbih__pick">
            <button
              type="button"
              className="icon-btn"
              id="tsPrev"
              aria-label="الذكر السابق"
              onClick={() => {
                step(-1)
              }}
            >
              <i className="fa-solid fa-chevron-right" aria-hidden="true"></i>
            </button>
            <div className="field tasbih__select">
              <label htmlFor="tsSelect">الذكر</label>
              <select
                id="tsSelect"
                className="select"
                value={selected}
                onChange={(e) => update({ selected: e.target.value })}
              >
                <optgroup label="أذكار جاهزة">{presets.map(option)}</optgroup>
                {custom.length > 0 && <optgroup label="أذكاري">{custom.map(option)}</optgroup>}
              </select>
            </div>
            <button
              type="button"
              className="icon-btn"
              id="tsNext"
              aria-label="الذكر التالي"
              onClick={() => {
                step(1)
              }}
            >
              <i className="fa-solid fa-chevron-left" aria-hidden="true"></i>
            </button>
          </div>
          <p className="tasbih__dhikr" id="tsDhikr" aria-live="polite">
            {item.text}
          </p>
          <div className="tasbih__ring" id="tsRing" style={variable('p', pct)}>
            <button
              type="button"
              className="tasbih__btn"
              id="tsTap"
              aria-describedby="tsStatus"
              onClick={(e) => tap(e.currentTarget)}
            >
              <span className="tasbih__num num" id="tsCount">
                {n}
              </span>
              <span className="tasbih__hint">اضغط للتسبيح</span>
            </button>
          </div>
          <div className="tasbih__meta">
            <div
              className="progress progress--gold"
              role="progressbar"
              id="tsProgress"
              aria-label="نسبة الإنجاز"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={pct}
            >
              <div className="progress__bar" id="tsBar" style={variable('p', pct + '%')}></div>
            </div>
            <p className="tasbih__status" id="tsStatus" role="status" aria-live="polite">
              {n >= goal
                ? n === goal
                  ? 'ما شاء الله، أتممت الهدف: ' + fmt(goal)
                  : 'تجاوزت الهدف (' + fmt(goal) + ') — ' + fmt(n - goal) + ' زيادة'
                : fmt(n) + ' من ' + fmt(goal) + ' — ' + fmt(pct) + '٪'}
            </p>
          </div>
          <fieldset className="tasbih__goals">
            <legend>الهدف</legend>
            <div className="tabs tasbih__chips" id="tsGoals">
              <button
                type="button"
                className="tab tasbih__goal"
                data-goal="33"
                aria-pressed={goal === 33}
                onClick={() => setGoal(33)}
              >
                ٣٣
              </button>
              <button
                type="button"
                className="tab tasbih__goal"
                data-goal="100"
                aria-pressed={goal === 100}
                onClick={() => setGoal(100)}
              >
                ١٠٠
              </button>
              <button
                type="button"
                className="tab tasbih__goal"
                data-goal="1000"
                aria-pressed={goal === 1000}
                onClick={() => setGoal(1000)}
              >
                ١٠٠٠
              </button>
            </div>
            <form
              className="tasbih__custom"
              id="tsGoalForm"
              noValidate
              onSubmit={(e) => {
                e.preventDefault()
                const g = Number(goalInput.current?.value)
                if (!Number.isInteger(g) || g < 1 || g > 100000) {
                  setBad(true)
                  goalInput.current?.focus()
                  return
                }
                setGoal(g)
                toast('تم تحديد الهدف: ' + fmt(g))
              }}
            >
              <div id="tsGoalField" className={bad ? 'field has-error' : 'field'}>
                <label htmlFor="tsGoalInput">هدف مخصص</label>
                <input
                  id="tsGoalInput"
                  className="input"
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="100000"
                  step="1"
                  placeholder="مثال: ٥٠٠"
                  ref={goalInput}
                  onChange={() => setBad(false)}
                  aria-invalid={bad}
                />
                <span className="field__error" id="tsGoalError">
                  أدخل رقماً صحيحاً بين ١ و١٠٠٬٠٠٠.
                </span>
              </div>
              <button type="submit" className="btn btn--secondary">
                تطبيق
              </button>
            </form>
          </fieldset>
          <div className="tasbih__actions">
            <button
              type="button"
              className="btn btn--secondary"
              id="tsManage"
              onClick={() => {
                setError('')
                setText('')
                setEditing('')
                show(manage.current)
              }}
            >
              <i className="fa-solid fa-pen" aria-hidden="true"></i> أذكاري المخصصة
            </button>
            <button
              type="button"
              className="btn btn--ghost"
              id="tsReset"
              onClick={() => {
                if (!n) toast('العدّاد عند الصفر بالفعل')
                else ask(null)
              }}
            >
              <i className="fa-solid fa-rotate-left" aria-hidden="true"></i> إعادة ضبط العدّاد
            </button>
          </div>
        </div>
      </section>
      <dialog
        className="dialog"
        id="tsManageDlg"
        aria-labelledby="tsManageTitle"
        ref={manage}
        onClose={unlock}
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close()
        }}
      >
        <div className="dialog__head">
          <h2 id="tsManageTitle">أذكاري المخصصة</h2>
          <button
            type="button"
            className="icon-btn"
            data-dlg-close=""
            aria-label="إغلاق"
            onClick={() => manage.current?.close()}
          >
            <i className="fa-solid fa-xmark" aria-hidden="true"></i>
          </button>
        </div>
        <form
          className="dialog__form"
          id="tsAddForm"
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            add()
          }}
        >
          <div id="tsAddField" className={error ? 'field has-error' : 'field'}>
            <label htmlFor="tsAddInput">إضافة ذكر</label>
            <input
              id="tsAddInput"
              className="input"
              type="text"
              maxLength={120}
              autoComplete="off"
              placeholder="اكتب الذكر هنا"
              ref={input}
              value={text}
              onChange={(e) => {
                setError('')
                setText(e.target.value)
              }}
              aria-invalid={!!error}
            />
            <span className="field__error" id="tsAddError">
              {error}
            </span>
          </div>
          <button type="submit" className="btn" id="tsAddBtn">
            إضافة
          </button>
        </form>
        <ul className="list-reset ts-list" id="tsList">
          {custom.map((x) => (
            <li className={'ts-item' + (editing === x.id ? ' is-editing' : '')} key={x.id} data-id={x.id}>
              {editing === x.id ? (
                <Editor
                  item={x}
                  cancel={() => finish(x.id)}
                  commit={(value) => {
                    const msg = validate(value, x.id)
                    if (msg) return msg
                    update({ custom: custom.map((c) => (c === x ? { ...x, text: value } : c)) })
                    finish(x.id)
                    toast('تم تعديل الذكر')
                    return ''
                  }}
                />
              ) : (
                <>
                  <span className="ts-item__text">{x.text}</span>
                  <button
                    ref={(el) => {
                      edits.current[x.id] = el
                    }}
                    type="button"
                    className="icon-btn"
                    aria-label={'تعديل: ' + x.text}
                    title="تعديل"
                    onClick={() => setEditing(x.id)}
                  >
                    <i className="fa-solid fa-pen" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={'حذف: ' + x.text}
                    title="حذف"
                    onClick={() => ask(x)}
                  >
                    <i className="fa-regular fa-trash-can" aria-hidden="true" />
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
        <p className="ts-empty" id="tsListEmpty" hidden={custom.length > 0}>
          لم تضف أذكاراً مخصصة بعد.
        </p>
      </dialog>
      <dialog
        className="dialog dialog--sm"
        id="tsConfirmDlg"
        aria-labelledby="tsConfirmTitle"
        aria-describedby="tsConfirmMsg"
        ref={confirmDlg}
        onClose={unlock}
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close()
        }}
      >
        <div className="dialog__head">
          <h2 id="tsConfirmTitle">{deleting ? 'حذف الذكر؟' : 'إعادة ضبط العدّاد؟'}</h2>
        </div>
        <p className="dialog__msg" id="tsConfirmMsg">
          {deleting
            ? 'سيُحذف «' + deleting.text + '» مع عدّاده المحفوظ.'
            : 'سيعود عدّاد «' + item.text + '» (' + fmt(n) + ') إلى الصفر. يبقى الذكر والهدف كما هما.'}
        </p>
        <div className="dialog__foot">
          <button
            type="button"
            className="btn btn--secondary"
            data-dlg-close=""
            onClick={() => confirmDlg.current?.close()}
            ref={cancel}
          >
            إلغاء
          </button>
          <button
            type="button"
            id="tsConfirmOk"
            onClick={() => {
              confirm()
            }}
            className={'btn btn--danger'}
          >
            {deleting ? 'حذف' : 'نعم، صفّر العدّاد'}
          </button>
        </div>
      </dialog>
    </main>
  )
}
