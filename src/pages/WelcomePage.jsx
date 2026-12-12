import { useMemo } from 'react'
import Header from '../components/Header.jsx'
import Footer from '../components/Footer.jsx'
import Icon from '../components/Icon.jsx'
import { usePoints } from '../context/PointsContext.jsx'

const baseUrl = import.meta.env.BASE_URL
const steps = [
  { icon: 'search', title: 'Encuentra tu punto', text: 'Busca por municipio, institución o nombre. Filtra las opciones y explora el mapa a tu ritmo.' },
  { icon: 'compare', title: 'Conoce tus opciones', text: 'Consulta direcciones, horarios y los servicios registrados. Guarda tus favoritos para volver a ellos.' },
  { icon: 'location', title: 'Prepara tu visita', text: 'Confirma la información con el establecimiento y abre la ruta cuando estés listo para acudir.' },
]
const faqs = [
  ['¿Qué puedo encontrar en PuntOax?', 'Un directorio de puntos de detección de ITS en Oaxaca. Puedes explorar su ubicación y consultar la información disponible de cada establecimiento, como horarios, contacto y requisitos.'],
  ['¿Necesito una cuenta para usar el directorio?', 'No. Puedes buscar, explorar el mapa, comparar puntos y guardar favoritos en este navegador sin crear una cuenta.'],
  ['¿Tengo que compartir mi ubicación?', 'No. Puedes buscar por municipio o región. Si eliges usar tu ubicación, el directorio la utiliza para calcular distancias aproximadas durante tu visita a la página.'],
  ['¿Los horarios y servicios están confirmados?', 'El directorio reúne información de referencia que puede cambiar. Revisa la fuente de cada punto cuando esté disponible y confirma horarios, servicios y requisitos directamente antes de acudir.'],
]

function MapArtwork() {
  return <div className="px-hero-art" aria-label="Ilustración abstracta de un mapa y puntos conectados; no representa ubicaciones reales" role="img">
    <div className="px-art-top"><span><i /> EXPLORA. CONOCE. DECIDE.</span><span>OAX / MX</span></div>
    <svg className="px-art-map" viewBox="0 0 560 510" aria-hidden="true">
      <defs>
        <pattern id="px-grid" width="34" height="34" patternUnits="userSpaceOnUse"><path d="M34 0H0V34" fill="none" stroke="#dce0ce" strokeWidth=".6" /></pattern>
        <clipPath id="px-art-clip"><rect width="560" height="510" rx="24" /></clipPath>
      </defs>
      <g clipPath="url(#px-art-clip)">
        <rect width="560" height="510" fill="var(--art-background, #e9eddf)" />
        <rect width="560" height="510" fill="url(#px-grid)" />
        <path d="M-35 189c115-160 152 2 259-35S345-44 521 27s100 315-13 393-294-67-450 37-103-162-93-268Z" fill="var(--art-land, #dce3d0)" />
        <g fill="none" stroke="var(--art-contour, #cbd5bc)" strokeWidth="1.4">
          <path d="M-34 169C81 20 149 122 227 130S327-17 485 24s168 338 31 419-263-52-434 31" />
          <path d="M-13 180C90 47 151 146 237 150S326 8 479 46s143 300 23 377-244-49-409 34" />
          <path d="M8 195C98 72 152 169 244 170S326 32 469 67s121 265 20 337-233-41-391 37" />
          <path d="M31 204C105 99 155 190 251 190S328 58 460 89s99 233 13 296-218-33-368 40" />
          <path d="M51 217C117 129 159 216 259 209S335 84 449 112s79 200 10 254-202-24-344 35" />
          <path d="M72 231C126 155 164 238 267 230S340 111 439 135s60 167 6 211-189-15-317 34" />
        </g>
        <path d="M-20 396 125 328l112 43 58-151 108 21 52-121L594 55" fill="none" stroke="var(--art-road, #faf8f3)" strokeWidth="21" strokeLinejoin="round" />
        <path d="m93-28 66 185 119 49 45 203 195 40" fill="none" stroke="var(--art-road, #faf8f3)" strokeWidth="14" strokeLinejoin="round" />
        <path d="M-20 396 125 328l112 43 58-151 108 21 52-121L594 55" fill="none" stroke="#d4d7c9" strokeWidth="1.2" strokeDasharray="3 5" />
        <path d="m125 328 112 43 58-151 108 21 52-121" fill="none" stroke="var(--art-ink, #163e37)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="m125 328 112 43 58-151 108 21 52-121" fill="none" stroke="#d9ed92" strokeWidth="2" strokeDasharray="1 8" strokeLinecap="round" />
        <circle cx="295" cy="220" r="43" fill="#163e37" opacity=".06" /><circle cx="295" cy="220" r="29" fill="#163e37" opacity=".1" />
        <g fill="#fff" stroke="#163e37" strokeWidth="3"><circle cx="125" cy="328" r="8" /><circle cx="403" cy="241" r="8" /><circle cx="455" cy="120" r="8" /></g>
        <g transform="translate(270 164)"><path d="M25 0A25 25 0 0 0 0 25c0 20 25 42 25 42s25-22 25-42A25 25 0 0 0 25 0Z" fill="#163e37" /><circle cx="25" cy="25" r="9" fill="#d9ed92" /></g>
        <g transform="translate(79 112)" stroke="var(--art-muted, #8a9d76)" strokeWidth="2" fill="none"><path d="M0 18h31M6 12l9-14 9 14M15-2v26" /></g>
        <g transform="translate(374 379)" stroke="var(--art-muted, #8a9d76)" strokeWidth="2" fill="none"><path d="M0 18h31M6 12l9-14 9 14M15-2v26" /></g>
        <g transform="translate(47 416)" fill="#8a9d76"><circle cx="0" cy="0" r="3" /><circle cx="12" cy="8" r="3" /><circle cx="1" cy="15" r="3" /></g>
        <text x="59" y="263" fontFamily="system-ui, sans-serif" fontSize="10" letterSpacing="3" fill="#839071">O A X A C A</text>
      </g>
    </svg>
    <div className="px-art-note"><span className="px-art-note-icon"><Icon name="heart" size={21} /></span><div><small>El siguiente paso es tuyo</small><strong>Encuentra un lugar para ti.</strong></div><span className="px-art-arrow"><Icon name="arrow" size={19} /></span></div>
    <div className="px-art-bottom"><span><Icon name="shield" size={15} /> Tu ubicación, tú decides.</span><span>Mapa ilustrativo</span></div>
    <div className="px-art-sticker"><Icon name="sparkles" size={22} /><span>Más cerca.<br /><strong>Más claro.</strong></span></div>
  </div>
}

export default function WelcomePage() {
  const { points = [], loading, notice } = usePoints()
  const regions = useMemo(() => {
    const counts = new Map()
    points.forEach((point) => { if (point.region) counts.set(point.region, (counts.get(point.region) || 0) + 1) })
    return [...counts].sort((a, b) => b[1] - a[1])
  }, [points])
  const municipalities = new Set(points.filter((point) => point.tipo === 'fijo').map((point) => point.municipio).filter(Boolean)).size

  return <div className="px-page">
    <Header active="inicio" />
    <main id="contenido">
      <section className="px-hero px-container" aria-labelledby="px-hero-title">
        <div className="px-hero-copy">
          <p className="px-eyebrow"><span className="px-status-dot" /> INFORMACIÓN QUE TE ACERCA</p>
          <h1 id="px-hero-title">Tu bienestar<br />empieza con<br /><em>un punto.</em><span className="px-title-star" aria-hidden="true">✳</span></h1>
          <p className="px-hero-description">Encuentra puntos de detección de ITS en Oaxaca. Explora tus opciones, conoce los detalles y da tu siguiente paso con más información.</p>
          <form action={`${baseUrl}mapa`} method="get" className="px-home-search" role="search">
            <Icon name="search" size={20} />
            <label className="sr-only" htmlFor="px-home-query">Busca un municipio o un punto</label>
            <input id="px-home-query" name="q" type="search" placeholder="¿En qué municipio estás?" autoComplete="off" maxLength={200} />
            <button type="submit" aria-label="Buscar puntos en el mapa"><span>Buscar</span><Icon name="arrow" size={18} /></button>
          </form>
          <div className="px-hero-links"><a href={`${baseUrl}mapa`}>Explorar todo el mapa <Icon name="arrow" size={16} /></a><span>Sin cuenta. A tu ritmo.</span></div>
        </div>
        <MapArtwork />
      </section>

      <section className="px-proof px-container" aria-label="El directorio en cifras">
        <div className="px-proof-label"><Icon name="location" size={22} /><span>Un territorio.<br /><strong>Más posibilidades.</strong></span></div>
        <dl><div><dt>{loading ? '—' : points.length}</dt><dd>puntos en el directorio</dd></div><div><dt>{loading ? '—' : regions.length}</dt><dd>zonas con registros</dd></div><div><dt>{loading ? '—' : municipalities}</dt><dd>municipios registrados</dd></div></dl>
        <p>Información para orientarte.<br />Confirma los detalles antes de acudir.</p>
      </section>
      {notice && <p className="px-data-note px-container"><Icon name="info" size={15} /> {notice}</p>}

      <section className="px-section px-container" id="como-funciona" aria-labelledby="px-steps-title">
        <div className="px-section-heading"><div><p className="px-eyebrow">UN PASO A LA VEZ</p><h2 id="px-steps-title">Encontrar información<br />puede ser más sencillo.</h2></div><a className="px-text-link" href={`${baseUrl}guia`}>Conoce la guía <Icon name="arrow" size={18} /></a></div>
        <div className="px-step-grid">{steps.map((step, index) => <article className="px-step-card" key={step.title}><div className="px-step-top"><span className="px-icon-tile"><Icon name={step.icon} size={25} /></span><span className="px-step-number">0{index + 1}</span></div><h3>{step.title}</h3><p>{step.text}</p></article>)}</div>
      </section>

      <section className="px-region-section" aria-labelledby="px-regions-title"><div className="px-container px-section">
        <div className="px-section-heading"><div><p className="px-eyebrow">OAXACA, PUNTO POR PUNTO</p><h2 id="px-regions-title">Comienza por tu región.</h2></div><p className="px-heading-description">Distintos lugares, una misma idea:<br />hacer la información más accesible.</p></div>
        <div className="px-region-grid">{regions.map(([region, count], index) => <a className={`px-region-card px-region-tone-${index % 4}`} href={`${baseUrl}mapa?region=${encodeURIComponent(region)}`} key={region}><div className="px-region-card-top"><span>0{index + 1}</span><Icon name="arrow" size={21} /></div><div><h3>{region}</h3><span>{count} {count === 1 ? 'punto registrado' : 'puntos registrados'}</span></div><svg viewBox="0 0 200 90" fill="none" aria-hidden="true"><path d="M-5 74 41 18l30 31L119 7l80 73M-5 89l46-52 30 31 48-44 80 71M-5 104l46-48 30 31 48-42 80 65" stroke="currentColor" strokeWidth="1.5" /></svg></a>)}</div>
        {!loading && !regions.length && <p>No hay regiones disponibles en este momento. <a href={`${baseUrl}mapa`}>Reintentar en el directorio</a>.</p>}
        <p className="px-region-caption">Zonas según los registros disponibles. El directorio no representa la totalidad de servicios del estado.</p>
      </div></section>

      <section className="px-section px-container px-assistant-feature" aria-labelledby="px-assistant-title">
        <div className="px-assistant-illustration" aria-hidden="true"><div className="px-assistant-orbit"><span><Icon name="sparkles" size={38} /></span></div><div className="px-demo-message">Busco un punto en mi municipio<span>Te ayudo a explorar el directorio <Icon name="arrow" size={15} /></span></div><span className="px-assistant-tag"><span className="px-status-dot" /> ASISTENTE PUNTOAX</span></div>
        <div><p className="px-eyebrow">UNA MANO PARA ENCONTRAR TU CAMINO</p><h2 id="px-assistant-title">Empieza con<br />una conversación.</h2><p>¿No sabes por dónde buscar? Nuestro asistente te ayuda a encontrar opciones en el directorio y entender cómo usar PuntOax.</p><button className="px-button px-button-dark" type="button" onClick={() => window.dispatchEvent(new Event('puntoax:open-assistant'))}><Icon name="sparkles" size={18} /> Conversar con el asistente <Icon name="arrow" size={18} /></button><span className="px-fine-print">Orientación sobre el directorio. No ofrece diagnóstico médico.</span></div>
      </section>

      <section className="px-section px-container px-faq-section" aria-labelledby="px-faq-title"><div><p className="px-eyebrow">TODO UN POCO MÁS CLARO</p><h2 id="px-faq-title">Antes de<br />empezar.</h2><p>Respuestas para explorar<br />con más confianza.</p><a className="px-text-link" href={`${baseUrl}guia`}>Ver la guía completa <Icon name="arrow" size={17} /></a></div><div className="px-faq-list">{faqs.map(([question, answer]) => <details key={question}><summary>{question}<span aria-hidden="true">+</span></summary><p>{answer}</p></details>)}</div></section>

      <section className="px-container px-final-wrap"><div className="px-final-cta"><div><p className="px-eyebrow">LA INFORMACIÓN ESTÁ AQUÍ</p><h2>Tu próximo paso,<br /><em>a tu manera.</em></h2></div><a className="px-button px-button-lime" href={`${baseUrl}mapa`}>Encuentra tu punto <Icon name="arrow" size={20} /></a><span className="px-cta-star" aria-hidden="true">✳</span></div></section>
    </main>
    <Footer />
  </div>
}
