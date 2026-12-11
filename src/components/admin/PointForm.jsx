import { useEffect, useState } from 'react'
import { geocodeAddress, isValidCoordinates, resolveGoogleMapsLink, validateGoogleMapsUrl } from '../../lib/mapCoordinates.js'
import CoordinatePicker from './CoordinatePicker.jsx'
import { reviewFields } from '../../lib/pointModel.js'
import { safeSourceUrl } from '../../lib/directory.js'

const regions = [
  'Oaxaca y zona metropolitana',
  'Mixteca',
  'Costa',
  'Istmo',
  'Papaloapan',
  'Sierra Sur',
  'Valles Centrales',
]

const emptyPoint = {
  nombre: '',
  institucion: '',
  municipio: '',
  direccion: '',
  horario: '',
  lat: '',
  lng: '',
  restricciones: '',
  region: 'Oaxaca y zona metropolitana',
  tipo: 'fijo',
  coordenadaAproximada: true,
  enlaceReferencia: '',
  estadoRevision: 'pendiente',
  fuenteRevision: '',
  fechaRevision: '',
  camposVerificados: [],
  pruebas: [], servicios: [], costo: '', fuenteOperativa: '',
}

export default function PointForm({ point, saving, disabled = false, onSave, onCancel }) {
  const [values, setValues] = useState(emptyPoint)
  const [coordinateLoading, setCoordinateLoading] = useState('')
  const [coordinateStatus, setCoordinateStatus] = useState({ text: '', type: '' })

  useEffect(() => {
    setValues(point ? { ...emptyPoint, ...point, lat: point.lat ?? '', lng: point.lng ?? '' } : emptyPoint)
    setCoordinateStatus({ text: '', type: '' })
  }, [point])

  function updateField(event) {
    if (disabled) return
    const { name, value, type, checked } = event.target
    setValues((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }))
  }

  function submit(event) {
    event.preventDefault()
    if (disabled || coordinateLoading) return
    if (!values.nombre.trim() || !values.municipio.trim() || !values.direccion.trim()) {
      setCoordinateStatus({ text: 'Completa nombre, municipio y dirección con texto válido.', type: 'error' })
      return
    }
    if (values.lat === '' || values.lng === '' || !isValidCoordinates(Number(values.lat), Number(values.lng))) {
      setCoordinateStatus({ text: 'Revisa la latitud y longitud antes de guardar.', type: 'error' })
      return
    }
    if (values.enlaceReferencia.trim()) {
      try { validateGoogleMapsUrl(values.enlaceReferencia.trim()) } catch (error) {
        setCoordinateStatus({ text: error.message, type: 'error' })
        return
      }
    }
    if (values.fuenteRevision && !safeSourceUrl(values.fuenteRevision)) {
      setCoordinateStatus({ text: 'La fuente de comprobación debe ser una dirección HTTP o HTTPS.', type: 'error' })
      return
    }
    if (values.estadoRevision === 'confirmado' && !values.camposVerificados.length) {
      setCoordinateStatus({ text: 'Selecciona los campos comprobados antes de confirmar la revisión.', type: 'error' })
      return
    }
    onSave(values)
  }

  function setCoordinates({ lat, lng }, approximate = values.coordenadaAproximada) {
    if (disabled || !isValidCoordinates(Number(lat), Number(lng))) return
    setValues((current) => ({
      ...current,
      lat: Number(lat).toFixed(7).replace(/0+$/, '').replace(/\.$/, ''),
      lng: Number(lng).toFixed(7).replace(/0+$/, '').replace(/\.$/, ''),
      coordenadaAproximada: approximate,
    }))
  }

  async function locateFromLink() {
    if (!values.enlaceReferencia.trim()) {
      setCoordinateStatus({ text: 'Primero pega un enlace de Google Maps.', type: 'error' })
      return
    }

    setCoordinateLoading('link')
    setCoordinateStatus({ text: '', type: '' })
    try {
      const coordinates = await resolveGoogleMapsLink(values.enlaceReferencia.trim())
      setCoordinates(coordinates, coordinates.approximate !== false)
      setCoordinateStatus({ text: coordinates.approximate
        ? 'El enlace indica el centro de la vista, no un pin específico. La ubicación se conserva como aproximada; ajústala y confírmala antes de guardar.'
        : 'Coordenadas del pin obtenidas. Verifica el marcador antes de guardar.', type: 'success' })
    } catch (error) {
      setCoordinateStatus({ text: error.message, type: 'error' })
    } finally {
      setCoordinateLoading('')
    }
  }

  async function locateFromAddress() {
    if (!values.direccion.trim()) {
      setCoordinateStatus({ text: 'Primero escribe una dirección.', type: 'error' })
      return
    }

    setCoordinateLoading('address')
    setCoordinateStatus({ text: '', type: '' })
    try {
      const result = await geocodeAddress(values.direccion.trim())
      setCoordinates(result, true)
      setCoordinateStatus({ text: `Resultado aproximado: ${result.displayName}`, type: 'success' })
    } catch (error) {
      setCoordinateStatus({ text: error.message, type: 'error' })
    } finally {
      setCoordinateLoading('')
    }
  }

  return (
    <form className="admin-form" onSubmit={submit} aria-busy={disabled || Boolean(coordinateLoading)}>
      <div className="admin-section-heading">
        <div>
          <span>{point ? `Editando #${point.id}` : 'Nuevo registro'}</span>
          <h2>{point ? point.nombre : 'Agregar punto'}</h2>
        </div>
        {point && (
          <button type="button" className="admin-text-button" onClick={onCancel} disabled={disabled || Boolean(coordinateLoading)}>
            Cancelar edición
          </button>
        )}
      </div>

      <fieldset disabled={disabled || Boolean(coordinateLoading)} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
      <div className="admin-form-grid">
        <label className="admin-field admin-field-wide">
          <span>Nombre *</span>
          <input name="nombre" value={values.nombre} onChange={updateField} required />
        </label>
        <label className="admin-field">
          <span>Institución</span>
          <input name="institucion" value={values.institucion} onChange={updateField} />
        </label>
        <label className="admin-field">
          <span>Municipio *</span>
          <input name="municipio" value={values.municipio} onChange={updateField} required />
        </label>
        <label className="admin-field admin-field-wide">
          <span>Dirección *</span>
          <textarea name="direccion" rows="3" value={values.direccion} onChange={updateField} required />
        </label>
        <label className="admin-field">
          <span>Horario</span>
          <input name="horario" value={values.horario} onChange={updateField} placeholder="L-V 09:00 - 15:00 Hrs" />
        </label>
        <label className="admin-field">
          <span>Región *</span>
          <select name="region" value={values.region} onChange={updateField} required>
            {regions.map((region) => <option key={region}>{region}</option>)}
          </select>
        </label>
        <label className="admin-field">
          <span>Latitud *</span>
          <input
            name="lat"
            type="number"
            min="-90"
            max="90"
            step="any"
            value={values.lat}
            onChange={updateField}
            required
          />
        </label>
        <label className="admin-field">
          <span>Longitud *</span>
          <input
            name="lng"
            type="number"
            min="-180"
            max="180"
            step="any"
            value={values.lng}
            onChange={updateField}
            required
          />
        </label>
        <label className="admin-field">
          <span>Tipo de servicio</span>
          <select name="tipo" value={values.tipo} onChange={updateField}>
            <option value="fijo">Fijo</option>
            <option value="movil">Móvil</option>
          </select>
        </label>
        <label className="admin-field admin-field-wide">
          <span>Restricciones o información importante</span>
          <textarea name="restricciones" rows="2" value={values.restricciones} onChange={updateField} />
        </label>
        <label className="admin-field admin-field-wide">
          <span>Enlace de referencia de Google Maps</span>
          <input
            name="enlaceReferencia"
            type="url"
            value={values.enlaceReferencia}
            onChange={updateField}
            placeholder="https://maps.app.goo.gl/..."
          />
          <small>Pega un enlace corto o completo y usa el botón para obtener las coordenadas.</small>
        </label>
        <div className="admin-coordinate-tools admin-field-wide">
          <button type="button" onClick={locateFromLink} disabled={Boolean(coordinateLoading)}>
            {coordinateLoading === 'link' ? 'Resolviendo enlace...' : 'Obtener del enlace'}
          </button>
          <button type="button" onClick={locateFromAddress} disabled={Boolean(coordinateLoading)}>
            {coordinateLoading === 'address' ? 'Buscando dirección...' : 'Buscar la dirección'}
          </button>
        </div>
        {coordinateStatus.text && (
          <p className={`coordinate-status admin-field-wide ${coordinateStatus.type === 'error' ? 'is-error' : 'is-success'}`} role="status">
            {coordinateStatus.text}
          </p>
        )}
        <div className="admin-field-wide" style={{ pointerEvents: disabled || coordinateLoading ? 'none' : undefined }}>
          <CoordinatePicker lat={isValidCoordinates(Number(values.lat), Number(values.lng)) ? values.lat : ''} lng={isValidCoordinates(Number(values.lat), Number(values.lng)) ? values.lng : ''} onChange={(coordinates) => { if (!coordinateLoading) setCoordinates(coordinates) }} />
        </div>
        <label className="admin-checkbox admin-field-wide">
          <input
            name="coordenadaAproximada"
            type="checkbox"
            checked={values.coordenadaAproximada}
            onChange={updateField}
          />
          <span>La coordenada es aproximada</span>
        </label>
      </div>
      <fieldset>
        <legend>Revisión de la ficha</legend>
        {['pruebas','servicios'].map(field => <label key={field} className="admin-field">
          {field === 'pruebas' ? 'Pruebas registradas' : 'Servicios registrados'} (uno por línea)
          <textarea value={(values[field] || []).join('\n')} onChange={event => {
            const lines = event.target.value.split('\n')
            setValues(current => ({ ...current, [field]: lines }))
          }} />
        </label>)}
        <label className="admin-field">Costo registrado
          <select value={values.costo || ''} onChange={event => {
            const costo = event.target.value
            setValues(current => ({ ...current, costo, costoLabel: { gratuito: 'Servicio gratuito según fuente', con_costo: 'Con costo según fuente' }[costo] }))
          }}>
            <option value="">Sin documentar</option><option value="gratuito">Gratuito</option><option value="con_costo">Con costo</option>
          </select>
        </label>
        {values.procedencia && <p>Procedencia: {values.procedencia}. {safeSourceUrl(values.fuenteOperativa) && <a href={safeSourceUrl(values.fuenteOperativa)} target="_blank" rel="noreferrer">Fuente original</a>}</p>}
        <label className="admin-field">Estado
          <select name="estadoRevision" value={values.estadoRevision} onChange={updateField}>
            {['pendiente','confirmado','desactualizado','retirado'].map(status => <option key={status}>{status}</option>)}
          </select>
        </label>
        <label className="admin-field">Fuente de comprobación (URL)
          <input type="url" name="fuenteRevision" value={values.fuenteRevision} required={values.estadoRevision === 'confirmado'} onChange={updateField} />
        </label>
        <label className="admin-field">Fecha de comprobación
          <input type="date" name="fechaRevision" value={values.fechaRevision} required={values.estadoRevision === 'confirmado'} max={new Date().toLocaleDateString('en-CA')} onChange={updateField} />
        </label>
        <fieldset><legend>Campos comprobados</legend>
          {reviewFields.map(field => <label key={field} className="admin-checkbox">
            <input type="checkbox" checked={values.camposVerificados.includes(field)}
              onChange={event => setValues(current => ({ ...current, camposVerificados: event.target.checked
                ? [...current.camposVerificados, field] : current.camposVerificados.filter(value => value !== field) }))} />
            {field}
          </label>)}
        </fieldset>
      </fieldset>

      <button className="admin-primary-button" type="submit" disabled={disabled || Boolean(coordinateLoading)}>
        {saving ? 'Guardando...' : point ? 'Guardar cambios' : 'Crear punto'}
      </button>
      </fieldset>
    </form>
  )
}
