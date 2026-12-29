import { Link, useLocation } from 'react-router'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Search, Toasts, normalize, useModal } from '@/shared/ui'
const groups = [
  { title: '', links: [{ href: '/', icon: 'fa-solid fa-house', name: 'الرئيسية', badge: '' }] },
  {
    title: 'القرآن والسنة',
    links: [
      { href: '/quran', icon: 'fa-solid fa-book-quran', name: 'القرآن الكريم', badge: '' },
      { href: '/quran/plan', icon: 'fa-solid fa-calendar-check', name: 'خطة ختم القرآن', badge: '' },
      { href: '/hadith', icon: 'fa-solid fa-scroll', name: 'الأحاديث', badge: '' },
    ],
  },
  {
    title: 'العبادة اليومية',
    links: [
      { href: '/adhkar', icon: 'fa-solid fa-hands-praying', name: 'الأذكار', badge: '' },
      { href: '/duas', icon: 'fa-solid fa-hands-holding-circle', name: 'الأدعية', badge: '' },
      { href: '/prayer-times', icon: 'fa-solid fa-clock', name: 'مواقيت الصلاة', badge: '' },
      { href: '/qibla', icon: 'fa-regular fa-compass', name: 'اتجاه القبلة', badge: '' },
      { href: '/tasbih', icon: 'fa-solid fa-circle-dot', name: 'السبحة الإلكترونية', badge: '' },
      {
        href: '/names-of-allah',
        icon: 'fa-solid fa-star-and-crescent',
        name: 'أسماء الله الحسنى',
        badge: '',
      },
    ],
  },
  {
    title: 'المعرفة',
    links: [
      { href: '/lectures', icon: 'fa-solid fa-video', name: 'المحاضرات الدينية', badge: '' },
      { href: '/books', icon: 'fa-solid fa-book', name: 'الكتب', badge: '' },
      { href: '/questions', icon: 'fa-solid fa-circle-question', name: 'سؤال وجواب', badge: '' },
    ],
  },
  {
    title: 'عن الموقع',
    links: [
      { href: '/contact', icon: 'fa-solid fa-envelope', name: 'تواصل معنا', badge: '' },
      { href: '/developer', icon: 'fa-solid fa-code', name: 'نبذة عن المطورين', badge: '' },
    ],
  },
]
export function Layout({ active, more, children }: { active: string; more: boolean; children: ReactNode }) {
  const { pathname } = useLocation()
  const [lastPath, setLastPath] = useState(pathname)
  const [open, setOpen] = useState(false),
    [query, setQuery] = useState(''),
    [scroll, setScroll] = useState(0)
  if (pathname !== lastPath) {
    setLastPath(pathname)
    setOpen(false)
    setQuery('')
  }
  const drawer = useRef<HTMLElement>(null)
  const close = useCallback(() => setOpen(false), [])
  useModal(open, drawer, close)
  const hit = (link: { name: string; badge: string }) =>
    normalize(link.name + ' ' + link.badge).includes(normalize(query))
  useEffect(() => {
    const root = document.documentElement
    const loaded = () => root.classList.add('is-loaded')
    if (document.readyState === 'complete') loaded()
    else window.addEventListener('load', loaded)
    const onScroll = () => setScroll(scrollY >= 400 ? 2 : scrollY > 8 ? 1 : 0)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('is-visible')
            io.unobserve(e.target)
          }
        }),
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
    )
    document.querySelectorAll('.reveal').forEach((el) => io.observe(el))
    return () => {
      io.disconnect()
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('load', loaded)
    }
  }, [pathname])
  return (
    <>
      <div className="page-progress" aria-hidden="true"></div>
      <a className="skip-link" href="#main">
        انتقل إلى المحتوى الرئيسي
      </a>
      <header id="siteHeader" className={'site-header' + (scroll > 0 ? ' is-scrolled' : '')}>
        <div className="container site-header__inner">
          <Link className="brand" to="/" aria-label="مكتبة المسلم - الصفحة الرئيسية">
            <span className="brand__mark" aria-hidden="true">
              <i className="fa-solid fa-mosque"></i>
            </span>
            <span>مكتبة المسلم</span>
          </Link>
          <nav className="primary-nav" aria-label="التنقل الرئيسي">
            <ul>
              <li>
                <Link className="nav-link" to="/" aria-current={active === '/' ? 'page' : undefined}>
                  الرئيسية
                </Link>
              </li>
              <li>
                <Link
                  className="nav-link"
                  to="/quran"
                  aria-current={active === '/quran' ? 'page' : undefined}
                >
                  القرآن الكريم
                </Link>
              </li>
              <li>
                <Link
                  className="nav-link"
                  to="/adhkar"
                  aria-current={active === '/adhkar' ? 'page' : undefined}
                >
                  الأذكار
                </Link>
              </li>
              <li>
                <Link
                  className="nav-link"
                  to="/prayer-times"
                  aria-current={active === '/prayer-times' ? 'page' : undefined}
                >
                  مواقيت الصلاة
                </Link>
              </li>
              <li>
                <Link
                  className="nav-link"
                  to="/lectures"
                  aria-current={active === '/lectures' ? 'page' : undefined}
                >
                  المحاضرات
                </Link>
              </li>
              <li>
                <Link
                  className="nav-link"
                  to="/books"
                  aria-current={active === '/books' ? 'page' : undefined}
                >
                  الكتب
                </Link>
              </li>
              <li>
                <button
                  type="button"
                  className={more ? 'nav-link is-active' : 'nav-link'}
                  data-drawer-open=""
                  aria-haspopup="dialog"
                  aria-controls="drawer"
                  onClick={() => setOpen(true)}
                  aria-expanded={open}
                >
                  <i className="fa-solid fa-ellipsis" aria-hidden="true"></i> المزيد
                </button>
              </li>
            </ul>
          </nav>
          <div className="header-actions">
            <button
              type="button"
              className="icon-btn menu-toggle--mobile"
              data-drawer-open=""
              aria-haspopup="dialog"
              aria-controls="drawer"
              aria-label="فتح قائمة الموقع"
              onClick={() => setOpen(true)}
              aria-expanded={open}
            >
              <i className="fa-solid fa-bars" aria-hidden="true"></i>
            </button>
          </div>
        </div>
      </header>
      <div
        id="drawerBackdrop"
        aria-hidden="true"
        onClick={close}
        className={'drawer-backdrop' + (open ? ' is-open' : '')}
      ></div>
      <aside
        id="drawer"
        role="dialog"
        aria-modal="true"
        aria-label="قائمة الموقع"
        ref={drawer}
        inert={!open}
        className={'drawer' + (open ? ' is-open' : '')}
        aria-hidden={!open}
      >
        <div className="drawer__head">
          <span className="brand">
            <span className="brand__mark" aria-hidden="true">
              <i className="fa-solid fa-mosque"></i>
            </span>
            <span>مكتبة المسلم</span>
          </span>
          <button
            type="button"
            className="icon-btn"
            data-drawer-close=""
            aria-label="إغلاق القائمة"
            onClick={close}
          >
            <i className="fa-solid fa-xmark" aria-hidden="true"></i>
          </button>
        </div>
        <div className="drawer__search">
          <Search label="ابحث في أقسام الموقع" id="drawerSearch" value={query} change={setQuery} />
        </div>
        <nav className="drawer__body" aria-label="أقسام الموقع">
          {groups.map((group) => (
            <section key={group.title} className="drawer__group" hidden={!group.links.some(hit)}>
              {group.title && <h2 className="drawer__title">{group.title}</h2>}
              <ul className="list-reset">
                {group.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      className="drawer__link"
                      to={link.href}
                      aria-current={active === link.href ? 'page' : undefined}
                      hidden={!hit(link)}
                      onClick={close}
                    >
                      <i className={link.icon} aria-hidden="true" />
                      <span>{link.name}</span>
                      {link.badge && (
                        <>
                          {' '}
                          <span className="badge badge--gold">{link.badge}</span>
                        </>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <p className="drawer__empty" id="drawerEmpty" hidden={groups.some((g) => g.links.some(hit))}>
            لا توجد أقسام مطابقة
          </p>
        </nav>
      </aside>
      {children}
      <footer className="site-footer">
        <div className="container site-footer__inner">
          <div>
            <span className="brand">
              <span className="brand__mark" aria-hidden="true">
                <i className="fa-solid fa-mosque"></i>
              </span>
              <span>مكتبة المسلم</span>
            </span>
            <p>القرآن الكريم والأذكار ومواقيت الصلاة والمحاضرات والكتب الإسلامية في مكان واحد.</p>
          </div>
          <nav aria-label="روابط سريعة">
            <h2>أقسام الموقع</h2>
            <ul>
              <li>
                <Link to="/quran">القرآن الكريم</Link>
              </li>
              <li>
                <Link to="/adhkar">الأذكار</Link>
              </li>
              <li>
                <Link to="/prayer-times">مواقيت الصلاة</Link>
              </li>
              <li>
                <Link to="/books">الكتب</Link>
              </li>
            </ul>
          </nav>
          <nav aria-label="روابط أخرى">
            <h2>المزيد</h2>
            <ul>
              <li>
                <Link to="/lectures">المحاضرات</Link>
              </li>
              <li>
                <Link to="/questions">سؤال وجواب</Link>
              </li>
              <li>
                <Link to="/contact">تواصل معنا</Link>
              </li>
              <li>
                <Link to="/developer">نبذة عن المطورين</Link>
              </li>
            </ul>
          </nav>
        </div>
        <div className="container site-footer__bottom">جميع الحقوق محفوظة · مكتبة المسلم</div>
      </footer>
      <nav className="bottom-nav" aria-label="التنقل السريع">
        <Link to="/" aria-current={active === '/' ? 'page' : undefined}>
          <i className="fa-solid fa-house" aria-hidden="true"></i>
          <span>الرئيسية</span>
        </Link>
        <Link to="/quran" aria-current={active === '/quran' ? 'page' : undefined}>
          <i className="fa-solid fa-book-quran" aria-hidden="true"></i>
          <span>القرآن</span>
        </Link>
        <Link to="/adhkar" aria-current={active === '/adhkar' ? 'page' : undefined}>
          <i className="fa-solid fa-hands-praying" aria-hidden="true"></i>
          <span>الأذكار</span>
        </Link>
        <Link to="/prayer-times" aria-current={active === '/prayer-times' ? 'page' : undefined}>
          <i className="fa-solid fa-clock" aria-hidden="true"></i>
          <span>المواقيت</span>
        </Link>
        <button
          type="button"
          data-drawer-open=""
          aria-haspopup="dialog"
          aria-controls="drawer"
          aria-current={more ? 'true' : undefined}
          onClick={() => setOpen(true)}
          aria-expanded={open}
        >
          <i className="fa-solid fa-ellipsis" aria-hidden="true"></i>
          <span>المزيد</span>
        </button>
      </nav>
      <button
        type="button"
        aria-label="العودة إلى أعلى الصفحة"
        onClick={() =>
          window.scrollTo({
            top: 0,
            behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
          })
        }
        className={'scrollTop' + (scroll === 2 ? ' is-visible' : '')}
      >
        <i className="fa-solid fa-chevron-up" aria-hidden="true"></i>
      </button>
      <Toasts />
    </>
  )
}
