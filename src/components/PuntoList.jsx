import PuntoCard from './PuntoCard.jsx'
import Icon from './Icon.jsx'
export default function PuntoList({ points, loading, selectedId, nearestId, favorites, comparison, onReset, ...actions }) {
  if (loading) return <div className="exp-skeletons" role="status"><span className="sr-only">Cargando directorio</span>{[1, 2, 3].map((id) => <div className="exp-skeleton" key={id}><i /><i /><i /></div>)}</div>
  if (!points.length) return <div className="exp-empty" role="status"><Icon name="search" size={32} /><h3>No encontramos coincidencias</h3><p>Prueba con otro municipio o borra los filtros. Si estás en favoritos, guarda primero un centro con el corazón.</p><button className="exp-button" onClick={onReset}>Ver todos los centros</button></div>
  return <div className="exp-point-list">{points.map((point) => <PuntoCard key={point.id} point={point} selected={point.id === selectedId} nearest={point.id === nearestId} favorite={favorites.includes(point.id)} comparing={comparison.includes(point.id)} {...actions} />)}</div>
}
