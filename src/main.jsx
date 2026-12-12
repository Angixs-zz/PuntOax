import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import 'leaflet/dist/leaflet.css'
import './styles.css'
import './styles/brand.css'
import './styles/explorer.css'
import './styles/assistant.css'
import './styles/theme.css'
import WelcomePage from './pages/WelcomePage.jsx'
import { PointsProvider } from './context/PointsContext.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import Header from './components/Header.jsx'
import Footer from './components/Footer.jsx'
import AssistantChat from './components/AssistantChat.jsx'

const basePath = import.meta.env.BASE_URL.replace(/\/$/, '')
const normalizedPath = window.location.pathname.slice(basePath.length).replace(/\/+$/, '') || '/'
const AdminPage = lazy(() => import('./pages/AdminPage.jsx'))
const ResearchPage = lazy(() => import('./pages/ResearchPage.jsx'))
const GuidePage = lazy(() => import('./pages/GuidePage.jsx'))
const App = lazy(() => import('./App.jsx'))
const pages = { '/': <WelcomePage />, '/mapa': <App />, '/investigacion': <ResearchPage />, '/guia': <GuidePage />, '/admin': <AdminPage /> }
const titles = { '/': 'Cerca de ti. En Oaxaca.', '/mapa': 'Explora el directorio', '/investigacion': 'Investigación territorial', '/guia': 'Prepara tu visita', '/admin': 'Administración' }
document.title = `PuntOax · ${titles[normalizedPath] || 'Página no encontrada'}`
const notFound = <><Header /><main id="contenido" className="admin-status-page"><section className="admin-login-card"><p className="exp-eyebrow">404 · PuntOax</p><h1>Este camino no lleva a una página.</h1><p>Vuelve al inicio o encuentra un centro en el directorio.</p><a className="exp-button" href={`${import.meta.env.BASE_URL}mapa`}>Explorar centros</a></section></main><Footer /></>

createRoot(document.getElementById('root')).render(<StrictMode><ErrorBoundary><PointsProvider><a className="skip-link" href="#contenido">Saltar al contenido</a><Suspense fallback={<main id="contenido" className="admin-status-page" role="status"><p>Preparando PuntOax…</p></main>}>{pages[normalizedPath] || notFound}</Suspense>{normalizedPath !== '/admin' && <AssistantChat />}</PointsProvider></ErrorBoundary></StrictMode>)
