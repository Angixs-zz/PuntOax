import { useEffect, useRef } from 'react'
import Icon from './Icon.jsx'
import { safeSourceUrl } from '../lib/directory.js'
import {
  directionsUrl,
  hasCoordinates,
  horarioLabel,
  pruebasLabel,
  serviciosLabel,
  ubicacionLabel,
} from '../lib/directory.js'

export function Dialog({ open, onClose, title, children, wide = false }) {
  const ref = useRef(null)
  useEffect(() => {
    const dialog = ref.current
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])
  return (
    <dialog
      ref={ref}
      className={`exp-dialog${wide ? ' is-wide' : ''}`}
      aria-labelledby={wide ? 'comparison-title' : 'point-title'}
      onCancel={onClose}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === ref.current) {
          const r = ref.current.getBoundingClientRect()
          if (
            event.clientX < r.left ||
            event.clientX > r.right ||
            event.clientY < r.top ||
            event.clientY > r.bottom
          )
            onClose()
        }
      }}
    >
      <div className="exp-dialog-heading">
        <span className="exp-eyebrow">{title}</span>
        <button className="exp-icon-button" onClick={onClose} aria-label="Cerrar ventana">
          <Icon name="close" />
        </button>
      </div>
      {children}
    </dialog>
  )
}

export function PointDetail({ point, onClose, onShare, favorite, onFavorite, source }) {
  return (
    <Dialog open={Boolean(point)} onClose={onClose} title="Ficha del centro">
      {point && (
        <>
          <h2 id="point-title">{point.nombre}</h2>
          <p className="exp-dialog-subtitle">
            {point.municipio}
            {point.institucion && point.institucion !== point.municipio ? ` · ${point.institucion}` : ''}
          </p>
          <div className="exp-badges">
            <span className="exp-badge">{point.region}</span>
            {point.costoLabel && <span className="exp-badge is-green">{point.costoLabel}</span>}
          </div>
          <dl className="exp-facts">
            <div>
              <dt>Pruebas registradas en el catálogo</dt>
              <dd>{pruebasLabel(point)}</dd>
            </div>
            <div>
              <dt>Horario registrado</dt>
              <dd>{horarioLabel(point)}</dd>
            </div>
          </dl>
          {hasCoordinates(point) && (
            <div className="exp-primary-route">
              <a className="exp-button" href={directionsUrl(point)} target="_blank" rel="noreferrer">
                <Icon name="location" size={18} />
                Cómo llegar
              </a>
              {point.tipo === 'movil' && (
                <p className="exp-small">
                  Ubicación registrada de un servicio móvil; confirma dónde estará.
                </p>
              )}
              {point.coordenadaAproximada && (
                <p className="exp-small">
                  La ruta apunta a una ubicación aproximada o sin verificar. Confirma antes de acudir.
                </p>
              )}
            </div>
          )}
          <dl className="exp-facts">
            <div>
              <dt>Dirección{point.tipo === 'movil' ? ' registrada' : ''}</dt>
              <dd>{point.direccion}</dd>
            </div>
            <div>
              <dt>Requisitos y acceso</dt>
              <dd>
                {point.restricciones ||
                  point.requisitos ||
                  'No hay requisitos documentados. Confirma antes de acudir.'}
              </dd>
            </div>
            {point.cita && (
              <div>
                <dt>Cita</dt>
                <dd>{point.cita}</dd>
              </div>
            )}
            {point.servicios?.length > 0 && (
              <div>
                <dt>Otros servicios registrados en el catálogo</dt>
                <dd>{serviciosLabel(point)}</dd>
              </div>
            )}
          </dl>
          {(point.telefono || point.telefonoInstitucional || point.whatsapp) && (
            <div className="exp-contact">
              {point.telefono && (
                <a href={/^tel:\+?[\d -]+$/.test(point.telefonoUrl) ? point.telefonoUrl : undefined}>
                  <Icon name="phone" size={17} />
                  {point.telefono}
                </a>
              )}
              {point.telefonoInstitucional && (
                <a
                  href={
                    /^tel:\+?[\d -]+$/.test(point.telefonoInstitucionalUrl)
                      ? point.telefonoInstitucionalUrl
                      : undefined
                  }
                >
                  COESIDA: {point.telefonoInstitucional}
                </a>
              )}
              {point.whatsapp && (
                <a href={safeSourceUrl(point.whatsappUrl)} target="_blank" rel="noreferrer">
                  WhatsApp <Icon name="external" size={15} />
                </a>
              )}
            </div>
          )}
          <div className="exp-detail-note">
            <Icon name="shield" size={20} />
            <p>
              {source === 'reference' ? 'Esta ficha proviene de una copia de referencia. ' : ''}
              {point.tipo === 'movil'
                ? 'Servicio móvil: confirma su ubicación operativa; el mapa muestra una ubicación registrada. '
                : ''}
              {point.coordenadaAproximada
                ? 'La ubicación del mapa es aproximada o no se ha verificado. '
                : ''}
              Confirma horarios, disponibilidad y requisitos antes de acudir.
            </p>
          </div>
          {safeSourceUrl(point.fuenteOperativa || point.enlaceReferencia) && (
            <a
              className="exp-source"
              href={safeSourceUrl(point.fuenteOperativa || point.enlaceReferencia)}
              target="_blank"
              rel="noreferrer"
            >
              Consultar fuente del registro <Icon name="external" size={15} />
            </a>
          )}
          <p className="exp-small">
            Estado de revisión: {point.estadoRevision || 'pendiente'}.
            {point.fechaRevision && ` Comprobación: ${point.fechaRevision}.`}
            {Boolean(point.camposVerificados?.length) &&
              ` Campos revisados: ${point.camposVerificados.join(', ')}.`}
            {point.procedencia && ` Procedencia: ${point.procedencia}.`}
            {safeSourceUrl(point.fuenteRevision) && (
              <>
                {' '}
                <a href={safeSourceUrl(point.fuenteRevision)} target="_blank" rel="noreferrer">
                  Fuente de comprobación
                </a>
              </>
            )}
          </p>
          {point.fechaVerificacion && (
            <p className="exp-small">Revisión editorial registrada: {point.fechaVerificacion}.</p>
          )}
          <div className="exp-dialog-actions">
            <button className="exp-button is-secondary" onClick={() => onShare(point)}>
              <Icon name="share" size={17} />
              Compartir
            </button>
            <button
              className="exp-icon-button"
              aria-label={favorite ? 'Quitar de favoritos' : 'Guardar en favoritos'}
              aria-pressed={favorite}
              onClick={() => onFavorite(point.id)}
            >
              <Icon name="heart" />
            </button>
          </div>
        </>
      )}
    </Dialog>
  )
}

export function CompareDialog({ open, points, onClose, onRemove, onDownload }) {
  const fields = [
    ['Municipio', (p) => p.municipio],
    ['Horario registrado', (p) => horarioLabel(p)],
    ['Costo', (p) => p.costoLabel || 'No documentado'],
    ['Pruebas registradas en el catálogo', (p) => pruebasLabel(p)],
    ['Acceso', (p) => p.restricciones || p.requisitos || 'Por confirmar'],
    ['Ubicación', (p) => ubicacionLabel(p)],
  ]
  return (
    <Dialog open={open} onClose={onClose} title="Decide con información" wide>
      <h2 id="comparison-title">Tus centros, lado a lado.</h2>
      <p className="exp-dialog-subtitle">
        Compara los datos registrados. Confirma con cada centro antes de ir.
      </p>
      {points.length ? (
        <>
          <div
            className="exp-table-scroll"
            tabIndex={0}
            role="region"
            aria-label="Tabla comparativa desplazable"
          >
            <table className="exp-compare-table">
              <caption className="sr-only">Comparación de centros seleccionados</caption>
              <thead>
                <tr>
                  <th scope="col">Información</th>
                  {points.map((p) => (
                    <th scope="col" key={p.id}>
                      {p.nombre}
                      <button
                        onClick={() => onRemove(p.id)}
                        aria-label={`Quitar ${p.nombre} de la comparación`}
                      >
                        Quitar
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {fields.map(([label, get]) => (
                  <tr key={label}>
                    <th scope="row">{label}</th>
                    {points.map((p) => (
                      <td key={p.id}>{get(p)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button className="exp-button" onClick={onDownload}>
            <Icon name="download" size={17} />
            Descargar comparación
          </button>
        </>
      ) : (
        <p>Selecciona centros en el directorio para compararlos.</p>
      )}
    </Dialog>
  )
}
