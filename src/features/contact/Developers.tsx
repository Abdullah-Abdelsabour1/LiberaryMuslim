import { Link } from 'react-router'
import { PageHead } from '@/shared/PageHead'
import { DeveloperCard } from './DeveloperCard'
import { developers } from './developersData'
import './developers.css'

export default function Developers() {
  return (
    <main id="main" className="developers-page">
      <PageHead
        label="المطور"
        title="تعرّف على المطور"
        description="تطوير مكتبة المسلم يسهّل الوصول إلى محتواها وخدماتها."
      />
      <div className="container developers-shell">
        <section className="developers-grid" aria-label="المطور">
          {developers.length ? (
            developers.map((developer) => <DeveloperCard key={developer.id} developer={developer} />)
          ) : (
            <p className="developers-empty card">بيانات المطور غير متاحة حاليًا.</p>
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
