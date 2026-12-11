import { useEffect, useMemo, useState } from 'react'
import Header from './components/Header.jsx'
import Icon from './components/Icon.jsx'
import Filters from './components/Filters.jsx'
import MapView from './components/MapView.jsx'
import PuntoList from './components/PuntoList.jsx'
import SearchBar from './components/SearchBar.jsx'
import { CompareDialog, PointDetail } from './components/PointDialogs.jsx'
import { usePoints } from './context/PointsContext.jsx'
import useFavorites from './hooks/useFavorites.js'
import useDirectoryLocation from './hooks/useDirectoryLocation.js'
import { calculateDistance } from './utils/distance.js'
import {
  defaultFilters,
  filterPoints,
  filtersToParams,
  hasCoordinates,
  horarioLabel,
  pointUrl,
  pruebasLabel,
  readFilters,
} from './lib/directory.js'

const initialPoint = () => {
  const value = Number(new URLSearchParams(window.location.search).get('punto'))
  return value > 0 ? value : null
}

export default function App() {
  const { points, loading, source, notice, reload } = usePoints()
  const [filters, setFilters] = useState(() => readFilters(window.location.search))
  const [selectedId, setSelectedId] = useState(initialPoint)
  const [detailId, setDetailId] = useState(initialPoint)
  const [focusRequest, setFocusRequest] = useState(0)
  const [message, setMessage] = useState('')
  const [comparison, setComparison] = useState([])
  const [comparisonOpen, setComparisonOpen] = useState(false)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [view, setView] = useState(() => (window.innerWidth < 900 ? 'list' : 'split'))
  const { userLocation, locationLoading, requestLocation, clearLocation } = useDirectoryLocation({
    setFilters,
    setSelectedId,
    setMessage,
  })
  const { favorites, toggleFavorite, storageNotice } = useFavorites()

  useEffect(() => {
    const params = filtersToParams(filters, selectedId).toString()
    window.history.replaceState(null, '', `${window.location.pathname}${params ? `?${params}` : ''}`)
  }, [filters, selectedId])
  useEffect(() => {
    const sync = () => {
      setFilters(readFilters(window.location.search))
      setSelectedId(initialPoint())
      setDetailId(initialPoint())
    }
    window.addEventListener('popstate', sync)
    return () => window.removeEventListener('popstate', sync)
  }, [])
  const regions = useMemo(
    () =>
      [...new Set(points.map((p) => p.region))].filter(Boolean).sort((a, b) => a.localeCompare(b, 'es')),
    [points],
  )
  const enriched = useMemo(
    () =>
      points.map((point) => ({
        ...point,
        distance:
          userLocation && point.tipo === 'fijo' && hasCoordinates(point)
            ? calculateDistance(userLocation.latitude, userLocation.longitude, point.lat, point.lng)
            : null,
      })),
    [points, userLocation],
  )
  const visiblePoints = useMemo(
    () => filterPoints(enriched, filters, favorites),
    [enriched, filters, favorites],
  )
  const mapPoints = useMemo(() => visiblePoints.filter(hasCoordinates), [visiblePoints])
  const nearestId = useMemo(
    () =>
      visiblePoints
        .filter((p) => p.distance != null)
        .reduce((nearest, p) => (!nearest || p.distance < nearest.distance ? p : nearest), null)?.id,
    [visiblePoints],
  )
  const comparisonPoints = points.filter((p) => comparison.includes(p.id))
  const detailPoint = enriched.find((p) => p.id === detailId)
  const activeFilters = [
    filters.query,
    filters.region !== 'Todos',
    filters.sector !== 'Todos',
    filters.access !== 'Todos',
    filters.favoritesOnly,
  ].filter(Boolean).length

  function updateFilter(key, value) {
    setFilters((previous) => ({ ...previous, [key]: value }))
    setSelectedId(null)
  }
  function reset() {
    setFilters({ ...defaultFilters })
    setSelectedId(null)
  }
  function selectPoint(id) {
    setSelectedId(id)
    setFocusRequest((n) => n + 1)
    if (view === 'list') setView('split')
    if (window.innerWidth < 900) {
      setView('map')
      window.requestAnimationFrame(() =>
        document
          .querySelector('.map-section')
          ?.scrollIntoView({
            behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
              ? 'instant'
              : 'smooth',
            block: 'start',
          }),
      )
    }
  }
  function selectMapPoint(id) {
    setSelectedId(id)
    if (window.innerWidth >= 900)
      document
        .querySelector(`[data-point-id="${id}"]`)
        ?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }
  function toggleCompare(id) {
    if (comparison.includes(id)) {
      setComparison((prev) => prev.filter((v) => v !== id))
      return
    }
    if (comparison.length === 3) {
      setMessage('Puedes comparar hasta 3 centros. Quita uno para agregar otro.')
      return
    }
    setComparison((prev) => [...prev, id])
    setMessage('')
  }
  async function share(point) {
    const url = pointUrl(point.id)
    try {
      if (navigator.share) await navigator.share({ title: `PuntOax · ${point.nombre}`, url })
      else {
        await navigator.clipboard.writeText(url)
        setMessage('Enlace de la ficha copiado. No incluye tu ubicación ni tus favoritos.')
      }
    } catch (error) {
      if (error.name !== 'AbortError') setMessage(`Puedes copiar este enlace: ${url}`)
    }
  }
  function downloadComparison() {
    const lines = [
      'PuntOax · Comparación de centros',
      `Consulta: ${new Date().toLocaleDateString('es-MX')}`,
      source === 'reference' ? 'Datos de copia de referencia.' : 'Datos consultados del directorio.',
      'Confirma horarios, costos, requisitos y disponibilidad con cada centro.',
      '',
      ...comparisonPoints.flatMap((p) => [
        p.nombre,
        `Municipio: ${p.municipio}`,
        `Dirección${p.tipo === 'movil' ? ' registrada' : ''}: ${p.direccion}`,
        ...(p.tipo === 'movil'
          ? ['Ubicación registrada para un servicio móvil. Confirma dónde estará.']
          : []),
        ...(p.coordenadaAproximada
          ? ['Ubicación aproximada o sin verificar · confirma la dirección']
          : []),
        `Horario registrado: ${horarioLabel(p)}`,
        `Costo: ${p.costoLabel || 'No documentado'}`,
        `Pruebas: ${pruebasLabel(p)}`,
        `Acceso: ${p.restricciones || p.requisitos || 'Por confirmar'}`,
        `Fuente: ${p.fuenteOperativa || p.enlaceReferencia || 'Directorio PuntOax'}`,
        `Ficha: ${pointUrl(p.id)}`,
        '',
      ]),
    ]
    const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'puntoax-comparacion.txt'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    setMessage('Comparación descargada. Incluye las fuentes y los datos de los centros seleccionados.')
  }

  return (
    <div className={`exp-page view-${view}`}>
      <Header active="mapa" />
      <main id="contenido" className="exp-main">
        <div className="exp-intro">
          <div>
            <p className="exp-eyebrow">DIRECTORIO · OAXACA</p>
            <h1>
              Tu siguiente paso,
              <br className="exp-mobile-break" /> más cerca.
            </h1>
            <p>Encuentra un centro, conoce sus servicios y prepara tu visita.</p>
          </div>
          <a className="exp-guide-link" href={`${import.meta.env.BASE_URL}guia`}>
            Antes de tu visita <Icon name="arrow" size={18} />
          </a>
        </div>
        <div className="exp-search-toolbar">
          <SearchBar value={filters.query} onChange={(value) => updateFilter('query', value)} />
          <button
            className={`exp-button is-secondary${filtersOpen ? ' is-active' : ''}`}
            onClick={() => setFiltersOpen(!filtersOpen)}
            aria-expanded={filtersOpen}
            aria-controls="directory-filters"
          >
            <Icon name="filter" size={18} />
            Filtros{activeFilters > 0 && <span className="exp-count">{activeFilters}</span>}
          </button>
          <button
            className={`exp-button is-secondary${filters.favoritesOnly ? ' is-active' : ''}`}
            aria-pressed={filters.favoritesOnly}
            onClick={() => updateFilter('favoritesOnly', !filters.favoritesOnly)}
          >
            <Icon name="heart" size={18} />
            Guardados{' '}
            <span className="exp-count">{points.filter((p) => favorites.includes(p.id)).length}</span>
          </button>
          <button
            className="exp-button exp-location"
            disabled={locationLoading}
            onClick={requestLocation}
          >
            <Icon name="location" size={18} />
            {locationLoading ? 'Buscando…' : 'Usar mi ubicación'}
          </button>
        </div>
        {filtersOpen && (
          <div id="directory-filters" className="exp-filters-panel">
            <Filters
              filters={filters}
              onChange={updateFilter}
              regions={regions}
              hasLocation={Boolean(userLocation)}
            />
            <div>
              <p>Las categorías reflejan la información documentada, no una evaluación clínica.</p>
              <button className="exp-text-button" onClick={reset}>
                Limpiar filtros
              </button>
            </div>
          </div>
        )}
        <div className="exp-privacy-line">
          <Icon name="shield" size={14} />
          <span>Tu ubicación es opcional y se conserva solo en esta sesión.</span>
          {userLocation && <button onClick={clearLocation}>Borrar mi ubicación</button>}
        </div>
        {notice && (
          <div className="exp-data-notice" role="status">
            <Icon name="shield" size={18} />
            <p>
              <strong>Copia de referencia.</strong>{' '}
              {notice.replace('Estás consultando una copia de referencia del directorio. ', '')}
            </p>
            <button onClick={reload} disabled={loading}>
              {loading ? 'Consultando…' : 'Reintentar'}
            </button>
          </div>
        )}
        {storageNotice && (
          <p className="exp-feedback" role="status">
            {storageNotice}
          </p>
        )}
        <div className="exp-feedback" role="status" aria-live="polite">
          {message}
        </div>
        <div className="exp-results-toolbar">
          <div>
            <h2>
              {loading ? 'Consultando' : visiblePoints.length}{' '}
              <span>
                {visiblePoints.length === 1 ? 'centro' : 'centros'}
                {filters.favoritesOnly ? ' guardados' : ' en el directorio'}
              </span>
            </h2>
            {activeFilters > 0 && (
              <button className="exp-text-button" onClick={reset}>
                Limpiar búsqueda <Icon name="close" size={13} />
              </button>
            )}
          </div>
          <div className="exp-view-switch" aria-label="Vista del directorio">
            {[
              ['split', 'map', 'Mapa y lista'],
              ['list', 'list', 'Lista'],
              ['map', 'map', 'Mapa'],
            ].map(([value, icon, label]) => (
              <button
                key={value}
                className={`exp-view-${value}`}
                aria-pressed={view === value}
                onClick={() => setView(value)}
              >
                <Icon name={icon} size={16} />
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="exp-workspace">
          <section className="exp-results" aria-label="Centros encontrados">
            <PuntoList
              points={visiblePoints}
              loading={loading}
              selectedId={selectedId}
              nearestId={nearestId}
              favorites={favorites}
              comparison={comparison}
              onSelect={selectPoint}
              onFavorite={toggleFavorite}
              onCompare={toggleCompare}
              onDetails={(id) => {
                setDetailId(id)
                setSelectedId(id)
              }}
              onReset={reset}
            />
          </section>
          <MapView
            focusRequest={focusRequest}
            points={mapPoints}
            selectedId={selectedId}
            nearestId={nearestId}
            userLocation={userLocation}
            onSelect={selectMapPoint}
            onDetails={setDetailId}
          />
        </div>
        <p className="exp-bottom-note">
          Los registros no representan todos los servicios de Oaxaca. Los horarios y las condiciones
          pueden cambiar.{' '}
          <a href={`${import.meta.env.BASE_URL}investigacion`}>Conoce el alcance del proyecto →</a>
        </p>
        {comparison.length > 0 && (
          <div className="exp-compare-bar">
            <span>
              <Icon name="compare" size={20} />
              <strong>{comparison.length} de 3</strong> <span>centros seleccionados</span>
            </span>
            <button className="exp-button" onClick={() => setComparisonOpen(true)}>
              Comparar centros <Icon name="arrow" size={17} />
            </button>
            <button
              className="exp-icon-button"
              onClick={() => setComparison([])}
              aria-label="Vaciar comparación"
            >
              <Icon name="close" size={18} />
            </button>
          </div>
        )}
      </main>
      <PointDetail
        point={detailPoint}
        onClose={() => setDetailId(null)}
        onShare={share}
        favorite={favorites.includes(detailId)}
        onFavorite={toggleFavorite}
        source={source}
      />
      <CompareDialog
        open={comparisonOpen}
        points={comparisonPoints}
        onClose={() => setComparisonOpen(false)}
        onRemove={toggleCompare}
        onDownload={downloadComparison}
      />
    </div>
  )
}
