import { Link } from 'react-router'
import type { ReactNode } from 'react'
type Props = {
  label: string
  title: string
  description?: string
  parent?: { href: string; label: string }
  actions?: ReactNode
}
export function PageHead({ label, title, description, parent, actions }: Props) {
  return (
    <section className="page-head">
      <div className="container">
        <nav className="breadcrumb" aria-label="مسار الصفحة">
          <ol>
            <li>
              <Link to="/">الرئيسية</Link>
            </li>
            {parent && (
              <li>
                <Link to={parent.href}>{parent.label}</Link>
              </li>
            )}
            <li>
              <span aria-current="page">{label}</span>
            </li>
          </ol>
        </nav>
        <div className="mt-4">
          {actions ? (
            <div className="page-head__title-row">
              <h1>{title}</h1>
              {actions}
            </div>
          ) : (
            <h1>{title}</h1>
          )}
          {description && <p className="lead">{description}</p>}
        </div>
      </div>
    </section>
  )
}
