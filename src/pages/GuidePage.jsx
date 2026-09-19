import { useState } from 'react'
import Header from '../components/Header.jsx'
import Footer from '../components/Footer.jsx'
import Icon from '../components/Icon.jsx'

const baseUrl = import.meta.env.BASE_URL
const checklist = [
  'Revisé la dirección y si la ubicación es aproximada.',
  'Consulté el horario y un medio de contacto disponible.',
  'Confirmé directamente los servicios, costos y requisitos.',
  'Guardé el punto o abrí una ruta para planear mi traslado.',
]
const guideCards = [
  { icon: 'search', title: 'Busca a tu manera', text: 'Escribe un municipio, una institución o el nombre de un punto. Puedes combinar la búsqueda con los filtros del directorio.', link: 'Ir al buscador', href: 'mapa' },
  { icon: 'map', title: 'Explora mapa y lista', text: 'Cada tarjeta y marcador representan un registro. Selecciona un punto para revisar su dirección y la información disponible.', link: 'Explorar puntos', href: 'mapa' },
  { icon: 'heart', title: 'Arma tu selección', text: 'Usa el corazón para guardar puntos en este navegador. Añádelos al comparador para ver sus datos uno al lado del otro.', link: 'Ver mis favoritos', href: 'mapa?favoritos=1' },
  { icon: 'location', title: 'Ubica opciones cercanas', text: 'Si decides compartir tu ubicación, ordena por distancia. La distancia es una aproximación en línea recta; no es un tiempo de traslado.', link: 'Abrir el mapa', href: 'mapa' },
]

export default function GuidePage() {
  const [checked, setChecked] = useState([])
  const [clearStatus, setClearStatus] = useState('')
  function clearFavorites() {
    try {
      localStorage.removeItem('puntoax:favorites:v1')
      window.dispatchEvent(new Event('puntoax:clear-favorites'))
      setClearStatus('Tus favoritos de este navegador se han borrado.')
    } catch {
      setClearStatus('El navegador no permitió borrar los favoritos. Revisa sus permisos de almacenamiento.')
    }
  }
  return <div className="px-page">
    <Header active="guia" />
    <main id="contenido">
      <section className="px-guide-hero px-container"><p className="px-eyebrow">LA GUÍA PUNTOAX</p><h1>Un poco de claridad.<br /><em>Un mejor siguiente paso.</em></h1><p>Todo lo que necesitas para explorar el directorio, conocer tus opciones y preparar tu visita con información.</p><nav className="px-guide-anchors" aria-label="Secciones de la guía"><a href="#explorar">Cómo explorar <Icon name="arrow" size={15} /></a><a href="#prepara">Antes de ir <Icon name="arrow" size={15} /></a><a href="#datos">Nuestros datos <Icon name="arrow" size={15} /></a><a href="#privacidad">Tu privacidad <Icon name="arrow" size={15} /></a></nav></section>

      <section className="px-section px-container" id="explorar" aria-labelledby="px-guide-explore"><div className="px-section-heading"><div><p className="px-eyebrow">HAZLO A TU RITMO</p><h2 id="px-guide-explore">Encuentra lo que necesitas.</h2></div><span className="px-guide-badge"><Icon name="check" size={17} /> Sin registro ni cuenta</span></div><div className="px-guide-card-grid">{guideCards.map((card) => <article className="px-guide-card" key={card.title}><span className="px-icon-tile"><Icon name={card.icon} size={24} /></span><h3>{card.title}</h3><p>{card.text}</p><a className="px-text-link" href={`${baseUrl}${card.href}`}>{card.link}<Icon name="arrow" size={16} /></a></article>)}</div></section>

      <section className="px-container px-guide-check-wrap" id="prepara" aria-labelledby="px-checklist-title"><div className="px-guide-check"><div><p className="px-eyebrow">ANTES DE SALIR</p><h2 id="px-checklist-title">Pequeños detalles.<br />Una visita mejor preparada.</h2><p>Usa esta lista como recordatorio. Las marcas se mantienen mientras sigas en esta página.</p><span className="px-check-progress" aria-live="polite">{checked.length} de {checklist.length} pasos revisados {checked.length === checklist.length && <Icon name="check" size={17} />}</span></div><div className="px-checklist">{checklist.map((item, index) => <label key={item} className={checked.includes(index) ? 'is-checked' : ''}><input type="checkbox" checked={checked.includes(index)} onChange={(event) => setChecked(event.target.checked ? [...checked, index] : checked.filter((value) => value !== index))} /><span>{item}</span></label>)}</div></div></section>

      <section className="px-section px-container px-guide-data" id="datos" aria-labelledby="px-data-title"><div><p className="px-eyebrow">CONTEXTO, NO SUPOSICIONES</p><h2 id="px-data-title">Lee los datos<br />con claridad.</h2><p>PuntOax es un directorio informativo en actualización. Cada ficha es un punto de partida para consultar y confirmar.</p><a href={`${baseUrl}investigacion`} className="px-text-link">Conocer la investigación <Icon name="arrow" size={17} /></a></div><div className="px-faq-list"><details open><summary>¿Qué significa “ubicación aproximada”?<span aria-hidden="true">+</span></summary><p>El marcador puede indicar una zona de referencia en lugar de la entrada exacta del establecimiento. Usa la dirección y confirma cómo llegar antes de trasladarte.</p></details><details><summary>¿Un dato vacío significa que no hay servicio?<span aria-hidden="true">+</span></summary><p>No. Significa que ese dato no está registrado en el directorio. La ausencia de información sobre un costo, prueba, horario o requisito no confirma que el servicio no exista o que sea gratuito.</p></details><details><summary>¿Qué pasa cuando no hay conexión con la base de datos?<span aria-hidden="true">+</span></summary><p>Cuando está disponible, PuntOax muestra una copia local de referencia e indica que no se pudo cargar la fuente remota. La copia puede diferir de la información más reciente; confirma los detalles con el punto.</p></details><details><summary>¿El directorio incluye todos los servicios de Oaxaca?<span aria-hidden="true">+</span></summary><p>No. Los registros y las cifras describen únicamente la información disponible en PuntOax. No constituyen un censo ni una evaluación de la calidad de los establecimientos.</p></details><details><summary>¿Cómo consulto la fuente de una ficha?<span aria-hidden="true">+</span></summary><p>Abre el detalle del punto y busca el enlace de referencia cuando exista. Los horarios, requisitos y servicios pueden cambiar; el contacto directo con el establecimiento sigue siendo importante.</p></details></div></section>

      <section className="px-guide-privacy-section" id="privacidad" aria-labelledby="px-privacy-title"><div className="px-section px-container"><div className="px-section-heading"><div><p className="px-eyebrow">TÚ TIENES EL CONTROL</p><h2 id="px-privacy-title">Tu privacidad también cuenta.</h2></div><span className="px-privacy-symbol"><Icon name="shield" size={34} /></span></div><div className="px-privacy-grid"><article><h3>Favoritos en tu navegador</h3><p>Solo guardamos los identificadores de los puntos que marcas como favoritos en el almacenamiento de este navegador. No necesitas una cuenta y no se sincronizan entre dispositivos.</p><button type="button" className="px-text-link px-text-button" onClick={clearFavorites}><Icon name="trash" size={16} /> Borrar mis favoritos</button><p className="px-storage-status" role="status">{clearStatus}</p></article><article><h3>Ubicación opcional</h3><p>Tu ubicación se solicita solo al pulsar el botón correspondiente. Se usa en memoria para calcular distancias; PuntOax no la guarda en tus favoritos ni la envía automáticamente al asistente.</p></article><article><h3>Conversaciones conscientes</h3><p>El asistente puede ayudarte con la información del directorio. Si activas una conexión de IA, se indica antes que tus mensajes se enviarán al proveedor configurado. La conversación no se conserva al recargar la página.</p></article></div><p className="px-privacy-footnote">El mapa y los enlaces de rutas pueden usar servicios externos. Al abrirlos, también aplican las condiciones de esos servicios.</p></div></section>

      <section className="px-section px-container px-guide-help"><span className="px-icon-tile"><Icon name="sparkles" size={28} /></span><h2>Una pregunta también<br />es un buen comienzo.</h2><p>El asistente puede ayudarte a navegar y encontrar información del directorio.</p><button className="px-button px-button-dark" type="button" onClick={() => window.dispatchEvent(new Event('puntoax:open-assistant'))}>Abrir asistente <Icon name="chat" size={19} /></button><span className="px-fine-print">No realiza diagnósticos ni sustituye la atención profesional.</span></section>
    </main><Footer />
  </div>
}
