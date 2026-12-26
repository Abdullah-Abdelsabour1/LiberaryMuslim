import { PageHead } from '@/shared/PageHead'
import { z } from 'zod'
import { useResource } from '@/shared/api'
import { useState, useRef } from 'react'
import { library } from '@/shared/api'
import { copy, share, fmt, variable } from '@/shared/ui'
import { tafqit } from './tafqit.js'
const tabs = [
  { id: 'MorninngThkr', name: 'أذكار الصباح', icon: 'fa-solid fa-sun' },
  { id: 'AfterNoonThkr', name: 'أذكار المساء', icon: 'fa-solid fa-moon' },
  { id: 'sleepingThkr', name: 'أذكار النوم', icon: 'fa-solid fa-bed' },
  { id: 'prayingThkr', name: 'أذكار الصلاة', icon: 'fa-solid fa-mosque' },
]
const keys = ['morningAdkar', 'AfterNoonAdkar', 'sleepingAdkar', 'prayingAdkar'] as const
const section = z.array(z.object({ content: z.string(), count: z.union([z.string(), z.number()]) }))
const schema = z.object({
  morningAdkar: section,
  AfterNoonAdkar: section,
  sleepingAdkar: section,
  prayingAdkar: section,
})
export default function Adhkar() {
  const result = useResource(library + '/athkar/', schema),
    data = result.data
  const [tab, setTab] = useState(0),
    [counts, setCounts] = useState<Record<number, number>>({})
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  function choose(i: number) {
    if (data) {
      setTab(i)
      setCounts({})
    }
  }
  const list = data?.[keys[tab]] ?? []
  const remaining = (i: number) => (parseInt(String(list[i].count), 10) || 1) - (counts[i] ?? 0)
  const done = list.filter((_, i) => !remaining(i)).length,
    pct = list.length ? Math.round((done / list.length) * 100) : 0
  return (
    <main id="main">
      <PageHead
        label="الأذكار"
        title="أذكار المسلم"
        description="اختر الوقت المناسب، واضغط على العدّاد لتتبع عدد مرات الذكر."
      />
      <section className="section section--tight container container--narrow athkar">
        <div className="tabs adkar-tabs" role="tablist" aria-label="تصنيفات الأذكار">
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
              aria-selected={i === tab}
              aria-controls="adkarPanel"
              tabIndex={i === tab ? 0 : -1}
              onClick={() => choose(i)}
              onKeyDown={(e) => {
                const target: Record<string, number> = {
                  ArrowLeft: (i + 1) % 4,
                  ArrowRight: (i + 3) % 4,
                  Home: 0,
                  End: 3,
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
                {data && fmt(data[keys[i]].length)}
              </span>
            </button>
          ))}
        </div>
        <div id="adkarPanel" role="tabpanel" aria-labelledby={tabs[tab].id}>
          <div className="adkar-panel__head">
            <h2 id="heading">{tabs[tab].name}</h2>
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
                    key={tab + '-' + i}
                  >
                    <div className="content">
                      <p className="thkr" id={'thkr-' + i}>
                        {x.content}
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
                        onClick={() => void copy(x.content.trim())}
                        aria-label="نسخ الذكر"
                        title="نسخ"
                      >
                        <i className="fa-regular fa-copy" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => share(x.content.trim())}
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
