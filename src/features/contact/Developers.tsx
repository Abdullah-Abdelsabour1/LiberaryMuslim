import { Link } from 'react-router'
import { PageHead } from '@/shared/PageHead'
import { DeveloperCard } from './DeveloperCard'
import { developers } from './developersData'
import './developers.css'

export default function Developers() {
  return (
    <main id="main" className="developers-page">
      <div className="container developers-shell">
        <PageHead
          label="المطورون"
          title="تعرّف على المطورين"
          description="تطوير مكتبة المسلم يسهّل الوصول إلى محتواها وخدماتها."
          actions={
            <div className="developers-hero-art" aria-hidden="true">
              <span>
                <i className="fa-solid fa-code" />
              </span>
            </div>
          }
        />

        <section className="developers-grid" aria-label="المطورون">
          {developers.length ? (
            developers.map((developer) => <DeveloperCard key={developer.id} developer={developer} />)
          ) : (
            <p className="developers-empty card">بيانات المطورين غير متاحة حاليًا.</p>
          )}
        </section>

        <footer className="developers-contact">
          <div>
            <h2>شاركنا ملاحظاتك</h2>
            <p>نرحّب باقتراحاتك لتطوير مكتبة المسلم.</p>
          </div>
          <Link className="btn" to="/contact">
            تواصل معنا <i className="fa-solid fa-arrow-left" aria-hidden="true" />
          </Link>
        </footer>
      </div>
    </main>
  )
}
