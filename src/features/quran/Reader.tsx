import { quran, useResource } from '@/shared/api'
import { useState, useEffect, useCallback, useRef, Fragment } from 'react'
import { Link, useSearchParams } from 'react-router'
import { read, save, useInitial, useClient } from '@/shared/storage'
import { fmt, variable, useModal } from '@/shared/ui'
import { chapter, type Chapter } from './schema'
import { availableTafsirEditions, type TafsirEdition } from './interpretationConfig'
import type { InterpretationAddress } from './interpretationApi'
import { useInterpretation } from './useInterpretation'
function normAr(s: string) {
  return s
    .normalize('NFKD')
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[\u0622\u0623\u0625\u0671]/g, '\u0627')
    .replace(/[\u0649\u06CC]/g, '\u064A')
}
function stripBasmala(text: string) {
  const words = text.trim().split(/\s+/)
  return normAr(words.slice(0, 4).join(' ')) === 'بسم الله الرحمن الرحيم' ? words.slice(4).join(' ') : text
}

type Ayah = Chapter['ayahs'][number]
const clamp = (x: number) => Math.min(1.6, Math.max(0.8, Math.round(x * 10) / 10))
function Verses({
  book,
  active,
  select,
}: {
  book: Chapter
  active: number | undefined
  select: (v: Ayah) => void
}) {
  const heading = book.number !== 1 && book.number !== 9
  return (
    <>
      {heading && <h2 className="basmalla">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</h2>}
      {book.ayahs.map((a, i) => {
        const text = heading && i === 0 ? stripBasmala(a.text) : a.text
        return (
          <Fragment key={a.number}>
            <span
              className={'Ayah' + (a.number === active ? ' is-active' : '')}
              tabIndex={0}
              role="button"
              data-number={a.number}
              aria-label={'عرض تفسير الآية ' + fmt(a.numberInSurah)}
              onClick={(e) => {
                e.currentTarget.focus({ preventScroll: true })
                select({ ...a, text })
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  e.currentTarget.click()
                }
              }}
            >
              {text}
            </span>
            <span className="AyahNumber" aria-hidden="true">
              {fmt(a.numberInSurah)}
            </span>{' '}
            {book.ayahs[i + 1]?.page !== a.page && (
              <div className="numberOfpage" role="separator">
                صفحة {fmt(a.page)}
              </div>
            )}
          </Fragment>
        )
      })}
    </>
  )
}
function Tafsir({ address, prefetchNext }: { address: InterpretationAddress; prefetchNext: boolean }) {
  const { query, offlineCopy } = useInterpretation(address, prefetchNext)
  const retry = (
    <button
      type="button"
      className="btn btn--secondary btn--sm"
      disabled={query.isFetching}
      onClick={() => void query.refetch()}
    >
      {query.isFetching ? 'جارٍ التحميل…' : 'إعادة المحاولة'}
    </button>
  )
  return (
    <div className={'content' + (query.isError && !query.data ? ' is-error' : '')} aria-live="polite">
      {query.isPending ? (
        <>
          <span className="sr-only">جارٍ تحميل التفسير…</span>
          <span className="skeleton skeleton--line" aria-hidden="true" />
          <span className="skeleton skeleton--line" aria-hidden="true" />
          <span className="skeleton skeleton--line" style={{ width: '70%' }} aria-hidden="true" />
        </>
      ) : query.data ? (
        <>
          {offlineCopy && <p>تُعرض نسخة التفسير المحفوظة على هذا الجهاز. {retry}</p>}
          {query.data}
        </>
      ) : (
        <>
          <p>
            {query.isError
              ? 'تعذّر تحميل التفسير. تحقق من اتصالك بالإنترنت.'
              : 'لا يتوفر نص لهذا التفسير لهذه الآية.'}
          </p>
          {retry}
        </>
      )}
    </div>
  )
}
export default function Reader() {
  const [params] = useSearchParams(),
    ready = useClient()
  const id = ready ? parseInt(params.get('id') ?? '') : 0,
    valid = id >= 1 && id <= 114
  const result = useResource(quran + '/surah/' + id, chapter, valid)
  const book = result.data?.data
  const [scale, setScale] = useInitial(1, () => clamp(parseFloat(read('reader-font-scale') ?? '') || 1))
  function resize(by: number) {
    const next = clamp(scale + by)
    setScale(next)
    save('reader-font-scale', next)
  }
  const [edition, setEdition] = useState<TafsirEdition>('Ibnkather'),
    [open, setOpen] = useState(false),
    [selected, setSelected] = useState<Ayah>(),
    [prefetchNext, setPrefetchNext] = useState(false)
  const modal = useRef<HTMLElement>(null),
    close = useCallback(() => setOpen(false), [])
  useModal(open, modal, close)
  useEffect(() => {
    document.title = book ? book.name + ' | مكتبة المسلم' : 'قراءة وتفسير | مكتبة المسلم'
  }, [book])
  return (
    <main id="main">
      <div className="container container--narrow reader-page" style={variable('reader-scale', scale)}>
        <nav className="breadcrumb" aria-label="مسار الصفحة">
          <ol>
            <li>
              <Link to="/">الرئيسية</Link>
            </li>
            <li>
              <Link to="/quran">القرآن الكريم</Link>
            </li>
            <li>
              <Link to="/quran/surahs">المصحف</Link>
            </li>
            <li>
              <span aria-current="page">القراءة</span>
            </li>
          </ol>
        </nav>
        <div className="reader-toolbar card" role="toolbar" aria-label="أدوات القراءة">
          <Link className="btn btn--ghost btn--sm" to="/quran/surahs">
            <i className="fa-solid fa-arrow-right" aria-hidden="true"></i> قائمة السور
          </Link>
          <div className="reader-tools">
            <button
              type="button"
              className="btn btn--secondary btn--sm btn--icon"
              id="fontDec"
              aria-label="تصغير الخط"
              onClick={() => {
                resize(-0.1)
              }}
            >
              <span aria-hidden="true">أ-</span>
            </button>
            <span className="size-label num" id="fontLabel" aria-live="polite">
              {Math.round(scale * 100) + '%'}
            </span>
            <button
              type="button"
              className="btn btn--secondary btn--sm btn--icon"
              id="fontInc"
              aria-label="تكبير الخط"
              onClick={() => {
                resize(0.1)
              }}
            >
              <span aria-hidden="true">أ+</span>
            </button>
          </div>
        </div>
        <article className="moshaf_Container card">
          <header className="surah-info">
            <div className="surahNumber star-badge" aria-hidden="true">
              {book && fmt(book.number)}
            </div>
            <div>
              <h1 className="surahName">{book?.name ?? '\u00a0'}</h1>
              <p className="surah-meta" id="surahMeta">
                {book &&
                  [
                    book.revelationType === 'Meccan' ? 'مكية' : 'مدنية',
                    fmt(book.numberOfAyahs) + ' آية',
                    'تبدأ من صفحة ' + fmt(book.ayahs[0].page),
                  ].join(' · ')}
              </p>
            </div>
          </header>
          <div className="surahContent" id="surahContent" aria-live="polite">
            {!ready || (valid && result.isPending) ? (
              <>
                {' '}
                <div className="reader-skeleton" aria-hidden="true">
                  <span className="skeleton" style={{ width: '96%' }}></span>
                  <span className="skeleton" style={{ width: '88%' }}></span>
                  <span className="skeleton" style={{ width: '100%' }}></span>
                  <span className="skeleton" style={{ width: '72%' }}></span>
                  <span className="skeleton" style={{ width: '94%' }}></span>
                  <span className="skeleton" style={{ width: '84%' }}></span>
                </div>
              </>
            ) : book ? (
              <Verses
                book={book}
                active={selected?.number}
                select={(a) => {
                  setPrefetchNext(
                    selected?.numberInSurah === a.numberInSurah - 1 && a.numberInSurah < book.numberOfAyahs,
                  )
                  setSelected(a)
                  setOpen(true)
                }}
              />
            ) : (
              <div className="empty empty--error">
                <i className="fa-solid fa-triangle-exclamation" aria-hidden="true" />
                <h2>تعذّر تحميل السورة</h2>
                <p>تحقق من اتصالك بالإنترنت أو من رقم السورة ثم حاول مرة أخرى.</p>
                <div className="cluster" style={{ justifyContent: 'center' }}>
                  <button type="button" className="btn" onClick={() => void result.refetch()}>
                    <i className="fa-solid fa-rotate-right" aria-hidden="true" /> إعادة المحاولة
                  </button>
                  <Link className="btn btn--secondary" to="/quran/surahs">
                    قائمة السور
                  </Link>
                </div>
              </div>
            )}
          </div>
        </article>
        <div className="reader-nav" id="readerNav" hidden={!book}>
          <Link
            className="btn btn--secondary"
            id="prevSurah"
            to={book ? '/quran/read?id=' + (id - 1) : '#'}
            hidden={id <= 1}
          >
            <i className="fa-solid fa-arrow-right" aria-hidden="true"></i> السورة السابقة
          </Link>
          <Link
            className="btn btn--secondary"
            id="nextSurah"
            to={book ? '/quran/read?id=' + (id + 1) : '#'}
            hidden={id >= 114}
          >
            السورة التالية <i className="fa-solid fa-arrow-left" aria-hidden="true"></i>
          </Link>
        </div>
      </div>
      <div
        id="tafserBackdrop"
        aria-hidden="true"
        onClick={() => {
          close()
        }}
        className={'modal-backdrop' + (open ? ' is-open' : '')}
      ></div>
      <section
        id="tafser"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tafserTitle"
        ref={modal}
        inert={!open}
        className={'tafser_Container' + (open ? ' show' : selected ? ' hide' : '')}
      >
        <div className="tafser__head">
          <h2 id="tafserTitle">{'تفسير الآية' + (selected ? ' ' + fmt(selected.numberInSurah) : '')}</h2>
          <button
            type="button"
            className="icon-btn close_tafser"
            aria-label="إغلاق التفسير"
            onClick={() => {
              close()
            }}
          >
            <i className="fa-solid fa-xmark" aria-hidden="true"></i>
          </button>
        </div>
        <div className="tafser__body">
          <div className="field">
            <label className="label" htmlFor="tafserSelect">
              اختر التفسير
            </label>
            <select
              className="select"
              id="tafserSelect"
              value={edition}
              onChange={(e) => {
                setEdition(e.target.value as TafsirEdition)
                setPrefetchNext(false)
              }}
            >
              {Object.entries(availableTafsirEditions).map(([value, tafsir]) => (
                <option key={value} value={value}>
                  {tafsir.label}
                </option>
              ))}
            </select>
          </div>
          <div className="currrent_aya">{selected?.text}</div>
          {open && selected && book && (
            <Tafsir
              address={{
                surah: book.number,
                ayah: selected.numberInSurah,
                ordinal: selected.number,
                edition,
              }}
              prefetchNext={prefetchNext}
            />
          )}
        </div>
      </section>
    </main>
  )
}
