import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet'
import { formatDistance } from '../utils/distance.js'
import { directionsUrl, horarioLabel } from '../lib/directory.js'
import Icon from './Icon.jsx'

const OAXACA_CENTER = [17.05, -96.72]
const userIcon = L.divIcon({ className: '', html: '<span class="user-location-marker"><span></span></span>', iconSize: [30, 30], iconAnchor: [15, 15] })
function makeIcon({ selected, nearest, mobile }) {
  return L.divIcon({ className: '', html: `<span class="map-pin${selected ? ' is-selected' : ''}${nearest ? ' is-nearest' : ''}${mobile ? ' is-mobile' : ''}"><span></span></span>`, iconSize: [32, 40], iconAnchor: [16, 38], popupAnchor: [0, -34] })
}
function MapController({ points, selectedId, focusRequest, userLocation, markerRefs }) {
  const map = useMap()
  const [viewportRevision, setViewportRevision] = useState(0)
  const positions = JSON.stringify(points.map((p) => [p.id, p.lat, p.lng]))
  useEffect(() => {
    if (!map.getContainer().clientWidth || !map.getContainer().clientHeight) return
    map.invalidateSize({ pan: false })
    const coords = JSON.parse(positions).map(([, lat, lng]) => [lat, lng])
    if (coords.length) map.fitBounds(coords, { padding: [40, 50], maxZoom: 13, animate: false })
  }, [map, positions, viewportRevision])
  useEffect(() => {
    const point = JSON.parse(positions).find(([id]) => id === selectedId)
    if (!point || !map.getContainer().clientWidth || !map.getContainer().clientHeight) return
    // The map starts hidden on phones. Refresh Leaflet's cached zero size
    // before its first animation, without waiting for ResizeObserver delivery.
    map.invalidateSize({ pan: false })
    map.flyTo([point[1], point[2]], 15, { duration: 0.6, animate: !window.matchMedia('(prefers-reduced-motion: reduce)').matches })
    const timer = setTimeout(() => markerRefs.current[selectedId]?.openPopup(), 650)
    return () => { clearTimeout(timer); map.stop() }
  }, [map, markerRefs, selectedId, positions, focusRequest, viewportRevision])
  useEffect(() => {
    if (!userLocation || selectedId != null || !map.getContainer().clientWidth || !map.getContainer().clientHeight) return
    map.closePopup()
    map.setView([userLocation.latitude, userLocation.longitude], 11)
  }, [map, userLocation, viewportRevision, selectedId])
  useEffect(() => {
    let wasVisible = false
    const observer = new ResizeObserver(() => {
      const visible = map.getContainer().clientWidth > 0 && map.getContainer().clientHeight > 0
      if (visible) {
        map.invalidateSize({ pan: false })
        if (!wasVisible) setViewportRevision((n) => n + 1)
      }
      wasVisible = visible
    })
    observer.observe(map.getContainer())
    return () => observer.disconnect()
  }, [map])
  function reset() {
    if (points.length) map.fitBounds(points.map((p) => [p.lat, p.lng]), { padding: [40, 50], maxZoom: 13 })
    else map.setView(OAXACA_CENTER, 8)
  }
  return <div className="exp-map-control"><button onClick={reset} type="button"><Icon name="map" size={16} />Ver todos los puntos</button></div>
}
export default function MapView({ points, selectedId, focusRequest, nearestId, userLocation, onSelect, onDetails }) {
  const markerRefs = useRef({})
  const [tilesFailed, setTilesFailed] = useState(false)
  const [tileAttempt, setTileAttempt] = useState(0)
  const icons = useMemo(() => Object.fromEntries(points.map((p) => [p.id, makeIcon({ selected: p.id === selectedId, nearest: p.id === nearestId, mobile: p.tipo === 'movil' })])), [points, selectedId, nearestId])
  return <section className="map-section" aria-label="Mapa interactivo de centros">
    <MapContainer center={OAXACA_CENTER} zoom={8} scrollWheelZoom={false} className="map-container">
      <TileLayer key={tileAttempt} eventHandlers={{ tileerror: () => setTilesFailed(true) }} attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      {points.map((p) => <Marker key={p.id} position={[p.lat, p.lng]} icon={icons[p.id]} title={p.nombre} alt={p.nombre} eventHandlers={{ click: () => onSelect(p.id) }} ref={(marker) => { if (marker) markerRefs.current[p.id] = marker; else delete markerRefs.current[p.id] }}><Popup><div className="map-popup"><span className="popup-label">{p.tipo === 'movil' ? 'Ubicación registrada de servicio móvil' : p.region}</span><h3>{p.nombre}</h3><p>{p.direccion}</p><p>{horarioLabel(p)}</p>{p.coordenadaAproximada && <small>Ubicación aproximada o sin verificar · confirma la dirección</small>}{p.tipo === 'movil' && <small>Confirma la ubicación operativa antes de acudir.</small>}{p.distance != null && <b>{formatDistance(p.distance)} en línea recta</b>}<button className="exp-button" onClick={() => onDetails(p.id)}>Ver ficha completa</button><a href={directionsUrl(p)} target="_blank" rel="noreferrer">{p.tipo === 'movil' ? 'Ver dirección registrada' : 'Cómo llegar'} ↗</a></div></Popup></Marker>)}
      {userLocation && <Marker position={[userLocation.latitude, userLocation.longitude]} icon={userIcon} title="Tu ubicación" alt="Tu ubicación"><Popup>Tu ubicación durante esta sesión</Popup></Marker>}
      <MapController focusRequest={focusRequest} points={points} selectedId={selectedId} userLocation={userLocation} markerRefs={markerRefs} />
    </MapContainer>
    <div className="map-legend"><span><i className="legend-dot point-dot" />Centro registrado</span><span><i className="legend-dot exp-mobile-dot" />Ubicación móvil registrada</span>{userLocation && <span><i className="legend-dot user-dot" />Tú</span>}</div>
    {tilesFailed && <div className="exp-tile-notice" role="status"><span>No se cargaron algunas partes del mapa. Puedes usar las fichas del directorio.</span><button onClick={() => { setTilesFailed(false); setTileAttempt((n) => n + 1) }}>Reintentar mapa</button></div>}
    {!points.length && <p className="exp-map-empty">No hay puntos para mostrar con esta búsqueda.</p>}
  </section>
}
