import { PageHead } from '@/shared/PageHead'
import { useEffect, useState } from 'react'
import { useInitial, save, read } from '@/shared/storage'
import { variable } from '@/shared/ui'
import { ar, seconds, calculate, order } from './clock'
import { cairo, defaultPlace, restorePrayerPlace, usePrayerTimes } from './usePrayerTimes'
const names = {
  Fajr: 'الفجر',
  Sunrise: 'شروق الشمس',
  Dhuhr: 'الظهر',
  Asr: 'العصر',
  Maghrib: 'المغرب',
  Isha: 'العشاء',
}
const icons = {
  Fajr: 'fa-cloud-moon',
  Sunrise: 'fa-sun',
  Dhuhr: 'fa-sun',
  Asr: 'fa-cloud-sun',
  Maghrib: 'fa-moon',
  Isha: 'fa-star',
}
function format12(time: string) {
  const m = /(\d{1,2}):(\d{2})/.exec(time)
  return m ? (
    <>
      {ar(+m[1] % 12 || 12)}:{ar(+m[2], 2)} <small>{+m[1] >= 12 ? 'م' : 'ص'}</small>
    </>
  ) : (
    time
  )
}
export default function PrayerTimes() {
  const [gov, setGov] = useInitial(defaultPlace, () => restorePrayerPlace(read('prayer-governorate')))
  const [now, setNow] = useInitial<Date | null>(null, () => new Date())
  const [ticked, setTicked] = useState(false)
  useEffect(() => {
    const timer = setInterval(() => {
      setTicked(true)
      setNow(new Date())
    }, 1000)
    return () => clearInterval(timer)
  }, [setNow])
  const { places, result } = usePrayerTimes(gov, now)
  const cities = places.data ?? []
  const city =
    result.data?.city ??
    cities.find((place) => place.id === gov)?.name ??
    (gov === defaultPlace ? 'أسيوط' : 'المدينة المحفوظة')
  const times = result.data?.times,
    timeZone = cairo
  const long = { timeZone, year: 'numeric', month: 'long', day: 'numeric' } as const
  const progress = times && now ? calculate(times, now, timeZone, result.data?.nextFajr) : null,
    next = progress?.next
  const tomorrowFajrIsEstimated =
    progress?.next === 'Fajr' &&
    times &&
    progress.now >= seconds(times.Isha) &&
    result.data?.nextFajrSource === 'method-only'
  return (
    <main id="main">
      <PageHead
        label="مواقيت الصلاة"
        title="مواقيت الصلاة"
        description="اعرف موعد الصلاة القادمة والوقت المتبقي لها حسب المدينة في مصر."
      />
      <section className="section section--tight container PrayerTiming">
        <div className="prayer-hero card" aria-live="off">
          <div>
            <span className="eyebrow">الصلاة القادمة</span>
            <h2 id="nextName">{next ? names[next] : '—'}</h2>
            <p className="prayer-hero__time" id="nextTime">
              {progress ? <>الساعة {format12(progress.nextTime)}</> : '\u00a0'}
            </p>
          </div>
          <div className="prayer-hero__count">
            <p>الوقت المتبقي</p>
            <div className="countdown" id="countdown" role="timer" aria-live="off">
              {progress?.countdown ?? '--:--:--'}
            </div>
            <div
              className="progress"
              role="progressbar"
              aria-label="التقدم نحو الصلاة القادمة"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progress?.pct ?? 0)}
            >
              <div
                className="progress__bar"
                id="nextProgress"
                style={variable('p', (progress?.pct ?? 0).toFixed(1) + '%')}
              ></div>
            </div>
          </div>
        </div>
        <dl className="header_date prayer-dates card">
          <div>
            <dt>التاريخ الهجري</dt>
            <dd className="hijri_date">{now?.toLocaleDateString('ar-SA-u-ca-islamic', long)}</dd>
          </div>
          <div>
            <dt>التاريخ الميلادي</dt>
            <dd className="birth_date">{now?.toLocaleDateString('ar-EG', long)}</dd>
          </div>
          <div>
            <dt>اليوم</dt>
            <dd className="birth_day">{now?.toLocaleDateString('ar-EG', { timeZone, weekday: 'long' })}</dd>
          </div>
          <div>
            <dt>الوقت الآن</dt>
            <dd className="cuurentDate">
              {!ticked
                ? '\u00a0'
                : now?.toLocaleTimeString('ar-EG', {
                    timeZone,
                    hour: 'numeric',
                    minute: 'numeric',
                    second: 'numeric',
                    hour12: true,
                  })}
            </dd>
          </div>
        </dl>
        <div className="timings card">
          <div className="timings__head">
            <div className="location">
              <h2>مواقيت اليوم</h2>
              <div className="cities" id="governate">
                {
                  <>
                    {' '}
                    {city} <i className="fa-solid fa-location-dot" aria-hidden="true" />
                  </>
                }
              </div>
            </div>
            <div className="field">
              <label className="label" htmlFor="select_governorate">
                اختر المدينة
              </label>
              <select
                id="select_governorate"
                className="select select_governorate"
                value={gov}
                onChange={(e) => {
                  setGov(e.target.value)
                  save('prayer-governorate', e.target.value)
                }}
              >
                <optgroup className="options" id="options" label="مدن مصر">
                  {!cities.some((place) => place.id === gov) && <option value={gov}>{city}</option>}
                  {cities.map((c) => (
                    <option key={c.id} value={c.id} data-gov={c.name}>
                      {c.name}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>
          </div>
          {places.isError && (
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={() => void places.refetch()}
            >
              إعادة تحميل قائمة المدن
            </button>
          )}
          {result.data?.source && result.data.source !== 'certified' && (
            <p>المواقيت محسوبة بالطريقة المصرية. راجع جدول هيئة المساحة الرسمي للمطابقة.</p>
          )}
          {result.data?.source === 'certified' && tomorrowFajrIsEstimated && (
            <p>موعد فجر الغد محسوب بالطريقة المصرية.</p>
          )}
          <div className="prayer-grid" id="prayerGrid" aria-live="polite" hidden={result.isError}>
            {result.isPending ? (
              <>
                {' '}
                <span className="skeleton prayer-skeleton"></span>
                <span className="skeleton prayer-skeleton"></span>
                <span className="skeleton prayer-skeleton"></span>
                <span className="skeleton prayer-skeleton"></span>
                <span className="skeleton prayer-skeleton"></span>
                <span className="skeleton prayer-skeleton"></span>
              </>
            ) : (
              times &&
              order.map((p) => (
                <div
                  key={p}
                  className={
                    'prayer-box' +
                    (p === next ? ' is-next' : seconds(times[p]) <= (progress?.now ?? -1) ? ' is-past' : '')
                  }
                  data-prayer={p}
                >
                  <i className={'fa-solid ' + icons[p]} aria-hidden="true" />
                  <h3 className="athan">{names[p]}</h3>
                  <p className="time">{format12(times[p])}</p>
                </div>
              ))
            )}
          </div>
          <div className="empty empty--error" id="prayerError" hidden={!result.isError}>
            <i className="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>
            <h3>تعذّر تحميل المواقيت</h3>
            <p>تحقق من اتصالك بالإنترنت ثم حاول مرة أخرى.</p>
            <button
              type="button"
              className="btn btn--secondary"
              id="prayerRetry"
              onClick={() => {
                void result.refetch()
              }}
            >
              <i className="fa-solid fa-rotate-right" aria-hidden="true"></i> إعادة المحاولة
            </button>
          </div>
        </div>
      </section>
    </main>
  )
}
