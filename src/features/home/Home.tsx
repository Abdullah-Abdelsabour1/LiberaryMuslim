import { Link } from 'react-router'
import { useState, useRef } from 'react'
import { fmt, toast, share, copy, variable } from '@/shared/ui'
import { bank } from './data'
import { greeting, reminders } from './calendar'
import { useDaily, units, type Daily } from './daily'
import { useLive, useSection, useVerse } from './services'
function Verse({ number, day, commit, ready }: Pick<Daily, 'number' | 'day' | 'commit' | 'ready'>) {
  const result = useVerse(bank.verses[(number + day.vo) % bank.verses.length], ready),
    v = result.data
  const quote = v ? '﴿' + v.text + '﴾ — ' + v.sn + ': ' + v.n : ''
  return (
    <section className="dv" id="verse" aria-labelledby="dvTitle">
      <div className="container container--narrow">
        <span className="eyebrow">آية اليوم</span>
        <h2 id="dvTitle" className="sr-only">
          آية اليوم
        </h2>
        <div id="dvBody" className={result.isPending ? 'dv__body is-loading' : 'dv__body'}>
          <p className="dv__ayah" id="dvText" lang="ar">
            {v?.text}
          </p>
          <p className="dv__ref" id="dvRef">
            {v && v.sn + ' · الآية ' + fmt(v.n)}
          </p>
          <div className="dv__skeleton" aria-hidden="true">
            <span className="skeleton"></span>
            <span className="skeleton"></span>
            <span className="skeleton"></span>
          </div>
          <div className="dv__tafsir">
            <h3>المعنى (التفسير الميسّر)</h3>
            <p id="dvTafsir">{v?.tafsir}</p>
          </div>
        </div>
        <div className="alert alert--error" id="dvError" role="alert" hidden={!result.isError}>
          <span>تعذّر تحميل الآية الآن. تحقق من الاتصال ثم أعد المحاولة.</span>
          <button
            type="button"
            className="btn btn--secondary"
            id="dvRetry"
            onClick={() => {
              void result.refetch()
            }}
          >
            إعادة المحاولة
          </button>
        </div>
        <div className="dv__actions">
          <button
            type="button"
            id="dvDone"
            className={'dv__done' + (day.v ? ' is-on' : '')}
            aria-pressed={!!day.v}
            onClick={() => {
              commit({ v: day.v ? 0 : 1 })
              if (!day.v) toast('بارك الله فيك')
            }}
          >
            <i className="fa-solid fa-check" aria-hidden="true"></i>
            <span>{day.v ? 'قرأتها وتدبّرتها' : 'قرأتها وتدبّرتها؟'}</span>
          </button>
          <div className="dv__tools">
            <button
              type="button"
              className="icon-btn"
              id="dvCopy"
              aria-label="نسخ الآية"
              title="نسخ"
              onClick={() => {
                if (v) void copy(quote)
              }}
            >
              <i className="fa-regular fa-copy" aria-hidden="true"></i>
            </button>
            <button
              type="button"
              className="icon-btn"
              id="dvShare"
              aria-label="مشاركة الآية"
              title="مشاركة"
              onClick={() => {
                if (v) share(quote + '\n' + v.tafsir)
              }}
            >
              <i className="fa-solid fa-share-nodes" aria-hidden="true"></i>
            </button>
            <button
              type="button"
              className="icon-btn"
              id="dvNext"
              aria-label="آية أخرى"
              title="آية أخرى"
              onClick={() => {
                commit({ vo: day.vo + 1, v: 0 })
              }}
            >
              <i className="fa-solid fa-shuffle" aria-hidden="true"></i>
            </button>
            <Link
              className="icon-btn"
              id="dvRead"
              aria-label="اقرأ السورة كاملة مع التفسير"
              title="اقرأ السورة"
              to={v ? '/quran/read?id=' + v.sid : '/quran/surahs'}
            >
              <i className="fa-solid fa-book-open" aria-hidden="true"></i>
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}
function Quiz({ number, day, commit, score }: Pick<Daily, 'number' | 'day' | 'commit' | 'score'>) {
  const [extra, setExtra] = useState(0),
    [picked, setPicked] = useState<number | null>(null)
  const feedback = useRef<HTMLDivElement>(null),
    first = useRef<HTMLButtonElement>(null)
  const quiz = bank.quiz[(number + day.mo + extra) % bank.quiz.length],
    answered = extra ? picked : day.q,
    correct = answered === quiz.a
  function answer(i: number) {
    if (answered !== null) return
    if (extra) setPicked(i)
    commit(extra ? {} : { q: i }, { t: score.t + 1, c: score.c + Number(i === quiz.a) })
    requestAnimationFrame(() =>
      feedback.current?.scrollIntoView({
        block: 'nearest',
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      }),
    )
  }
  return (
    <article className="dq" id="quiz" aria-labelledby="dqQ">
      <div className="dq__head">
        <span className="eyebrow" id="dqKind">
          {extra ? 'سؤال إضافي' : 'سؤال اليوم'}
        </span>
      </div>
      <h2 id="dqQ">{quiz.q}</h2>
      <ul className="list-reset dq__opts" id="dqOpts">
        {quiz.o.map((txt, i) => {
          const right = answered !== null && i === quiz.a,
            wrong = !right && i === answered
          return (
            <li key={txt}>
              <button
                type="button"
                ref={i === 0 ? first : null}
                className={'dq-opt' + (right ? ' is-right' : wrong ? ' is-wrong' : '')}
                disabled={answered !== null}
                onClick={() => answer(i)}
              >
                <span className="dq-opt__k">{'أبجد'[i]}</span>
                <span className="dq-opt__t">{txt}</span>
                <i
                  className={'fa-solid dq-opt__m' + (right ? ' fa-check' : wrong ? ' fa-xmark' : '')}
                  aria-hidden="true"
                />
              </button>
            </li>
          )
        })}
      </ul>
      <div
        id="dqFeedback"
        role="status"
        aria-live="polite"
        ref={feedback}
        hidden={answered === null}
        className={'dq-feedback ' + (correct ? 'is-right' : 'is-wrong')}
      >
        <strong id="dqVerdict">
          {correct ? 'إجابة صحيحة، أحسنت!' : 'الإجابة الصحيحة: ' + quiz.o[quiz.a]}
        </strong>
        <p id="dqExplain">{quiz.x}</p>
      </div>
      <button
        type="button"
        className="btn btn--secondary"
        id="dqMore"
        hidden={answered === null}
        onClick={() => {
          setExtra(extra + 1)
          setPicked(null)
          requestAnimationFrame(() => first.current?.focus())
        }}
      >
        <i className="fa-solid fa-forward" aria-hidden="true"></i> سؤال إضافي
      </button>
    </article>
  )
}
function Habits({ day, commit, pr }: Pick<Daily, 'day' | 'commit' | 'pr'>) {
  return (
    <article className="dhb" id="habits" aria-labelledby="dhbTitle">
      <span className="eyebrow">عادات اليوم</span>
      <h2 id="dhbTitle">التزاماتك اليومية</h2>
      <div className="dhb__prayers">
        <p id="dhPrayerNote" className="dhb__note">
          {pr === 5 ? 'أتممت صلواتك الخمس اليوم، ثبّتك الله' : fmt(pr) + ' من ٥ صلوات'}
        </p>
        <ol className="list-reset dhb__line" id="dhPrayers" aria-label="الصلوات الخمس">
          {bank.prayers.map((name, i) => (
            <li key={name}>
              <button
                type="button"
                className={'dhb-prayer' + (day.p[i] ? ' is-on' : '')}
                aria-pressed={!!day.p[i]}
                onClick={() => commit({ p: day.p.map((x, j) => (i === j ? Number(!x) : x)) })}
              >
                <span className="dhb-prayer__dot">
                  <i className="fa-solid fa-check" aria-hidden="true" />
                </span>
                <span className="dhb-prayer__n">{name}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>
      <ul className="list-reset dhb__list" id="dhHabits" aria-label="عادات أخرى">
        {bank.habits.map((h) => (
          <li key={h.id} className="dhb-row">
            <button
              type="button"
              className={'dhb-check' + (day.h[h.id] ? ' is-on' : '')}
              aria-pressed={!!day.h[h.id]}
              onClick={() => commit({ h: { ...day.h, [h.id]: Number(!day.h[h.id]) } })}
            >
              <span className="dhb-check__box">
                <i className="fa-solid fa-check" aria-hidden="true" />
              </span>
              <i className={'fa-solid ' + h.i + ' dhb-check__ic'} aria-hidden="true" />
              <span className="dhb-check__t">{h.t}</span>
            </button>
            {h.href && (
              <Link className="dhb-row__go" to={h.href} aria-label={'افتح ' + h.t}>
                <i className="fa-solid fa-arrow-up-left" aria-hidden="true" />
              </Link>
            )}
          </li>
        ))}
      </ul>
    </article>
  )
}
function Progress({
  day,
  pr,
  hb,
  score,
  week,
  pct,
  streak,
}: Pick<Daily, 'day' | 'pr' | 'hb' | 'score' | 'week' | 'pct' | 'streak'>) {
  return (
    <article className="dp" id="progress" aria-labelledby="dpTitle">
      <span className="eyebrow">إنجازي اليوم</span>
      <h2 id="dpTitle">ملخص التقدّم</h2>
      <div className="dp__top">
        <div className="dp__ring">
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <circle className="ring__track" cx="60" cy="60" r="52"></circle>
            <circle
              className="ring__bar"
              id="dpRing"
              cx="60"
              cy="60"
              r="52"
              style={{ strokeDashoffset: String(2 * Math.PI * 52 * (1 - pct / 100)) }}
            ></circle>
          </svg>
          <b id="dpPct">{fmt(pct)}٪</b>
        </div>
        <div className="dp__stats">
          <div>
            <dl style={{ margin: 0 }}>
              <dt>أيام متتالية</dt>
              <dd id="dpStreak">{fmt(streak)}</dd>
            </dl>
            <small>بإنجاز ٥٠٪ فأكثر</small>
          </div>
          <div>
            <dl style={{ margin: 0 }}>
              <dt>إجاباتك الصحيحة</dt>
              <dd id="dpQuiz">{score.t ? fmt(score.c) + ' / ' + fmt(score.t) : '—'}</dd>
            </dl>
            <small>في الأسئلة اليومية</small>
          </div>
        </div>
      </div>
      <ul className="list-reset dp__rows">
        <li>
          <span>الصلوات</span>
          <span className="dp__bar">
            <i id="dpPr" style={variable('w', (pr / 5) * 100 + '%')}></i>
          </span>
          <output>{fmt(pr) + ' / ' + fmt(5)}</output>
        </li>
        <li>
          <span>العادات</span>
          <span className="dp__bar">
            <i id="dpHb" style={variable('w', (hb / bank.habits.length) * 100 + '%')}></i>
          </span>
          <output>{fmt(hb) + ' / ' + fmt(bank.habits.length)}</output>
        </li>
        <li>
          <span>التحدي</span>
          <span className="dp__bar">
            <i id="dpCh" style={variable('w', (day.ch / 1) * 100 + '%')}></i>
          </span>
          <output>{day.ch ? 'تم' : 'لم يتم'}</output>
        </li>
        <li>
          <span>آية اليوم</span>
          <span className="dp__bar">
            <i id="dpVs" style={variable('w', (day.v / 1) * 100 + '%')}></i>
          </span>
          <output>{day.v ? 'تمت' : 'لم تتم'}</output>
        </li>
        <li>
          <span>السؤال</span>
          <span className="dp__bar">
            <i id="dpQz" style={variable('w', (Number(day.q !== null) / 1) * 100 + '%')}></i>
          </span>
          <output>{day.q !== null ? 'تمت' : 'لم تتم'}</output>
        </li>
      </ul>
      <ul className="list-reset dp-week" id="dpWeek" aria-label="إنجاز آخر سبعة أيام">
        {week.map((w) => (
          <li key={w.key} className={'dp-week__col' + (w.today ? ' is-today' : '')}>
            <span
              className="dp-week__bar"
              style={variable('h', Math.max(w.pct, 4) + '%')}
              role="img"
              aria-label={w.long + ': ' + fmt(w.pct) + ' بالمئة'}
            />
            <span className="dp-week__lbl">{w.short}</span>
          </li>
        ))}
      </ul>
    </article>
  )
}
function Challenge({ number, day, commit, week }: Pick<Daily, 'number' | 'day' | 'commit' | 'week'>) {
  const challenge = bank.challenges[(number + day.co) % bank.challenges.length]
  return (
    <article className="dc" id="challenge" aria-labelledby="dcTitle">
      <div id="dcCard" className={'dc__card' + (day.ch ? ' is-done' : '')}>
        <span className="eyebrow">تحدي اليوم</span>
        <span className="dc__tag" id="dcTag">
          {challenge.tag}
        </span>
        <h2 id="dcTitle">{challenge.t}</h2>
        <p id="dcDesc">{challenge.d}</p>
        <Link className="dc__link" id="dcLink" to={challenge.href ?? '#'} hidden={!challenge.href}>
          <span>{challenge.a}</span> <i className="fa-solid fa-arrow-up-left" aria-hidden="true"></i>
        </Link>
        <div className="dc__foot">
          <button
            type="button"
            id="dcDone"
            className={'dc__done' + (day.ch ? ' is-on' : '')}
            aria-pressed={!!day.ch}
            onClick={() => {
              commit({ ch: day.ch ? 0 : 1 })
              if (!day.ch) toast('أحسنت! تم تسجيل إنجاز تحدي اليوم')
            }}
          >
            {/* The source changes the first span, keeping the second label fixed. */}
            <span className="dc__tick">{day.ch ? 'أنجزته، تقبّل الله' : 'سجّل إنجازي'}</span>
            <span>سجّل إنجازي</span>
          </button>
          <button
            type="button"
            className="btn btn--ghost"
            id="dcSwap"
            onClick={() => {
              commit({ co: day.co + 1, ch: 0 })
            }}
          >
            <i className="fa-solid fa-rotate" aria-hidden="true"></i> تحدٍّ آخر
          </button>
        </div>
        <div className="dc__week">
          <span>آخر ٧ أيام</span>
          <ul className="list-reset" id="dcWeek">
            {week.map((w) => {
              const label = w.long + (w.on ? ': أُنجز' : ': لم يُنجز')
              return (
                <li
                  key={w.key}
                  className={'dc-dot' + (w.on ? ' is-on' : '') + (w.today ? ' is-today' : '')}
                  title={label}
                  aria-label={label}
                />
              )
            })}
          </ul>
        </div>
      </div>
    </article>
  )
}
function Reminder({ number }: Pick<Daily, 'number'>) {
  const [offset, setOffset] = useState(0)
  const length = bank.quotes.length,
    index = (((number + offset) % length) + length) % length,
    quote = bank.quotes[index]
  return (
    <section className="dm on-dark" aria-labelledby="dmTitle">
      <div className="container container--narrow">
        <span className="eyebrow">من هدي النبي ﷺ</span>
        <h2 id="dmTitle" className="sr-only">
          حديث وتذكير
        </h2>
        <blockquote className="dm__q">
          <p id="dmText">{quote.t}</p>
          <footer id="dmSrc">{'قال رسول الله ﷺ — ' + quote.s}</footer>
        </blockquote>
        <div className="dm__ctl">
          <button
            type="button"
            className="icon-btn icon-btn--on-dark"
            id="dmPrev"
            aria-label="الحديث السابق"
            onClick={() => {
              setOffset(offset - 1)
            }}
          >
            <i className="fa-solid fa-chevron-right" aria-hidden="true"></i>
          </button>
          <span id="dmCount" aria-live="polite">
            {fmt(index + 1) + ' / ' + fmt(bank.quotes.length)}
          </span>
          <button
            type="button"
            className="icon-btn icon-btn--on-dark"
            id="dmNext"
            aria-label="الحديث التالي"
            onClick={() => {
              setOffset(offset + 1)
            }}
          >
            <i className="fa-solid fa-chevron-left" aria-hidden="true"></i>
          </button>
          <span className="dm__sp"></span>
          <button
            type="button"
            className="icon-btn icon-btn--on-dark"
            id="dmCopy"
            aria-label="نسخ الحديث"
            title="نسخ"
            onClick={() => {
              void copy('«' + quote.t + '» — ' + quote.s)
            }}
          >
            <i className="fa-regular fa-copy" aria-hidden="true"></i>
          </button>
          <button
            type="button"
            className="icon-btn icon-btn--on-dark"
            id="dmShare"
            aria-label="مشاركة الحديث"
            title="مشاركة"
            onClick={() => {
              share('قال رسول الله ﷺ: «' + quote.t + '» (' + quote.s + ')')
            }}
          >
            <i className="fa-solid fa-share-nodes" aria-hidden="true"></i>
          </button>
        </div>
      </div>
    </section>
  )
}
function Live() {
  const { video, channel, play } = useLive()
  return (
    <section className="live dlive" id="live" aria-labelledby="live-title">
      <div className="container">
        <div className="live__head">
          <div>
            <span className="eyebrow">مباشر</span>
            <h2 id="live-title">البث المباشر</h2>
          </div>
          <div className="tabs" role="group" aria-label="قنوات البث المباشر">
            <button
              type="button"
              className="tab"
              data-live-btn=""
              onClick={() => play('https://win.holol.com/live/quran/playlist.m3u8')}
              aria-pressed={channel === 'https://win.holol.com/live/quran/playlist.m3u8'}
            >
              <i className="fa-solid fa-book-quran" aria-hidden="true"></i> القرآن الكريم
            </button>
            <button
              type="button"
              className="tab"
              data-live-btn=""
              onClick={() => play('https://win.holol.com/live/sunnah/playlist.m3u8')}
              aria-pressed={channel === 'https://win.holol.com/live/sunnah/playlist.m3u8'}
            >
              <i className="fa-solid fa-mosque" aria-hidden="true"></i> السنة النبوية
            </button>
          </div>
        </div>
        <div className={'live__screen' + (channel ? ' is-playing' : '')}>
          <video
            className="video"
            id="video"
            controls
            playsInline
            preload="none"
            aria-label="البث المباشر"
            ref={video}
          >
            المتصفح الحالي لا يدعم تشغيل الفيديو.
          </video>
          <div className="live__placeholder" aria-hidden="true">
            <i className="fa-solid fa-tower-broadcast"></i>
            <p>اختر إحدى القنوات لبدء البث</p>
          </div>
        </div>
      </div>
    </section>
  )
}
export default function Home() {
  const { ready, number, day, score, commit, pr, hb, week, pct, streak, done, now } = useDaily()
  const active = useSection()
  const hero = greeting(now)
  const messages = reminders(now)
  return (
    <main id="main">
      <div id="daily" className={ready ? 'is-ready' : undefined}>
        <section className="dh on-dark" aria-labelledby="dhGreet">
          <div className="container dh__in">
            <div className="dh__text">
              <p className="dh__date">
                <i id="dhIcon" aria-hidden="true" className={'fa-solid ' + hero.ic}></i>{' '}
                <span id="dhHijri">{hero.hij || hero.greg}</span>{' '}
                <small id="dhGreg">{hero.hij ? hero.greg : ''}</small>
              </p>
              <h1 id="dhGreet">{hero.g}</h1>
              <p className="dh__sub" id="dhSub">
                {hero.sub}
              </p>
              <div className="cluster">
                <Link className="btn btn--gold btn--lg" to="#verse">
                  <i className="fa-solid fa-book-open-reader" aria-hidden="true"></i> آية اليوم
                </Link>
                <Link className="btn btn--on-dark btn--lg" to="#challenge">
                  <i className="fa-solid fa-bullseye" aria-hidden="true"></i> تحدي اليوم
                </Link>
              </div>
            </div>
            <Link
              className="dh__ring"
              id="dhRingWrap"
              to="#progress"
              role="img"
              aria-label={'إنجاز اليوم ' + fmt(pct) + ' بالمئة'}
            >
              <svg viewBox="0 0 120 120" aria-hidden="true">
                <circle className="ring__track" cx="60" cy="60" r="52"></circle>
                <circle
                  className="ring__bar"
                  id="dhRing"
                  cx="60"
                  cy="60"
                  r="52"
                  style={{ strokeDashoffset: String(2 * Math.PI * 52 * (1 - pct / 100)) }}
                ></circle>
              </svg>
              <span className="dh__pct">
                <b id="dhPct">{fmt(pct)}٪</b>
                <small id="dhDone">{fmt(done) + ' من ' + fmt(units) + ' مهمة اليوم'}</small>
              </span>
            </Link>
          </div>
        </section>
        <div className="container">
          <ul className="dh-remind" id="dhRemind" aria-label="تذكيرات اليوم" hidden={!messages.length}>
            {messages.map((r) => (
              <li key={r.t} className="dh-remind__item">
                <i className={'fa-solid ' + r.i} aria-hidden="true" />
                <div>
                  <strong>{r.t}</strong>
                  <span>{r.d}</span>
                </div>
              </li>
            ))}
          </ul>
          <nav className="dnav" aria-label="أقسام اليوم">
            <Link to="#verse" aria-current={active === 'verse' ? true : undefined}>
              آية اليوم
            </Link>
            <Link to="#challenge" aria-current={active === 'challenge' ? true : undefined}>
              التحدي
            </Link>
            <Link to="#quiz" aria-current={active === 'quiz' ? true : undefined}>
              السؤال
            </Link>
            <Link to="#habits" aria-current={active === 'habits' ? true : undefined}>
              العادات
            </Link>
            <Link to="#progress" aria-current={active === 'progress' ? true : undefined}>
              إنجازي
            </Link>
            <Link to="#shortcuts" aria-current={active === 'shortcuts' ? true : undefined}>
              اختصارات
            </Link>
          </nav>
        </div>
        <Verse number={number} day={day} commit={commit} ready={ready} />
        <section className="dsplit container">
          <Challenge number={number} day={day} commit={commit} week={week} />
          <Quiz number={number} day={day} commit={commit} score={score} />
        </section>
        <section className="dsplit container dsplit--rev">
          <Habits day={day} commit={commit} pr={pr} />
          <Progress day={day} pr={pr} hb={hb} score={score} week={week} pct={pct} streak={streak} />
        </section>
        <Reminder number={number} />
      </div>
      <section className="dsc container" id="shortcuts" aria-labelledby="dscTitle">
        <h2 id="dscTitle" className="dsc__title">
          اختصارات سريعة
        </h2>
        <ul className="list-reset">
          <li>
            <Link to="/quran">
              <i className="fa-solid fa-book-quran" aria-hidden="true"></i>
              <span>القرآن الكريم</span>
              <i className="fa-solid fa-arrow-up-left dsc__go" aria-hidden="true"></i>
            </Link>
          </li>
          <li>
            <Link to="/quran/listen">
              <i className="fa-solid fa-headphones" aria-hidden="true"></i>
              <span>استماع للقرآن</span>
              <i className="fa-solid fa-arrow-up-left dsc__go" aria-hidden="true"></i>
            </Link>
          </li>
          <li>
            <Link to="/quran/surahs">
              <i className="fa-solid fa-book-open" aria-hidden="true"></i>
              <span>المصحف والتفسير</span>
              <i className="fa-solid fa-arrow-up-left dsc__go" aria-hidden="true"></i>
            </Link>
          </li>
          <li>
            <Link to="/adhkar">
              <i className="fa-solid fa-hands-praying" aria-hidden="true"></i>
              <span>الأذكار</span>
              <i className="fa-solid fa-arrow-up-left dsc__go" aria-hidden="true"></i>
            </Link>
          </li>
          <li>
            <Link to="/prayer-times">
              <i className="fa-solid fa-clock" aria-hidden="true"></i>
              <span>مواقيت الصلاة</span>
              <i className="fa-solid fa-arrow-up-left dsc__go" aria-hidden="true"></i>
            </Link>
          </li>
          <li>
            <Link to="/qibla">
              <i className="fa-regular fa-compass" aria-hidden="true"></i>
              <span>اتجاه القبلة</span>
              <i className="fa-solid fa-arrow-up-left dsc__go" aria-hidden="true"></i>
            </Link>
          </li>
          <li>
            <Link to="/tasbih">
              <i className="fa-solid fa-circle-dot" aria-hidden="true"></i>
              <span>السبحة الإلكترونية</span>
              <i className="fa-solid fa-arrow-up-left dsc__go" aria-hidden="true"></i>
            </Link>
          </li>
          <li>
            <Link to="/lectures">
              <i className="fa-solid fa-video" aria-hidden="true"></i>
              <span>المحاضرات</span>
              <i className="fa-solid fa-arrow-up-left dsc__go" aria-hidden="true"></i>
            </Link>
          </li>
          <li>
            <Link to="/books">
              <i className="fa-solid fa-book" aria-hidden="true"></i>
              <span>الكتب</span>
              <i className="fa-solid fa-arrow-up-left dsc__go" aria-hidden="true"></i>
            </Link>
          </li>
          <li>
            <Link to="/names-of-allah">
              <i className="fa-solid fa-star-and-crescent" aria-hidden="true"></i>
              <span>أسماء الله الحسنى</span>
              <i className="fa-solid fa-arrow-up-left dsc__go" aria-hidden="true"></i>
            </Link>
          </li>
          <li>
            <Link to="/quran/plan">
              <i className="fa-solid fa-calendar-check" aria-hidden="true"></i>
              <span>خطة ختم القرآن</span>
              <i className="fa-solid fa-arrow-up-left dsc__go" aria-hidden="true"></i>
            </Link>
          </li>
          <li>
            <Link to="/questions">
              <i className="fa-solid fa-circle-question" aria-hidden="true"></i>
              <span>سؤال وجواب</span>
              <i className="fa-solid fa-arrow-up-left dsc__go" aria-hidden="true"></i>
            </Link>
          </li>
          <li>
            <Link to="/hadith">
              <i className="fa-solid fa-scroll" aria-hidden="true"></i>
              <span>الأحاديث</span>
            </Link>
          </li>
        </ul>
      </section>
      <Live />
    </main>
  )
}
