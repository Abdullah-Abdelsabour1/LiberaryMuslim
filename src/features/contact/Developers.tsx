import { PageHead } from '@/shared/PageHead'
export default function Developers() {
  return (
    <main id="main">
      <PageHead label="نبذة عن المطورين" title="نبذة عن المطورين" />
      <section className="section container">
        <article className="dev-card card">
          <div className="dev-card__cover" aria-hidden="true"></div>
          <div className="dev-card__avatar">
            <img
              src="/images/developerName .PNG"
              alt="صورة المطور عبدالله عبدالصبور علي"
              width="1080"
              height="1080"
            />
          </div>
          <div className="dev-card__body">
            <h2 className="dev-card__name">عبدالله عبدالصبور علي</h2>
            <p className="dev-card__role">Full stack developer</p>
            <div className="dev-card__social">
              <a
                className="icon-btn"
                href="https://www.facebook.com/profile.php?id=100014188038801&mibextid=ZbWKwL"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="فيسبوك"
              >
                <i className="fa-brands fa-facebook" aria-hidden="true"></i>
              </a>
              <a
                className="icon-btn"
                href="https://wa.me/201129207984"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="واتساب"
              >
                <i className="fa-brands fa-whatsapp" aria-hidden="true"></i>
              </a>
              <a
                className="icon-btn"
                href="https://www.linkedin.com/in/abdullahabdelsaboor/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="لينكدإن"
              >
                <i className="fa-brands fa-linkedin" aria-hidden="true"></i>
              </a>
            </div>
          </div>
        </article>
      </section>
    </main>
  )
}
