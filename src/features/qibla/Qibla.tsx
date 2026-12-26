import { useState, type FormEvent } from 'react'
import { PageHead } from '@/shared/PageHead'
import {
  alignmentTolerance,
  angularDifference,
  calculateQibla,
  cardinalDirection,
  normalizeAngle,
  parseDecimal,
} from './calculation'
import { useDeviceHeading } from './useDeviceHeading'
import { useQiblaLocation } from './useQiblaLocation'
import './qibla.css'

const numbers = new Intl.NumberFormat('ar-EG', { maximumFractionDigits: 1 })
const coordinates = new Intl.NumberFormat('ar-EG', { maximumFractionDigits: 5, useGrouping: false })
const date = new Intl.DateTimeFormat('ar-EG', { dateStyle: 'medium', timeStyle: 'short' })
const degrees = (angle: number) => numbers.format(normalizeAngle(Math.round(angle * 10) / 10)) + '°'
const headings = [
  { x: 160, y: 56, label: 'شمال' },
  { x: 263, y: 160, label: 'شرق' },
  { x: 160, y: 265, label: 'جنوب' },
  { x: 57, y: 160, label: 'غرب' },
]
const ticks = Array.from({ length: 72 }, (_, i) => ({ angle: i * 5, major: i % 6 === 0 }))

function Compass({ bearing, heading }: { bearing: number | null; heading: number | null }) {
  return (
    <svg className="qibla-dial" viewBox="0 0 320 320" aria-hidden="true" direction="ltr">
      <circle cx="160" cy="160" r="151" className="qibla-dial__rim" />
      <circle cx="160" cy="160" r="88" className="qibla-dial__inner" />
      <path d="M160 82v156M82 160h156" className="qibla-dial__inner" />
      <g className="qibla-dial__plane" style={{ transform: `rotate(${-(heading ?? 0)}deg)` }}>
        {ticks.map(({ angle, major }) => (
          <line
            key={angle}
            x1="160"
            x2="160"
            y1="20"
            y2={major ? 35 : 27}
            transform={`rotate(${angle} 160 160)`}
            className={major ? 'qibla-dial__major' : 'qibla-dial__minor'}
          />
        ))}
        {headings.map(({ x, y, label }) => (
          <text
            key={label}
            x={x}
            y={y}
            textAnchor="middle"
            dominantBaseline="central"
            className="qibla-dial__cardinal"
            style={{ transform: `rotate(${heading ?? 0}deg)`, transformOrigin: `${x}px ${y}px` }}
          >
            {label}
          </text>
        ))}
        {bearing !== null && (
          <g transform={`rotate(${bearing} 160 160)`}>
            <path className="qibla-dial__needle" d="M160 79l13 84-13-9-13 9z" />
            <path className="qibla-dial__tail" d="M160 217l-13-54 13-9 13 9z" />
            <circle cx="160" cy="160" r="7" className="qibla-dial__hub" />
          </g>
        )}
      </g>
      {bearing === null && <circle cx="160" cy="160" r="6" className="qibla-dial__hub" />}
      {heading !== null && <path className="qibla-dial__needle" d="M153 2h14l-7 12z" />}
    </svg>
  )
}

const compassMessages = {
  off: '',
  permission: 'بانتظار إذن تشغيل البوصلة…',
  waiting: 'بانتظار قراءة مستشعر الاتجاه…',
  unsupported: 'هذا المتصفح لا يدعم مستشعر الاتجاه.',
  denied: 'لم يُسمح بالوصول إلى مستشعر الاتجاه.',
  insecure: 'يتطلب تشغيل البوصلة اتصالًا آمنًا (HTTPS).',
  unavailable: 'لا تتوفر قراءة مطلقة من مستشعر الاتجاه.',
  tilted: 'ضع الهاتف بشكل مستوٍ، ووجّه الشاشة إلى الأعلى.',
  lowAccuracy: 'قراءة البوصلة ضعيفة. ابتعد عن المعادن وعاير الهاتف حسب إرشادات جهازك.',
  reading: '',
}
const bearingMessages = {
  near: 'موقعك قريب جدًا من الكعبة، لذلك قد يغيّر فرق بسيط في الموقع اتجاهها بدرجة كبيرة.',
  antipode: 'موقعك قريب من النقطة المقابلة للكعبة على الأرض، حيث لا تستقر زاوية واحدة للقبلة.',
  pole: 'لا يمكن قياس زاوية من الشمال الحقيقي عند القطب.',
}

export default function Qibla() {
  const { location, pending, error, locate, choose, saved, saveLocation, forgetLocation, storageError } =
    useQiblaLocation()
  const compass = useDeviceHeading()
  const [manual, setManual] = useState(false)
  const [latitude, setLatitude] = useState('')
  const [longitude, setLongitude] = useState('')
  const [checked, setChecked] = useState(false)
  const [reference, setReference] = useState('')
  const [calibration, setCalibration] = useState({ locationKey: '', input: '' })

  const lat = parseDecimal(latitude, 90)
  const lon = parseDecimal(longitude, 180)
  const locationKey = location ? `${location.latitude},${location.longitude}` : ''
  const correction = calibration.locationKey === locationKey ? calibration.input : ''
  const declination = parseDecimal(correction, 180)
  const result = location ? calculateQibla(location) : null
  const bearing = result?.bearing ?? null
  const reading = compass.reading
  const sensorReference = compass.detectedReference === 'magnetic' ? 'magnetic' : reference
  const northOffset = sensorReference === 'true' ? 0 : sensorReference === 'magnetic' ? declination : null
  const heading = reading && bearing !== null && northOffset !== null ? reading.angle + northOffset : null
  const relative = bearing !== null && heading !== null ? angularDifference(bearing, heading) : null
  const close = relative !== null && Math.abs(relative) <= alignmentTolerance
  const alignment = close && (reading?.accuracy === undefined || reading.accuracy <= alignmentTolerance)
  const instruction = alignment
    ? 'أنت باتجاه القبلة تقريبًا'
    : close
      ? 'المؤشر قريب من القبلة، ودقة القراءة محدودة.'
      : relative !== null
        ? relative < 0
          ? 'حرّك هاتفك يسارًا'
          : 'حرّك هاتفك يمينًا'
        : ''
  const status =
    compassMessages[compass.status] ||
    (reading && heading === null && bearing !== null
      ? sensorReference === 'magnetic'
        ? 'أدخل الانحراف المغناطيسي المحلي لتشغيل المؤشر الحي.'
        : 'حدّد مرجع الشمال للمستشعر إذا كنت تعرفه.'
      : '')

  function applyLocation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setChecked(true)
    if (lat === null || lon === null) {
      event.currentTarget.querySelector<HTMLInputElement>(lat === null ? '#qibla-lat' : '#qibla-lon')?.focus()
      return
    }
    choose({ latitude: lat, longitude: lon })
  }

  return (
    <main id="main" className="qibla">
      <PageHead
        label="اتجاه القبلة"
        title="اتجاه القبلة"
        description="تعرّف على اتجاه الكعبة المشرفة من موقعك أينما كنت"
      />
      <div className="container section qibla-body">
        <div className="qibla-grid">
          <section className="qibla-instrument" aria-labelledby="qibla-compass-title">
            <div className="qibla-instrument__head">
              <h2 id="qibla-compass-title">
                <i className="fa-regular fa-compass" aria-hidden="true" /> بوصلة القبلة
              </h2>
              <span className="qibla-mode" role="status">
                {heading === null ? 'قراءة ثابتة' : 'بوصلة نشطة'}
              </span>
            </div>
            <Compass bearing={bearing} heading={heading} />
            <p className="qibla-instrument__result" role="status">
              {bearing === null ? (
                result ? (
                  'الزاوية غير محددة لهذا الموقع'
                ) : (
                  'حدّد موقعك لعرض زاوية القبلة'
                )
              ) : (
                <>
                  <bdi>{degrees(bearing)}</bdi> <span>{cardinalDirection(bearing)}</span>
                </>
              )}
            </p>
            <p className="qibla-instrument__caption">
              {relative === null ? (
                'الشمال الحقيقي أعلى الرسم. استخدم مرجعًا مستقلًا للشمال الحقيقي عند تطبيق الزاوية.'
              ) : (
                <>
                  <i
                    className={alignment ? 'fa-solid fa-circle-check' : 'fa-solid fa-location-arrow'}
                    aria-hidden="true"
                  />{' '}
                  {instruction}
                </>
              )}
            </p>
          </section>

          <div className="qibla-side">
            <section className="card qibla-panel" aria-labelledby="qibla-location-title">
              <h2 id="qibla-location-title">موقعك</h2>
              <div className="cluster qibla-actions">
                <button className="btn" onClick={locate} disabled={pending}>
                  <i className="fa-solid fa-location-crosshairs" aria-hidden="true" />{' '}
                  {pending ? 'جارٍ تحديد الموقع…' : location ? 'تحديث الموقع' : 'تحديد موقعي'}
                </button>
                <button
                  className="btn btn--secondary"
                  aria-expanded={manual}
                  aria-controls="qibla-manual"
                  onClick={() => setManual(!manual)}
                >
                  اختيار الموقع يدويًا
                </button>
              </div>
              {pending && (
                <p role="status" className="qibla-muted">
                  جارٍ انتظار قراءة موقعك.
                </p>
              )}
              {error && (
                <p role="alert" className="qibla-error">
                  {error}
                </p>
              )}
              <form id="qibla-manual" hidden={!manual} onSubmit={applyLocation}>
                <div className="qibla-fields">
                  <label>
                    خط العرض
                    <input
                      id="qibla-lat"
                      className="input"
                      inputMode="decimal"
                      dir="ltr"
                      value={latitude}
                      aria-invalid={checked && lat === null}
                      aria-describedby="qibla-lat-hint"
                      onChange={(event) => setLatitude(event.target.value)}
                    />
                    <span
                      id="qibla-lat-hint"
                      className={checked && lat === null ? 'qibla-error' : 'qibla-muted'}
                    >
                      {checked && lat === null ? 'أدخل رقمًا من −٩٠ إلى ٩٠.' : 'من −٩٠ إلى ٩٠'}
                    </span>
                  </label>
                  <label>
                    خط الطول
                    <input
                      id="qibla-lon"
                      className="input"
                      inputMode="decimal"
                      dir="ltr"
                      value={longitude}
                      aria-invalid={checked && lon === null}
                      aria-describedby="qibla-lon-hint"
                      onChange={(event) => setLongitude(event.target.value)}
                    />
                    <span
                      id="qibla-lon-hint"
                      className={checked && lon === null ? 'qibla-error' : 'qibla-muted'}
                    >
                      {checked && lon === null ? 'أدخل رقمًا من −١٨٠ إلى ١٨٠.' : 'من −١٨٠ إلى ١٨٠'}
                    </span>
                  </label>
                </div>
                <button className="btn btn--secondary" type="submit">
                  احسب اتجاه القبلة
                </button>
              </form>
              <p className="qibla-muted">
                يُحسب الاتجاه على جهازك. يمكنك حفظ موقع واحد في هذا المتصفح للزيارة القادمة.
              </p>
              {location && (
                <div className="cluster qibla-actions">
                  {location !== saved && (
                    <button className="btn btn--secondary" onClick={saveLocation}>
                      {saved ? 'استبدال الموقع المحفوظ' : 'حفظ الموقع على هذا الجهاز'}
                    </button>
                  )}
                  {saved && (
                    <button className="btn btn--secondary" onClick={forgetLocation}>
                      حذف الموقع المحفوظ
                    </button>
                  )}
                </div>
              )}
              {saved && (
                <p className="qibla-muted" role="status">
                  يوجد موقع محفوظ في هذا المتصفح.
                </p>
              )}
              {storageError && (
                <p className="qibla-error" role="alert">
                  {storageError}
                </p>
              )}
            </section>

            {location && result && (
              <section className="card qibla-panel" aria-labelledby="qibla-details-title">
                <h2 id="qibla-details-title">تفاصيل الاتجاه</h2>
                {result.reason && (
                  <p className="qibla-muted" role="status">
                    {bearingMessages[result.reason]}
                  </p>
                )}
                <dl className="qibla-details">
                  {bearing !== null && (
                    <div>
                      <dt>من الشمال الحقيقي</dt>
                      <dd>
                        <bdi>{degrees(bearing)}</bdi> · {cardinalDirection(bearing)}
                      </dd>
                    </div>
                  )}
                  <div>
                    <dt>المسافة الجوية إلى الكعبة</dt>
                    <dd>
                      {result.distance < 1
                        ? `${numbers.format(result.distance * 1000)} م`
                        : `${numbers.format(result.distance)} كم`}
                    </dd>
                  </div>
                  <div>
                    <dt>{location.source === 'manual' ? 'الإحداثيات المدخلة' : 'إحداثيات موقعك'}</dt>
                    <dd>
                      <bdi>
                        {coordinates.format(location.latitude)}, {coordinates.format(location.longitude)}
                      </bdi>
                    </dd>
                  </div>
                  {location.accuracy !== undefined && (
                    <div>
                      <dt>دقة تحديد الموقع</dt>
                      <dd>{numbers.format(location.accuracy)} م</dd>
                    </div>
                  )}
                  <div>
                    <dt>آخر تحديث للموقع</dt>
                    <dd>{date.format(location.timestamp)}</dd>
                  </div>
                  {heading !== null && relative !== null && (
                    <>
                      <div>
                        <dt>اتجاه الهاتف المقدّر</dt>
                        <dd>
                          <bdi>{degrees(heading)}</bdi>
                        </dd>
                      </div>
                      <div>
                        <dt>زاوية القبلة بالنسبة للهاتف</dt>
                        <dd>
                          <bdi>{degrees(relative)}</bdi>
                        </dd>
                      </div>
                      {reading?.accuracy !== undefined && (
                        <div>
                          <dt>دقة البوصلة من الجهاز</dt>
                          <dd>
                            <bdi>{degrees(reading.accuracy)}</bdi>
                          </dd>
                        </div>
                      )}
                    </>
                  )}
                </dl>
              </section>
            )}
          </div>
        </div>

        <section className="card qibla-panel qibla-help" aria-labelledby="qibla-help-title">
          <div>
            <h2 id="qibla-help-title">استخدام بوصلة الهاتف</h2>
            <p className="qibla-muted">
              أمسك الهاتف بشكل مستوٍ والشاشة إلى الأعلى. ابتعد عن المعادن والمغناطيس والأجهزة القريبة، واتبع
              إرشادات معايرة جهازك. هامش المحاذاة {numbers.format(alignmentTolerance)} درجات، وتتأثر الدقة
              بالجهاز والموقع والبيئة.
            </p>
          </div>
          <div className="qibla-controls">
            {bearing === null && !compass.listening ? (
              <p className="qibla-muted">حدّد موقعًا له زاوية قبلة معروفة لتشغيل البوصلة.</p>
            ) : (
              <button
                className="btn btn--secondary"
                onClick={compass.listening ? compass.disable : () => void compass.enable()}
                disabled={compass.status === 'permission'}
              >
                <i className="fa-regular fa-compass" aria-hidden="true" />{' '}
                {compass.listening
                  ? 'إيقاف البوصلة'
                  : compass.status === 'off'
                    ? 'تفعيل البوصلة'
                    : 'إعادة تفعيل البوصلة'}
              </button>
            )}
            <p className="qibla-muted" role="status" hidden={!status}>
              {status}
            </p>
            {bearing !== null && compass.detectedReference === 'unspecified' && (
              <label>
                مرجع الشمال في المستشعر
                <select
                  className="input"
                  value={reference}
                  onChange={(event) => setReference(event.target.value)}
                >
                  <option value="">غير معروف</option>
                  <option value="true">الشمال الحقيقي</option>
                  <option value="magnetic">الشمال المغناطيسي</option>
                </select>
              </label>
            )}
            {bearing !== null && compass.detectedReference && sensorReference === 'magnetic' && (
              <label>
                الانحراف المغناطيسي المحلي
                <input
                  className="input"
                  dir="ltr"
                  inputMode="decimal"
                  value={correction}
                  aria-describedby="qibla-declination-hint"
                  aria-invalid={!!correction.trim() && declination === null}
                  onChange={(event) => setCalibration({ locationKey, input: event.target.value })}
                />
                <span id="qibla-declination-hint" className="qibla-muted">
                  أدخل قيمة موثوقة لموقعك بالدرجات، موجبة شرقًا وسالبة غربًا. يمكنك حسابها يدويًا عبر{' '}
                  <a
                    href="https://www.ngdc.noaa.gov/geomag/calculators/magcalc.shtml#declination"
                    target="_blank"
                    rel="noreferrer"
                  >
                    حاسبة NOAA
                  </a>
                  .
                </span>
              </label>
            )}
          </div>
        </section>
      </div>
    </main>
  )
}
