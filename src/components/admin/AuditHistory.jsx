import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase.js'

const pageSize = 20

export default function AuditHistory({ revision }) {
  const [open, setOpen] = useState(false)
  const [page, setPage] = useState(0)
  const [rows, setRows] = useState(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    if (!open) return
    let active = true
    setRows(null)
    setError(false)
    supabase
      .from('historial_puntos')
      .select('*')
      .order('id', { ascending: false })
      .range(page * pageSize, (page + 1) * pageSize)
      .then(({ data, error }) => {
        if (!active) return
        setRows(data || [])
        setError(Boolean(error))
      })
    return () => {
      active = false
    }
  }, [open, page, revision])

  return (
    <section className="admin-list-panel admin-history" aria-label="Historial de modificaciones">
      <button
        className="admin-text-button"
        type="button"
        onClick={() => {
          setOpen(!open)
          setPage(0)
        }}
        aria-expanded={open}
      >
        Historial de modificaciones
      </button>
      {open &&
        (error ? (
          <p role="alert">No se pudo cargar el historial. Cierra y vuelve a abrir esta sección.</p>
        ) : !rows ? (
          <p role="status">Cargando historial…</p>
        ) : (
          <>
            {!rows.length && <p>Sin cambios registrados en esta página.</p>}
            {rows.slice(0, pageSize).map((row) => (
              <details key={row.id}>
                <summary>
                  #{row.punto_id} · {row.accion} · {new Date(row.fecha).toLocaleString('es-MX')}
                </summary>
                <p>Responsable: {row.responsable || 'Migración o mantenimiento de base de datos'}</p>
                {['anterior', 'posterior']
                  .filter((key) => row[key])
                  .map((key) => (
                    <div key={key}>
                      <strong>{key === 'anterior' ? 'Antes' : 'Después'}</strong>
                      <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                        {JSON.stringify(row[key], null, 2)}
                      </pre>
                    </div>
                  ))}
              </details>
            ))}
            <button className="admin-text-button" type="button" disabled={!page} onClick={() => setPage(page - 1)}>
              Anterior
            </button>
            <button className="admin-text-button" type="button" disabled={rows.length <= pageSize} onClick={() => setPage(page + 1)}>
              Siguiente
            </button>
          </>
        ))}
    </section>
  )
}
