import { PageHead } from '@/shared/PageHead'
import { useEffect, useState, useRef } from 'react'
import { useAdhkar } from '@/shared/worshipContent'
import { copy, share, fmt, variable } from '@/shared/ui'
import { tafqit } from './tafqit.js'
const dailyTabs = [
  { key: 'morning_azkar', id: 'MorninngThkr', name: 'أذكار الصباح', icon: 'fa-solid fa-sun' },
  { key: 'evening_azkar', id: 'AfterNoonThkr', name: 'أذكار المساء', icon: 'fa-solid fa-moon' },
  { key: 'sleep_azkar', id: 'sleepingThkr', name: 'أذكار النوم', icon: 'fa-solid fa-bed' },
  { key: 'prayer_later_azkar', id: 'prayingThkr', name: 'أذكار الصلاة', icon: 'fa-solid fa-mosque' },
] as const
const additionalTabs = [
  { key: 'adhan_azkar', id: 'adhanThkr', name: 'أذكار الأذان', icon: 'fa-solid fa-volume-high' },
  { key: 'wudu_azkar', id: 'wuduThkr', name: 'أذكار الوضوء', icon: 'fa-solid fa-droplet' },
  { key: 'mosque_azkar', id: 'mosqueThkr', name: 'أذكار المسجد', icon: 'fa-solid fa-mosque' },
  { key: 'food_azkar', id: 'foodThkr', name: 'أذكار الطعام والشراب', icon: 'fa-solid fa-utensils' },
] as const
type Category = (typeof dailyTabs | typeof additionalTabs)[number]

export default function Adhkar() {
  const result = useAdhkar(),
    data = result.data
  const [tab, setTab] = useState<Category['key']>(dailyTabs[0].key),
    [counts, setCounts] = useState<Record<number, number>>({})
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const tablist = useRef<HTMLDivElement>(null)
  const [hasOverflow, setHasOverflow] = useState(false)
  const tabs = [...dailyTabs, ...additionalTabs.filter(({ key }) => data?.[key]?.length)]
  const active = tabs.find(({ key }) => key === tab) ?? dailyTabs[0]
  useEffect(() => {
    const list = tablist.current
    if (!list) return
    const observer = new ResizeObserver(() => setHasOverflow(list.scrollWidth > list.clientWidth))
    observer.observe(list)
    for (const button of refs.current.slice(0, tabs.length)) {
      if (button) observer.observe(button)
    }
    return () => observer.disconnect()
  }, [tabs.length])
  function choose(i: number) {
    const next = tabs[i].key
    if (data && next !== active.key) {
      setTab(next)
      setCounts({})
    }
  }
  const list = data?.[active.key] ?? []
  const remaining = (i: number) => Math.max(0, list[i].count - (counts[i] ?? 0))
  const done = list.filter((_, i) => !remaining(i)).length
  const pct = list.length ? Math.round((done / list.length) * 100) : 0
  return (
    <main id="main">
      <PageHead
        label="الأذكار"
        title="أذكار المسلم"
        description="اختر التصنيف المناسب، واضغط على العدّاد لتتبع عدد مرات الذكر."
      />
      <section className="section section--tight container container--narrow athkar">
        <div className="adkar-tabs-wrap">
          <div
            className="tabs adkar-tabs"
            role="tablist"
            aria-label="تصنيفات الأذكار"
            aria-describedby={hasOverflow ? 'adkar-tabs-hint' : undefined}
            ref={tablist}
          >
            {tabs.map((t, i) => (
              <button
                type="button"
                key={t.id}
                role="tab"
                className="tab"
                ref={(el) => {
                  refs.current[i] = el
                }}
                id={t.id}
                data-name={t.name}
                aria-selected={t.key === active.key}
                aria-controls="adkarPanel"
                tabIndex={t.key === active.key ? 0 : -1}
                onClick={() => choose(i)}
                onKeyDown={(e) => {
                  const target: Record<string, number> = {
                    ArrowLeft: (i + 1) % tabs.length,
                    ArrowRight: (i + tabs.length - 1) % tabs.length,
                    Home: 0,
                    End: tabs.length - 1,
                  }
                  if (target[e.key] != null) {
                    e.preventDefault()
                    choose(target[e.key])
                    refs.current[target[e.key]]?.focus()
                  }
                }}
              >
                <i className={t.icon} aria-hidden="true" />
                <span>{t.name}</span>
                <span className="tab__count" data-count-for={t.id}>
                  {data && fmt(data[t.key]?.length ?? 0)}
                </span>
              </button>
            ))}
          </div>
          {hasOverflow && (
            <p id="adkar-tabs-hint" className="adkar-tabs-hint">
              مرّر أفقيًا لعرض باقي التصنيفات
            </p>
          )}
        </div>
        <div id="adkarPanel" role="tabpanel" aria-labelledby={active.id}>
          <div className="adkar-panel__head">
            <h2 id="heading">{active.name}</h2>
            <div className="adkar-progress">
              <div
                className="progress progress--gold"
                role="progressbar"
                aria-label="التقدم في الأذكار"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={pct}
              >
                <div className="progress__bar" id="adkarBar" style={variable('p', pct + '%')}></div>
              </div>
              <span className="num" id="adkarProgressText">
                {fmt(done) + ' / ' + fmt(list.length)}
              </span>
            </div>
          </div>
          <div className="thkrContent" id="thkrContent" aria-live="polite">
            {result.isPending ? (
              <>
                {' '}
                <div className="thkr-card card" aria-hidden="true">
                  <span className="skeleton skeleton--line"></span>
                  <span className="skeleton skeleton--line" style={{ width: '80%' }}></span>
                  <span className="skeleton skeleton--line" style={{ width: '60%' }}></span>
                </div>
                <div className="thkr-card card" aria-hidden="true">
                  <span className="skeleton skeleton--line"></span>
                  <span className="skeleton skeleton--line" style={{ width: '80%' }}></span>
                  <span className="skeleton skeleton--line" style={{ width: '60%' }}></span>
                </div>
                <div className="thkr-card card" aria-hidden="true">
                  <span className="skeleton skeleton--line"></span>
                  <span className="skeleton skeleton--line" style={{ width: '80%' }}></span>
                  <span className="skeleton skeleton--line" style={{ width: '60%' }}></span>
                </div>
              </>
            ) : result.isError ? (
              <div className="empty empty--error">
                <i className="fa-solid fa-triangle-exclamation" aria-hidden="true" />
                <h3>تعذّر تحميل الأذكار</h3>
                <p>تحقق من اتصالك بالإنترنت ثم حاول مرة أخرى.</p>
                <button type="button" className="btn btn--secondary" onClick={() => void result.refetch()}>
                  <i className="fa-solid fa-rotate-right" aria-hidden="true" /> إعادة المحاولة
                </button>
              </div>
            ) : (
              list.map((x, i) => {
                const left = remaining(i)
                return (
                  <article
                    className={'thkr-card card' + (!left ? ' is-done' : '')}
                    data-remaining={left}
                    key={active.key + '-' + i}
                  >
                    <div className="content">
                      <p className="thkr" id={'thkr-' + i}>
                        {x.text}
                      </p>
                    </div>
                    <div className="thkr-card__foot">
                      <span className="time">
                        {tafqit(x.count, { Subject: ['مرة', 'مرتان', 'مرات', 'مرة'], Feminine: 'on' })}
                      </span>
                      <button
                        type="button"
                        className="counter"
                        disabled={!left}
                        aria-label={left ? 'تسجيل مرة. المتبقي ' + fmt(left) : 'تم'}
                        onClick={() => setCounts((last) => ({ ...last, [i]: (last[i] ?? 0) + 1 }))}
                      >
                        {left ? (
                          <span className="counter__num num">{fmt(left)}</span>
                        ) : (
                          <i className="fa-solid fa-check" aria-hidden="true" />
                        )}
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => void copy(x.text.trim())}
                        aria-label="نسخ الذكر"
                        title="نسخ"
                      >
                        <i className="fa-regular fa-copy" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => share(x.text.trim())}
                        aria-label="مشاركة الذكر"
                        title="مشاركة"
                      >
                        <i className="fa-solid fa-share-nodes" aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                )
              })
            )}
          </div>
        </div>
      </section>
    </main>
  )
}
