export default function Filters({ filters, onChange, regions, hasLocation }) {
  return <div className="exp-filter-grid">
    <label><span>Región del directorio</span><select value={filters.region} onChange={(event) => onChange('region', event.target.value)}><option value="Todos">Todas las regiones</option>{regions.map((region) => <option key={region}>{region}</option>)}</select></label>
    <label><span>Tipo de organización</span><select value={filters.sector} onChange={(event) => onChange('sector', event.target.value)}><option value="Todos">Todos los sectores</option><option value="publico">Público</option><option value="comunitario">Comunitario</option><option value="sin_clasificar">Sin clasificar</option></select></label>
    <label><span>Condiciones de acceso</span><select value={filters.access} onChange={(event) => onChange('access', event.target.value)}><option value="Todos">Todos los servicios</option><option value="gratuito">Gratuito según fuente</option><option value="con_requisitos">Con condiciones documentadas</option></select></label>
    <label><span>Orden de resultados</span><select value={filters.sort} onChange={(event) => onChange('sort', event.target.value)}><option value="nombre">Nombre (A–Z)</option><option value="distancia" disabled={!hasLocation}>Distancia{!hasLocation ? ' · activa ubicación' : ''}</option></select></label>
  </div>
}
