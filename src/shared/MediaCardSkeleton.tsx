import './media-card-skeleton.css'

export function MediaCardSkeleton({ className }: { className: string }) {
  return (
    <div className={'media-card-skeleton ' + className} aria-hidden="true">
      <div className="media-card-skeleton__cover skeleton" />
      <div className="media-card-skeleton__body">
        <div className="media-card-skeleton__copy">
          <span className="skeleton media-card-skeleton__title" />
          <span className="skeleton media-card-skeleton__meta" />
        </div>
        <span className="skeleton media-card-skeleton__action" />
      </div>
    </div>
  )
}
