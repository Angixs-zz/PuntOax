import { useCallback, useEffect, useRef, useState } from 'react'
import { usePoints } from '../context/PointsContext.jsx'
import { ASSISTANT_SUGGESTIONS, getLocalReply, MAX_MESSAGE_LENGTH, requestAssistant, safeSourceUrl } from '../lib/assistant.js'
import { isUrgentRequest, URGENT_CONTACTS } from '../lib/urgent.js'
import '../styles/assistant.css'

function ChatIcon({ type = 'chat' }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {type === 'close' ? <path d="m6 6 12 12M18 6 6 18" /> : type === 'send' ? <path d="m5 12 7-7 7 7M12 5v15" /> : <><path d="M20 11.5a8 8 0 0 1-8 8H5l-3 2v-10a9 9 0 0 1 18 0Z" /><path d="M7 11h.01M12 11h.01M17 11h.01" /></>}
  </svg>
}

const basePath = import.meta.env.BASE_URL.replace(/\/$/, '')
const endpoint = import.meta.env.VITE_ASSISTANT_URL || `${basePath}/api/chat`

export default function AssistantChat() {
  const { points, loading: pointsLoading, source } = usePoints()
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState('local')
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState('')
  const dialogRef = useRef(null)
  const inputRef = useRef(null)
  const launcherRef = useRef(null)
  const openerRef = useRef(null)
  const scrollRef = useRef(null)
  const controllerRef = useRef(null)
  const attemptRef = useRef(null)
  const generationRef = useRef(0)

  const cancelRequest = useCallback(() => {
    generationRef.current += 1
    const pending = controllerRef.current
    controllerRef.current = null
    if (pending) pending.abort()
    return Boolean(pending)
  }, [])

  const closeChat = useCallback(() => {
    if (cancelRequest()) setError('Consulta cancelada al cerrar. Puedes reintentar cuando quieras.')
    setBusy(false)
    setOpen(false)
  }, [cancelRequest])

  useEffect(() => {
    function openChat() { openerRef.current = document.activeElement; setOpen(true) }
    window.addEventListener('puntoax:open-assistant', openChat)
    return () => { window.removeEventListener('puntoax:open-assistant', openChat); cancelRequest() }
  }, [cancelRequest])

  useEffect(() => {
    const dialog = dialogRef.current
    const launcher = launcherRef.current
    if (!open) return
    if (!dialog.open) dialog.showModal()
    inputRef.current?.focus()
    return () => {
      if (dialog.open) dialog.close()
      const target = openerRef.current?.isConnected ? openerRef.current : launcher
      target?.focus()
    }
  }, [open])

  useEffect(() => {
    if (open && messages.at(-1)?.urgent) {
      // Una respuesta urgente se lee desde el principio, no desde el final.
      // Solo se desplaza la conversación: scrollIntoView también movería la cabecera.
      const area = scrollRef.current
      const reply = area?.querySelector('.assistant-message:last-child')
      if (reply) area.scrollTop += reply.getBoundingClientRect().top - area.getBoundingClientRect().top - 12
    } else if (open && scrollRef.current) {
      scrollRef.current.scrollTop = messages.length || busy || error ? scrollRef.current.scrollHeight : 0
    }
  }, [messages, busy, error, open])

  useEffect(() => {
    if (open && !busy) inputRef.current?.focus()
  }, [open, busy])

  useEffect(() => {
    const viewport = window.visualViewport
    const dialog = dialogRef.current
    if (!open || !viewport) return
    const fitViewport = () => {
      dialog.style.setProperty('--assistant-viewport-height', `${viewport.height}px`)
      dialog.style.setProperty('--assistant-viewport-bottom',
        `${Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)}px`)
    }
    fitViewport()
    viewport.addEventListener('resize', fitViewport)
    viewport.addEventListener('scroll', fitViewport)
    return () => {
      viewport.removeEventListener('resize', fitViewport)
      viewport.removeEventListener('scroll', fitViewport)
      dialog.style.removeProperty('--assistant-viewport-height')
      dialog.style.removeProperty('--assistant-viewport-bottom')
    }
  }, [open])

  function resetConversation(nextMode = mode) {
    cancelRequest()
    setBusy(false)
    setMessages([])
    setDraft('')
    setError(null)
    setNotice('')
    setMode(nextMode)
    attemptRef.current = null
    inputRef.current?.focus()
  }

  function addLocalAnswer(message) {
    const previous = messages.findLast(item => item.role === 'assistant')
    const result = getLocalReply(message, points, {
      previousIds: previous?.mode === 'local' ? previous.sources?.map(item => item.id) : [],
      pendingKind: previous?.mode === 'local' ? previous.pendingKind : undefined,
    })
    setMessages(current => [...current, { role: 'assistant', ...result }])
  }

  async function askAI(attempt) {
    const generation = ++generationRef.current
    const controller = new AbortController()
    controllerRef.current = controller
    attemptRef.current = attempt
    setBusy(true)
    setError(null)
    const timeout = setTimeout(() => controller.abort('timeout'), 20_000)
    try {
      const reply = await requestAssistant(attempt.message, attempt.history, { signal: controller.signal, endpoint })
      if (generation !== generationRef.current) return
      setMessages(current => [...current, { role: 'assistant', ...reply }])
      attemptRef.current = null
    } catch (failure) {
      if (generation !== generationRef.current) return
      if (failure.status === 503) {
        setMode('local')
        setNotice('La IA no está disponible. Continuamos con la guía local; esta respuesta se prepara en tu navegador.')
        addLocalAnswer(attempt.message)
        attemptRef.current = null
      } else {
        setError(controller.signal.aborted ? 'La consulta tardó demasiado. Puedes reintentar o usar la guía local.' : failure.message)
      }
    } finally {
      clearTimeout(timeout)
      if (generation === generationRef.current) {
        controllerRef.current = null
        setBusy(false)
        inputRef.current?.focus()
      }
    }
  }

  function sendMessage(value = draft) {
    const text = value.trim()
    const urgent = isUrgentRequest(text)
    if (!text || busy || (pointsLoading && !urgent) || text.length > MAX_MESSAGE_LENGTH) return
    const history = messages.filter(message => !message.urgent).map(({ role, text: content }) => ({ role, text: content }))
    setMessages(current => [...current, { role: 'user', text, urgent }])
    setDraft('')
    setError(null)
    // Las consultas urgentes se responden aquí y nunca se envían a la IA.
    if (mode === 'ai' && !urgent) askAI({ message: text, history })
    else addLocalAnswer(text)
  }

  function useLocalFallback() {
    cancelRequest()
    setBusy(false)
    setMode('local')
    setError(null)
    setNotice('Usas la guía local. Las consultas nuevas se procesan en tu navegador.')
    if (attemptRef.current) addLocalAnswer(attemptRef.current.message)
    attemptRef.current = null
  }

  return <>
    <button ref={launcherRef} type="button" className="assistant-launcher" aria-haspopup="dialog" aria-expanded={open} aria-controls="puntoax-assistant"
      onClick={() => { openerRef.current = document.activeElement; setOpen(true) }}>
      <ChatIcon /><span>¿Te orientamos?</span><span className="assistant-launcher-dot" aria-hidden="true" />
    </button>
    <dialog ref={dialogRef} id="puntoax-assistant" className="assistant-dialog" aria-labelledby="assistant-title" aria-describedby="assistant-description"
      onCancel={event => { event.preventDefault(); closeChat() }} onClick={event => { if (event.target === event.currentTarget) closeChat() }}>
      <div className="assistant-panel">
        <header className="assistant-header">
          <span className="assistant-avatar"><ChatIcon /></span>
          <div><h2 id="assistant-title">Tu guía PuntOax</h2><p><span aria-hidden="true" />{mode === 'ai' ? 'IA activada · OpenAI' : 'Guía local · sin IA'}</p></div>
          <button type="button" className="assistant-close" onClick={closeChat} aria-label="Cerrar asistente"><ChatIcon type="close" /></button>
        </header>
        <div ref={scrollRef} className="assistant-conversation">
        <div className="assistant-mode">
          <p id="assistant-description">Te ayudamos a encontrar puntos y entender sus requisitos. Sin orientación médica.</p>
          {mode === 'local' ? <>
            <p className="assistant-privacy">La guía local funciona en tu navegador. Al activar IA, tus consultas nuevas se envían a OpenAI. Evita datos personales o de salud.</p>
            <button type="button" className="assistant-ai-toggle" onClick={() => { resetConversation('ai'); setNotice('IA activada. Iniciamos una conversación nueva; no enviamos tus mensajes anteriores. Cada respuesta indica el origen del catálogo consultado.'); }}>Activar IA <span aria-hidden="true">✦</span></button>
          </> : <>
            <p className="assistant-privacy">La IA consulta el directorio; no comprueba la disponibilidad en el centro. Tus consultas se envían a OpenAI. Evita datos personales o de salud.</p>
            <button type="button" className="assistant-ai-toggle" onClick={useLocalFallback}>Cambiar a guía local</button>
          </>}
        </div>
        <div className="assistant-messages">
          {notice && <p className="assistant-notice" role="status">{notice}</p>}
          {!messages.length && <div className="assistant-welcome">
            <span className="assistant-spark" aria-hidden="true">✦</span>
            <h3>Un buen lugar<br />para empezar.</h3>
            <p>Cuéntame qué municipio o servicio buscas. Vamos paso a paso.</p>
            <div className="assistant-suggestions">{ASSISTANT_SUGGESTIONS.map(suggestion => <button type="button" key={suggestion} disabled={pointsLoading} onClick={() => sendMessage(suggestion)}>{suggestion}<span aria-hidden="true">↗</span></button>)}</div>
          </div>}
          <div role="log" aria-label="Conversación con PuntOax" aria-live="polite" aria-relevant="additions" className="assistant-message-list">
            {messages.map((message, index) => <article key={index} className={`assistant-message is-${message.role}`}>
              <span className="assistant-message-author">{message.role === 'user' ? 'Tú' : message.mode === 'ai' ? 'Asistente IA' : 'Guía local'}</span>
              <p>{message.text}</p>
              {Boolean(message.contacts?.length) && <ul className="assistant-contacts" aria-label="Teléfonos de ayuda">{message.contacts.map(id => URGENT_CONTACTS[id]).filter(Boolean).map(contact => <li key={contact.href}>
                <a href={contact.href}><strong>Llamar al {contact.label}</strong><span>{contact.detail}</span></a>
              </li>)}</ul>}
              {Boolean(message.references?.length) && <ul className="assistant-sources" aria-label="Fuentes">{message.references.map(item => <li key={item.url}>
                <a href={safeSourceUrl(item.url)} target="_blank" rel="noreferrer">{item.name}<span className="sr-only"> (abre otra pestaña)</span><span aria-hidden="true">↗</span></a>
              </li>)}</ul>}
              {Boolean(message.sources?.length) && <ul className="assistant-sources">{message.sources.map(item => <li key={item.id}>
                <a href={`${basePath}/mapa?punto=${encodeURIComponent(item.id)}`}>{item.name}<span aria-hidden="true">↗</span></a>
                <small>{item.verification ? `Revisión registrada: ${item.verification}.` : 'Sin fecha de revisión registrada.'}{item.verificationStatus === 'stale' && ' Requiere actualización.'}</small>
                {safeSourceUrl(item.sourceUrl) && <a className="assistant-official-source" href={safeSourceUrl(item.sourceUrl)} target="_blank" rel="noreferrer">Fuente de la institución <span className="sr-only">(abre otra pestaña)</span><span aria-hidden="true">↗</span></a>}
              </li>)}</ul>}
              {message.navigation === 'mapa' && <a className="assistant-map-link" href={`${basePath}/mapa`}>Abrir el directorio <span aria-hidden="true">→</span></a>}
              {message.notice && <small className="assistant-data-note">{message.notice}</small>}
            </article>)}
          </div>
          {busy && <p className="assistant-typing" role="status"><span aria-hidden="true">● ● ●</span> Consultando el directorio…</p>}
          {error && <div className="assistant-error" role="alert"><p>{error}</p><div>
            {attemptRef.current && <button type="button" onClick={() => askAI(attemptRef.current)} disabled={busy}>Reintentar</button>}
            <button type="button" onClick={useLocalFallback}>Usar guía local</button>
          </div></div>}
        </div>
        </div>
        <div className="assistant-compose">
          <form onSubmit={event => { event.preventDefault(); sendMessage() }}>
            <label className="sr-only" htmlFor="assistant-question">Tu consulta al asistente</label>
            <textarea ref={inputRef} id="assistant-question" rows="2" maxLength={MAX_MESSAGE_LENGTH} value={draft} disabled={busy}
              onChange={event => setDraft(event.target.value)} placeholder={pointsLoading ? 'Cargando directorio…' : 'Ej. ¿Hay puntos gratuitos en el Istmo?'}
              onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); sendMessage() } }} />
            <button type="submit" className="assistant-send" disabled={busy || !draft.trim() || (pointsLoading && !isUrgentRequest(draft))} aria-label="Enviar consulta"><ChatIcon type="send" /></button>
          </form>
          <div className="assistant-compose-meta"><span>{mode === 'local' ? 'Guía local' : 'IA con catálogo del servidor'}{mode === 'local' && source === 'reference' ? ' · copia de referencia' : ''}</span><button type="button" onClick={() => resetConversation()} disabled={!messages.length && !draft}>Borrar conversación</button></div>
          <p className="assistant-session-note">No guardamos este chat en tu dispositivo. Al salir de la página, se borra.</p>
        </div>
      </div>
    </dialog>
  </>
}
