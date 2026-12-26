import { Link } from 'react-router'
import { PageHead } from '@/shared/PageHead'
export default function Choose() {
  return (
    <main id="main">
      <PageHead
        label="القرآن الكريم"
        title="القرآن الكريم"
        description="اختر الطريقة التي تفضّلها للتعامل مع كتاب الله: استماعاً أو قراءةً وتدبّراً."
      />
      <section className="section container">
        <div className="choice-grid">
          <Link
            className="choice card reveal"
            style={{ '--d': '0ms' } as React.CSSProperties}
            to="/quran/listen"
          >
            <div className="choice__img">
              <img src="/images/quran.jpg" alt="" loading="lazy" decoding="async" />
            </div>
            <div className="choice__body">
              <span className="eyebrow">استماع</span>
              <h2>الاستماع إلى القرآن</h2>
              <p>من استمع إلى آية من كتاب الله كتب له حسنة مضاعفة، ومن تلاها كانت له نوراً يوم القيامة</p>
              <span className="btn">
                <i className="fa-solid fa-headphones" aria-hidden="true"></i> ابدأ الاستماع
              </span>
            </div>
          </Link>
          <Link
            className="choice card reveal"
            style={{ '--d': '80ms' } as React.CSSProperties}
            to="/quran/surahs"
          >
            <div className="choice__img">
              <img src="/images/quran-2.jpg" alt="" loading="lazy" decoding="async" />
            </div>
            <div className="choice__body">
              <span className="eyebrow">قراءة وتفسير</span>
              <h2>قراءة وتفسير</h2>
              <p>قال صلى الله عليه وسلم: «اقرءوا القرآن؛ فإنه يأتي شفيعاً لأصحابه يوم القيامة»</p>
              <span className="btn">
                <i className="fa-solid fa-book-open" aria-hidden="true"></i> ابدأ القراءة
              </span>
            </div>
          </Link>
        </div>
      </section>
    </main>
  )
}
