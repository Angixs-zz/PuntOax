import Icon from './Icon.jsx'
import { formatDistance } from '../utils/distance.js'
import { hasCoordinates } from '../lib/directory.js'

export default function PuntoCard({ point, selected, nearest, onSelect, favorite, onFavorite, comparing, onCompare, onDetails }) {
  return (
    <article className={`exp-card${selected ? ' is-selected' : ''}`}>
      <div className="exp-card-top">
        <span className="exp-region"><Icon name="location" size={13} />{point.region}</span>
        <button className={`exp-icon-button${favorite ? ' is-active' : ''}`} type="button" onClick={() => onFavorite(point.id)} aria-pressed={favorite} aria-label={`${favorite ? 'Quitar de' : 'Guardar en'} favoritos: ${point.nombre}`}><Icon name="heart" size={19} /></button>
      </div>
      <h3><button type="button" onClick={() => onDetails(point.id)}>{point.nombre}</button></h3>
      <p className="exp-institution">{point.institucion || point.municipio}</p>
      <div className="exp-badges">
        {nearest && <span className="exp-badge is-green">Más cercano</span>}
        {point.costo === 'gratuito' && <span className="exp-badge is-green">Gratuito según fuente</span>}
        {point.sectorLabel && <span className="exp-badge">{point.sectorLabel}</span>}
        {point.tipo === 'movil' && <span className="exp-badge is-amber">Servicio móvil</span>}
      </div>
      <p className="exp-card-detail"><Icon name="location" size={16} /><span>{point.direccion}</span></p>
      <p className="exp-card-detail"><Icon name="clock" size={16} /><span>{point.horario ? `${point.horario} · sin verificar su vigencia` : 'Horario por confirmar'}</span></p>
      {point.tipo === 'movil' ? <p className="exp-caution">Ubicación registrada para un servicio móvil. Confirma dónde estará.</p> : point.coordenadaAproximada && <p className="exp-caution">Ubicación aproximada o sin verificar · confirma la dirección</p>}
      {point.distance != null && <p className="exp-distance">{formatDistance(point.distance)} <span>en línea recta desde tu ubicación</span></p>}
      <div className="exp-card-bottom">
        <label className="exp-compare-check"><input type="checkbox" checked={comparing} onChange={() => onCompare(point.id)} /><span>Comparar<span className="sr-only"> {point.nombre}</span></span></label>
        {hasCoordinates(point) ? <button type="button" className="exp-text-button" aria-label={`Ver en mapa: ${point.nombre}`} onClick={() => onSelect(point.id)}>Ver en mapa <Icon name="arrow" size={16} /></button> : <span className="exp-small">Ubicación por confirmar</span>}
      </div>
    </article>
  )
}
