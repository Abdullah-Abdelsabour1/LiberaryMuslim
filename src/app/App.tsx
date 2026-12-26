import { StrictMode, useLayoutEffect, type ComponentType } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  createBrowserRouter,
  RouterProvider,
  Outlet,
  Navigate,
  redirect,
  Link,
  ScrollRestoration,
  useLocation,
  useMatches,
  type RouteObject,
  type LoaderFunctionArgs,
} from 'react-router'
import { Layout } from './Layout'
import routes from './routes.json'

type RouteConfig = (typeof routes)[keyof typeof routes]
const notFound = {
  title: 'الصفحة غير موجودة | مكتبة المسلم',
  description: '',
  active: '',
  more: false,
}
function RootLayout() {
  const { pathname } = useLocation()
  const route = (useMatches().at(-1)?.handle as RouteConfig | undefined) ?? notFound
  useLayoutEffect(() => {
    document.title = route.title
    document.querySelector('meta[name="description"]')?.setAttribute('content', route.description)
  }, [route, pathname])
  return (
    <Layout active={route.active} more={route.more}>
      <Outlet />
      <ScrollRestoration />
    </Layout>
  )
}
function NotFound() {
  return (
    <main id="main" className="container section">
      <h1>الصفحة غير موجودة</h1>
      <Link className="btn" to="/">
        العودة إلى الرئيسية
      </Link>
    </main>
  )
}
function RouteError() {
  return (
    <main id="main" className="container section empty empty--error">
      <button className="btn" onClick={() => window.location.reload()}>
        إعادة المحاولة
      </button>
      <Link className="btn btn--secondary" to="/">
        العودة إلى الرئيسية
      </Link>
    </main>
  )
}
function Loading() {
  return (
    <main id="main" className="container section" aria-busy="true">
      <span className="skeleton skeleton--line" />
    </main>
  )
}
function LegacyRedirect({ to }: { to: string }) {
  const { search, hash } = useLocation()
  return <Navigate to={{ pathname: to, search, hash }} replace />
}

const modules = import.meta.glob<{ default: ComponentType }>('../features/**/*.tsx')
const lectureHandle = routes.All_lectures
const lectureArchiveSearch: Record<string, string> = {
  '/lectures/bahly': 'عبد الرحمن الباهلي',
  '/lectures/elghaliz': 'محمد الغليظ',
  '/lectures/ammer': 'أحمد عامر',
}
function lectureLanding({ request, params }: LoaderFunctionArgs) {
  const query = new URL(request.url).searchParams
  if (params.category) query.set('category', params.category)
  if (params.speaker) query.set('speaker', params.speaker)
  return redirect(`/lectures${query.size ? `?${query}` : ''}`)
}
const lectureRoutes: RouteObject[] = [
  { path: '/lectures/explore', loader: lectureLanding },
  { path: '/lectures/category/:category', loader: lectureLanding },
  { path: '/lectures/speaker/:speaker', loader: lectureLanding },
  ...['speakers', 'series', 'series/:id'].map((page) => ({
    path: `/lectures/${page}`,
    loader: lectureLanding,
  })),
  {
    path: '/lectures/watch/:id',
    handle: routes.playLectures,
    lazy: async () => ({ Component: (await import('../features/lectures/Watch')).default }),
  },
  ...['saved', 'continue-watching'].map((page) => ({
    path: `/lectures/${page}`,
    lazy: async () => ({ Component: (await import('../features/lectures/Personal')).default }),
  })),
  ...Object.entries({
    favorites: 'saved',
    'watch-later': 'saved?list=later',
    history: 'continue-watching',
    progress: 'continue-watching',
    notes: 'saved',
  }).map(([from, to]) => ({
    path: `/lectures/${from}`,
    loader: () => redirect(`/lectures/${to}`),
  })),
].map((route) => ({ handle: lectureHandle, ...route }))
const children: RouteObject[] = Object.entries(routes).flatMap(([legacy, route]): RouteObject[] => [
  lectureArchiveSearch[route.url]
    ? {
        path: route.url,
        loader: () => redirect(`/lectures?${new URLSearchParams({ q: lectureArchiveSearch[route.url] })}`),
      }
    : {
        path: route.url,
        handle: route,
        lazy: async () => {
          const { default: Page } = await modules['../' + route.path + '.tsx']()
          if (legacy !== 'moshaf_and_Tafsier') return { Component: Page }
          // Changing the surah resets transient verse/modal state, as the original navigation did.
          function ReaderRoute() {
            const { search } = useLocation()
            return <Page key={new URLSearchParams(search).get('id')} />
          }
          return { Component: ReaderRoute }
        },
      },
  {
    path: '/' + legacy + '.html',
    handle: route,
    element: <LegacyRedirect to={route.url} />,
  },
])
const router = createBrowserRouter([
  {
    path: '/',
    Component: RootLayout,
    ErrorBoundary: RouteError,
    HydrateFallback: Loading,
    children: [
      ...children,
      ...lectureRoutes,
      {
        path: '/hadith/explore',
        handle: routes.hadith,
        lazy: async () => ({ Component: (await import('../features/hadith/pages/Explore')).default }),
      },
      {
        path: '/hadith/categories/:categoryId',
        handle: routes.hadith,
        lazy: async () => ({ Component: (await import('../features/hadith/pages/Explore')).default }),
      },
      {
        path: '/hadith/details/:hadithId',
        handle: routes.hadith,
        lazy: async () => ({ Component: (await import('../features/hadith/pages/Details')).default }),
      },
      {
        path: '/hadith/favorites',
        handle: routes.hadith,
        lazy: async () => ({ Component: (await import('../features/hadith/pages/Favorites')).default }),
      },
      { path: '*', Component: NotFound },
    ],
  },
])
const client = new QueryClient({
  defaultOptions: {
    queries: { gcTime: 300000, refetchOnWindowFocus: false, retry: false },
  },
})

export function App() {
  return (
    <StrictMode>
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </StrictMode>
  )
}
