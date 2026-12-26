import { useState, type ReactNode } from 'react'
import { Link, NavLink } from 'react-router'
import { CatalogError } from './data'
import { deleteProgress, toggleSaved, useLectureLibrary } from './library'
import { durationLabel, topics, watchPath, type LectureSummary } from './model'
import { PageHead } from '@/shared/PageHead'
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
  const { error } = useLectureLibrary()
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
        {error && (
          <p role="alert" className="lecture-error">
            {error}
          </p>
        )}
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
  const status = error instanceof CatalogError ? error.status : 0
  const retryAt = error instanceof CatalogError ? error.retryAt : undefined
  return (
    <div className="lecture-empty">
      <p role="status">
        {status === 429
          ? 'بلغت الخدمة حد الطلبات المسموح به. حاول لاحقًا.'
          : status === 404 || status === 410
            ? 'فهرس الفيديوهات المحدّث قيد الانتظار.'
            : 'تعذّر تحميل فهرس الفيديوهات المحدّث.'}
      </p>
      <button
        className="btn btn--secondary"
        onClick={() => {
          if (!retryAt || Date.now() >= retryAt) retry()
        }}
      >
        إعادة المحاولة
      </button>
    </div>
  )
}

export function SaveActions({ id }: { id: string }) {
  const { library } = useLectureLibrary()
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
  const [failed, setFailed] = useState('')
  const image = item.thumbnail ?? 'https://i.ytimg.com/vi/' + item.id.slice(8) + '/mqdefault.jpg'
  return (
    <div className="lecture-poster">
      {failed !== image && (
        <img
          src={image}
          alt=""
          width="320"
          height="180"
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => setFailed(image)}
        />
      )}
      {failed === image && <i className="fa-solid fa-video" aria-hidden="true" />}
      {item.durationSeconds !== null && (
        <bdi className="lecture-duration">{durationLabel(item.durationSeconds)}</bdi>
      )}
    </div>
  )
}

export function LectureTile({ item, resume = false }: { item: LectureSummary; resume?: boolean }) {
  const { library } = useLectureLibrary()
  const progress = resume ? library.progress[item.id] : undefined
  const duration = progress?.duration || item.durationSeconds
  const category = item.categories.find((key) => Object.hasOwn(topics, key))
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
          <p className="lecture-meta">
            {item.speaker ?? item.sourceName}
            {category && ' · ' + topics[category]}
          </p>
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
