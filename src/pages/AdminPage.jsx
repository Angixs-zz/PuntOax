import { useEffect, useRef, useState } from 'react'
import PointForm from '../components/admin/PointForm.jsx'
import { getPoints, getReferencePoints, toDatabasePoint } from '../lib/points.js'
import AuditHistory from '../components/admin/AuditHistory.jsx'
import ThemeSwitcher from '../components/ThemeSwitcher.jsx'
import { supabase } from '../lib/supabase.js'

const mapPageUrl = `${import.meta.env.BASE_URL}mapa`
const initialPoints = getReferencePoints()

function LoginForm() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const pending = useRef(false)
  async function submit(event) {
    event.preventDefault()
    if (pending.current) return
    pending.current = true
    setLoading(true)
    setError('')
    try {
      const { error: loginError } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
      if (loginError) throw loginError
    } catch {
      setError('No fue posible iniciar sesión. Revisa tus datos y la conexión e inténtalo nuevamente.')
    } finally {
      pending.current = false
      setLoading(false)
    }
  }
  return (
    <main id="contenido" className="admin-login-page">
      <section className="admin-login-card">
        <div className="admin-appearance"><a href={mapPageUrl} className="admin-back-link">← Volver al mapa</a><ThemeSwitcher /></div>
        <p className="eyebrow admin-eyebrow">Acceso restringido</p>
        <h1>Administración de puntos</h1>
        <p>Inicia sesión con tu cuenta administradora.</p>
        <form onSubmit={submit} aria-busy={loading}>
          <label className="admin-field"><span>Correo electrónico</span><input type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required disabled={loading} /></label>
          <label className="admin-field"><span>Contraseña</span><input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required disabled={loading} /></label>
          {error && <p className="admin-alert is-error" role="alert">{error}</p>}
          <button className="admin-primary-button" type="submit" disabled={loading}>{loading ? 'Iniciando sesión…' : 'Iniciar sesión'}</button>
        </form>
      </section>
    </main>
  )
}

export default function AdminPage() {
  if (!supabase) return (
    <main id="contenido" className="admin-status-page"><section className="admin-login-card">
      <div className="admin-appearance"><a href={mapPageUrl} className="admin-back-link">← Volver al mapa</a><ThemeSwitcher /></div>
      <h1>Administración sin conexión</h1>
      <p>La conexión con la base de datos aún no está configurada. El directorio de referencia sigue disponible.</p>
    </section></main>
  )
  return <ConnectedAdminPage />
}

function ConnectedAdminPage() {
  const [session, setSession] = useState(undefined)
  const [sessionError, setSessionError] = useState('')
  const [adminStatus, setAdminStatus] = useState('checking')
  const [points, setPoints] = useState([])
  const [editingPoint, setEditingPoint] = useState(null)
  const [loadingPoints, setLoadingPoints] = useState(false)
  const [loadedPoints, setLoadedPoints] = useState(false)
  const [mutation, setMutation] = useState('')
  const [message, setMessage] = useState({ text: '', type: '' })
  const pendingMutation = useRef(false)
  const busy = Boolean(mutation) || loadingPoints

  useEffect(() => {
    let active = true
    let authEventReceived = false
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      authEventReceived = true
      if (active) setSession(nextSession)
    })
    supabase.auth.getSession().then(({ data: result, error }) => {
      if (!active || authEventReceived) return
      if (error) throw error
      setSession(result.session)
    }).catch(() => {
      if (active && !authEventReceived) setSessionError('No se pudo comprobar tu sesión. Reintenta cuando recuperes la conexión.')
    })
    return () => { active = false; data.subscription.unsubscribe() }
  }, [])

  const userId = session?.user?.id
  useEffect(() => {
    setAdminStatus('checking')
    setEditingPoint(null)
    setLoadedPoints(false)
    if (!userId) { setPoints([]); return }
    let active = true
    supabase.rpc('is_admin').then(({ data, error }) => {
      if (!active) return
      if (error) throw error
      setAdminStatus(data === true ? 'allowed' : 'denied')
    }).catch(() => {
      if (!active) return
      setMessage({ text: 'No se pudo verificar el acceso. Revisa la conexión y la configuración de administración.', type: 'error' })
      setAdminStatus('denied')
    })
    return () => { active = false }
  }, [userId])

  useEffect(() => { if (adminStatus === 'allowed') loadPoints() }, [adminStatus])

  async function loadPoints() {
    setLoadingPoints(true)
    try {
      setPoints(await getPoints())
      setLoadedPoints(true)
    } catch {
      setLoadedPoints(false)
      setMessage({ text: 'No se pudieron cargar los puntos. Reintenta antes de modificar el directorio.', type: 'error' })
    } finally { setLoadingPoints(false) }
  }

  async function runMutation(kind, operation) {
    if (pendingMutation.current || loadingPoints) return
    pendingMutation.current = true
    setMutation(kind)
    setMessage({ text: '', type: '' })
    try { await operation() } catch (error) {
      setMessage({ text: `No se completó la operación: ${error.message || 'revisa tu conexión y vuelve a intentarlo.'}`, type: 'error' })
    } finally { pendingMutation.current = false; setMutation('') }
  }

  function savePoint(values) {
    const pointId = editingPoint?.id
    return runMutation('save', async () => {
      const payload = toDatabasePoint(values)
      const query = pointId != null
        ? supabase.from('puntos').update(payload).eq('id', pointId).eq('updated_at', editingPoint.updatedAt)
        : supabase.from('puntos').insert(payload)
      const { error } = await query.select('id').single()
      if (error?.code === 'PGRST116') throw new Error('El registro cambió. Recarga el listado antes de guardar.')
      if (error) throw error
      setEditingPoint(null)
      setMessage({ text: pointId != null ? 'Punto actualizado correctamente.' : 'Punto creado correctamente.', type: 'success' })
      await loadPoints()
    })
  }

  function deletePoint(point) {
    if (pendingMutation.current || loadingPoints || !window.confirm(`¿Eliminar permanentemente "${point.nombre}"?`)) return
    return runMutation('delete', async () => {
      const { error } = await supabase.from('puntos').delete().eq('id', point.id).eq('updated_at', point.updatedAt).select('id').single()
      if (error) throw error
      setEditingPoint((current) => current?.id === point.id ? null : current)
      setMessage({ text: 'Punto eliminado correctamente.', type: 'success' })
      await loadPoints()
    })
  }

  function importInitialPoints() {
    if (pendingMutation.current || loadingPoints || !window.confirm(`¿Importar los ${initialPoints.length} puntos de referencia? La base debe estar vacía.`)) return
    return runMutation('import', async () => {
      const payload = initialPoints.map((point) => ({ id: point.id, ...toDatabasePoint(point) }))
      const { data, error } = await supabase.rpc('seed_catalog_points', { points_json: payload })
      if (error) throw error
      setMessage({ text: `${data} puntos importados correctamente.`, type: 'success' })
      await loadPoints()
    })
  }

  function signOut() {
    return runMutation('logout', async () => {
      const { error } = await supabase.auth.signOut()
      if (error) throw error
    })
  }

  if (session === undefined) return (
    <main id="contenido" className="admin-status-page"><section className="admin-login-card">
      <div className="admin-appearance"><a href={mapPageUrl}>← Volver al mapa</a><ThemeSwitcher /></div>
      <p role="status">{sessionError || 'Comprobando sesión…'}</p>
      {sessionError && <button type="button" onClick={() => window.location.reload()}>Reintentar</button>}
    </section></main>
  )
  if (!session) return <LoginForm />
  if (adminStatus === 'checking') return <main id="contenido" className="admin-status-page"><p role="status">Verificando permisos de administrador…</p></main>
  if (adminStatus === 'denied') return (
    <main id="contenido" className="admin-status-page"><section className="admin-login-card">
      <div className="admin-appearance"><a href={mapPageUrl}>← Volver al mapa</a><ThemeSwitcher /></div>
      <h1>Acceso no autorizado</h1>
      <p>Esta cuenta no tiene permisos de administración verificados.</p>
      {message.text && <p className="admin-alert is-error" role="alert">{message.text}</p>}
      <button className="admin-primary-button" type="button" onClick={signOut} disabled={busy}>Cerrar sesión</button>
    </section></main>
  )
  return (
    <div className="admin-page">
      <header className="admin-header"><div><p>Panel privado</p><h1>Puntos de Detección Oaxaca</h1></div>
        <nav aria-label="Acciones de administración"><ThemeSwitcher /><a href={mapPageUrl}>Ver mapa público</a><button type="button" onClick={signOut} disabled={busy}>Cerrar sesión</button></nav>
      </header>
      {message.text && <p className={`admin-alert ${message.type === 'error' ? 'is-error' : 'is-success'}`} role={message.type === 'error' ? 'alert' : 'status'}>{message.text}</p>}
      <main id="contenido" className="admin-workspace" aria-busy={busy}>
        <section className="admin-list-panel">
          <div className="admin-section-heading"><div><span>Base de datos</span><h2>Puntos registrados</h2></div><strong>{loadedPoints ? points.length : '—'}</strong></div>
          <button className="admin-text-button admin-reload" type="button" disabled={busy} onClick={() => { setEditingPoint(null); loadPoints() }}>Recargar listado</button>
          {loadingPoints ? <p className="admin-muted" role="status">Cargando registros…</p> : !loadedPoints ? (
            <button className="admin-primary-button" type="button" onClick={loadPoints} disabled={busy}>Reintentar carga</button>
          ) : points.length === 0 ? (
            <div className="admin-import-state"><p>Todavía no hay puntos en la base de datos.</p>
              <button className="admin-primary-button" type="button" onClick={importInitialPoints} disabled={busy}>{mutation === 'import' ? 'Importando…' : `Importar ${initialPoints.length} puntos de referencia`}</button>
              <small>Solo se importa en una tabla vacía. Todos los registros conservan sus identificadores.</small>
            </div>
          ) : <div className="admin-point-list">{points.map((point) => (
            <article key={point.id} className={editingPoint?.id === point.id ? 'is-active' : ''}>
              <div><span>#{point.id} · {point.region} · {point.estadoRevision}</span><h3>{point.nombre}</h3><p>{point.municipio}</p></div>
              <div className="admin-row-actions">
                <button type="button" disabled={busy} onClick={() => setEditingPoint(point)} aria-label={`Editar ${point.nombre}`}>Editar</button>
                <button type="button" disabled={busy} className="is-danger" onClick={() => deletePoint(point)} aria-label={`Eliminar ${point.nombre}`}>Eliminar</button>
              </div>
            </article>
          ))}</div>}
        </section>
        <PointForm key={editingPoint?.id ?? `new-${points.length}`} point={editingPoint} saving={mutation === 'save'} disabled={busy || !loadedPoints} onSave={savePoint} onCancel={() => setEditingPoint(null)} />
      </main>
      <AuditHistory key={userId} revision={points} />
    </div>
  )
}
