import { useState, type ReactNode } from 'react'
import { Link, NavLink } from 'react-router'
import { CatalogError } from './data'
import { deleteProgress, toggleSaved, useLectureLibrary } from './library'
import { durationLabel, watchPath, type LectureSummary } from './model'
import { PageHead } from '@/shared/PageHead'
import { MediaCardSkeleton } from '@/shared/MediaCardSkeleton'
import './library.css'

export const base = '/lectures'

export function LibraryPage({
  title,
  children,
  actions,
  banner,
}: {
  title: string
  children: ReactNode
  banner?: boolean
  actions?: ReactNode
}) {
  return (
    <main id="main" className="lecture-library">
      {banner && (
        <PageHead
          label="المحاضرات"
          title={title}
          description="تصفّح المحاضرات والدروس المرئية بحسب الموضوع أو اسم المحاضر."
        />
      )}
      <div className="container lecture-body">
        <header className="lecture-header">
          {banner ? actions : <h1>{title}</h1>}
          <nav aria-label="تنقل المحاضرات">
            {!banner && (
              <NavLink to={base} end>
                المحاضرات
              </NavLink>
            )}
            <NavLink to={base + '/continue-watching'}>
              <i className="fa-solid fa-clock-rotate-left" aria-hidden="true" /> أكمل المشاهدة
            </NavLink>
            <NavLink to={base + '/saved'}>
              <i className="fa-regular fa-bookmark" aria-hidden="true" /> المحفوظات
            </NavLink>
          </nav>
          {!banner && actions}
        </header>
        {children}
      </div>
    </main>
  )
}

export function CatalogState({
  pending,
  error,
  retry,
}: {
  pending: boolean
  error: unknown
  retry: () => void
}) {
  if (pending) return <p role="status">جارٍ تحميل المحاضرات…</p>
  if (!error) return null
  const messages: Record<string, string> = {
    missingKey: 'متغير YOUTUBE_DATA_API_KEY غير موجود أو فارغ على الخادم. أضفه في إعدادات بيئة النشر.',
    serviceUnavailable: 'تعذّر تشغيل خدمة المحاضرات على خادم الموقع. راجع سجلات وظيفة /api/youtube.',
    invalidKey: 'تعذّر استخدام مفتاح YouTube. راجع إعدادات المفتاح وتفعيل الخدمة.',
    invalidChannel: 'معرّف قناة المحاضرات في إعدادات الخادم غير صالح.',
    quotaExceeded: 'استُنفدت حصة طلبات YouTube. حاول لاحقًا.',
    network: 'تعذّر الاتصال بخدمة المحاضرات. تحقق من الاتصال وحاول مجددًا.',
    unavailable: 'هذا الفيديو أو القائمة غير متاح. قد يكون المحتوى خاصًا أو محذوفًا أو لا يسمح بالتضمين.',
    invalidRequest: 'رابط المحاضرة أو رمز الصفحة غير صالح.',
  }
  const code = error instanceof CatalogError ? error.code : 'upstream'
  return (
    <div className="lecture-empty">
      <p role="alert">{messages[code] ?? 'تعذّر جلب البيانات الحالية من YouTube.'}</p>
      {code !== 'unavailable' && (
        <button className="btn btn--secondary" onClick={retry}>
          إعادة المحاولة
        </button>
      )}
    </div>
  )
}

export function SaveActions({ id }: { id: string }) {
  const library = useLectureLibrary()
  const saved = Object.hasOwn(library.favorites, id) || Object.hasOwn(library.later, id)
  return (
    <details
      className="lecture-save"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && event.currentTarget.open) {
          event.stopPropagation()
          event.currentTarget.open = false
          event.currentTarget.querySelector('summary')?.focus()
        }
      }}
    >
      <summary aria-label="خيارات حفظ المحاضرة" title="خيارات الحفظ">
        <i className={(saved ? 'fa-solid' : 'fa-regular') + ' fa-bookmark'} aria-hidden="true" />
      </summary>
      <div className="lecture-save__choices">
        <button
          type="button"
          aria-pressed={Object.hasOwn(library.favorites, id)}
          onClick={() => toggleSaved('favorites', id)}
        >
          المفضلة
        </button>
        <button
          type="button"
          aria-pressed={Object.hasOwn(library.later, id)}
          onClick={() => toggleSaved('later', id)}
        >
          شاهد لاحقًا
        </button>
      </div>
    </details>
  )
}

export function VideoPoster({ item, eager = false }: { item: LectureSummary; eager?: boolean }) {
  const [failed, setFailed] = useState<string[]>([])
  const fallback = `https://i.ytimg.com/vi/${item.id}/hqdefault.jpg`
  const image = [item.thumbnail, fallback].find((url) => url && !failed.includes(url))
  return (
    <div className="lecture-poster">
      {image ? (
        <img
          key={image}
          src={image}
          alt=""
          width="320"
          height="180"
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => setFailed((previous) => [...previous, image])}
        />
      ) : <i className="fa-solid fa-video" aria-hidden="true" />}
      {item.durationSeconds !== null && (
        <bdi className="lecture-duration">{durationLabel(item.durationSeconds)}</bdi>
      )}
    </div>
  )
}

export function LectureSkeleton() {
  return <MediaCardSkeleton className="lecture-tile lecture-tile--loading" />
}

export function LectureTile({ item, resume = false }: { item: LectureSummary; resume?: boolean }) {
  const library = useLectureLibrary()
  const progress = resume ? library.progress[item.id] : undefined
  const duration = progress?.duration || item.durationSeconds
  return (
    <article className="lecture-tile">
      <VideoPoster item={item} />
      <div className="lecture-tile__body">
        <div>
          <h3>
            <Link className="lecture-tile__link" to={watchPath(item.id) + (resume ? '?resume=1' : '')}>
              {item.title}
            </Link>
          </h3>
          <p className="lecture-meta">{item.sourceName}</p>
        </div>
        {resume ? (
          <button
            className="lecture-remove"
            type="button"
            aria-label={'إزالة ' + item.title + ' من المتابعة'}
            onClick={() => deleteProgress(item.id)}
          >
            <i className="fa-solid fa-xmark" aria-hidden="true" />
          </button>
        ) : (
          <SaveActions id={item.id} />
        )}
      </div>
      {progress && (
        <div className="lecture-tile__progress">
          {duration ? (
            <>
              <progress aria-label="تقدم المشاهدة" value={progress.seconds} max={duration} />
              <span className="lecture-meta">
                متبقٍ <bdi>{durationLabel(Math.max(0, duration - progress.seconds))}</bdi>
              </span>
            </>
          ) : (
            <span className="lecture-meta">
              شوهد <bdi>{durationLabel(progress.seconds)}</bdi>
            </span>
          )}
          <Link className="btn btn--secondary btn--sm lecture-resume" to={watchPath(item.id) + '?resume=1'}>
            استكمال المشاهدة
          </Link>
        </div>
      )}
    </article>
  )
}
