import { normalize } from './directory.js'

// Textos fijos y revisables. Nunca los redacta el modelo. Fuentes consultadas el 29/12/2026.
export const URGENT_CONTACTS = {
  911: { label: '911', detail: 'Emergencias', href: 'tel:911' },
  '079': { label: '079, opción 1', detail: 'Línea de las Mujeres · violencia · gratuita, 24 horas', href: 'tel:079' },
  vida: { label: '800 911 2000', detail: 'Línea de la Vida · crisis emocional · gratuita, 24 horas', href: 'tel:8009112000' },
}

const references = {
  norma: { name: 'NOM-046: atención de la violencia sexual', url: 'https://sidof.segob.gob.mx/notas/docFuente/5087256' },
  salud: { name: 'Secretaría de Salud: qué hacer ante una violación', url: 'https://www.gob.mx/cms/uploads/attachment/file/267971/DipticoVIOLACION.pdf' },
  mujeres: { name: 'Secretaría de las Mujeres: línea 079', url: 'https://www.gob.mx/mujeres/prensa/si-vives-violencia-de-genero-no-estas-sola-llama-a-la-linea-de-las-mujeres-079-opcion-1-y-recibe-acompanamiento-integral' },
  imss: { name: 'IMSS: PEP en las primeras 72 horas', url: 'https://www.imss.gob.mx/sites/all/statics/i2f_news/IMSS.%20Boleti%CC%81n%20545.pdf' },
  cdc: { name: 'CDC: prevenir el VIH con la PEP', url: 'https://www.cdc.gov/hiv/es/prevention/como-prevenir-el-vih-con-el-uso-de-pep.html' },
  vida: { name: 'CONASAMA: Línea de la Vida', url: 'https://www.gob.mx/conasama/articulos/linea-de-la-vida-800-911-2000' },
}

const topics = {
  crisis: {
    text: 'Siento que estés pasando por esto. No tienes que enfrentarlo a solas. Si tú u otra persona puede hacerse daño ahora, llama al 911 o acude a urgencias. Si puedes, pide a alguien de confianza que se quede contigo.\n\nTambién puedes llamar a la Línea de la Vida: 800 911 2000. Es gratuita y atiende las 24 horas, todos los días.',
    contacts: ['911', 'vida'],
    references: ['vida'],
  },
  violence: {
    text: 'Siento mucho lo que pasó. Una agresión sexual nunca es culpa de quien la vive.\n\nEs una urgencia médica: acude ahora a urgencias o a la unidad de salud más cercana, de ser posible en las primeras 72 horas. Ahí pueden atender lesiones, valorar medicamentos para prevenir el VIH y otras ITS, y ofrecer anticoncepción de emergencia hasta 120 horas después.\n\nSi ya pasó más tiempo, también puedes pedir atención médica y psicológica. Denunciar es tu decisión.\n\nSi hay peligro ahora, llama al 911.',
    contacts: ['911', '079'],
    references: ['norma', 'salud', 'mujeres'],
  },
  exposure: {
    text: 'Esto puede ser urgente. Si pudo haber una exposición al VIH en las últimas 72 horas, acude ahora a urgencias o a la unidad de salud más cercana y pregunta por la PEP (profilaxis posexposición). Cuanto antes se inicie, mejor; el personal de salud valora si la necesitas.\n\nNo esperes a visitar un punto de detección: este directorio es de pruebas y no tenemos confirmado qué centros entregan PEP.\n\nSi puede haber riesgo de embarazo, pregunta también por la anticoncepción de emergencia lo antes posible; la Secretaría de Salud señala un límite de 120 horas.\n\nSi ya pasaron las 72 horas, consulta de todos modos para que te orienten sobre las pruebas. Si ocurrió sin tu consentimiento, es una urgencia médica: también puedes llamar al 911 o al 079, opción 1.',
    contacts: ['911', '079'],
    references: ['imss', 'cdc', 'salud'],
  },
}

export const URGENT_NOTICE = 'Información general con fuentes oficiales. PuntOax no es un servicio de emergencia ni sustituye la atención de personal de salud.'

const condom = '(?:condon|preservativo)'
const patterns = {
  crisis: [
    /\bsuicid/,
    /\b(?:matarme|quitarme la vida|acabar con mi vida|hacerme dano|lastimarme)\b/,
    /\b(?:quiero|quisiera|prefiero|ganas de) (?:morir(?:me)?|estar muert[oa])\b/,
    /\bme (?:quiero|quisiera|voy a) (?:morir|matar)\b/,
    /\b(?:no|ya no) quiero (?:seguir )?(?:vivir|viviendo)\b/,
  ],
  violence: [
    /\b(?:me|nos|la|lo|las|los|le) (?:violaron|violo|han violado|ha violado|habian violado)\b/,
    /\b(?:intentaron|intento|trataron de|quisieron|quiso) violar(?:me|nos|la|lo)?\b/,
    /\b(?:fui|fue|fuimos|he sido|ha sido) (?:violad[oa]s?|abusad[oa]s?)\b/,
    /\bviolaron a (?:mi|una|un)\b/,
    /\b(?:sufri|sufrio|vivi|hubo|tras|despues de|por|en caso de) (?:una |la )?violacion\b(?! de)/,
    /\bviolacion sexual\b/,
    /\b(?:abuso|abusaron|abusan) (?:sexualmente )?de (?:mi|nosotr[oa]s)\b/,
    /\b(?:abuso|agresion|violencia|ataque) sexual\b/,
    /\b(?:agredi\w*|atac\w*|abus\w*) sexualmente\b/,
    /\bme (?:forzo|forzaron|obligo|obligaron) a (?:tener|hacer|coger)\b/,
    /\bsin mi (?:consentimiento|permiso)\b/,
  ],
  exposure: [
    /\bpep\b/,
    /\bpos?t? ?-?exposicion\b/,
    new RegExp(`\\b(?:rompi|rompe|romper|trono|revento|zafo|salio|quito|quitaron|resbalo)\\w*\\b.{0,30}\\b${condom}\\b`),
    new RegExp(`\\b${condom}\\b.{0,20}\\b(?:rompi|rompe|roto|trono|revento|zafo|salio|quito|resbalo)`),
    new RegExp(`\\bsin (?:usar |el |un )?(?:${condom}|proteccion)\\b`),
    new RegExp(`\\bno (?:me |nos |se )?(?:use|usamos|uso|puse|puso|pusimos|traia|teniamos|habia) (?:el |un )?(?:${condom}|proteccion)\\b`),
    /\b(?:sin cuidar(?:me|nos)|no nos cuidamos|no me cuide)\b/,
    /\brelacion(?:es)? (?:sexual(?:es)? )?de riesgo\b/,
    /\b(?:expuse|expuest[oa]|exposicion) al? (?:vih|virus)\b/,
    /\b(?:sexo|relaciones|acoste|estuve) .{0,20}(?:con|tiene|tenia) vih\b/,
    /\b(?:pinche|pico|piquete|pinchazo)\b.{0,25}\b(?:aguja|jeringa)\b/,
    /\b(?:aguja|jeringa)s? (?:usada|infectada|contaminada|compartida)s?\b/,
    /\b(?:pastilla|pildora)s? (?:del dia (?:siguiente|despues)|de emergencia)\b/,
    /\banticoncep\w* de emergencia\b/,
  ],
}

function urgentTopics(message) {
  const text = normalize(message).replace(/\s+/g, ' ')
  const found = Object.keys(patterns).filter(topic => patterns[topic].some(pattern => pattern.test(text)))
  // La respuesta a una agresión ya incluye la prevención del VIH y del embarazo.
  return found.includes('violence') ? found.filter(topic => topic !== 'exposure') : found
}

export function isUrgentRequest(message) {
  return urgentTopics(message).length > 0
}

export function buildUrgentReply(message) {
  const found = urgentTopics(message).map(topic => topics[topic])
  if (!found.length) return null
  const unique = key => [...new Set(found.flatMap(topic => topic[key]))]
  return {
    mode: 'local', urgent: true, sources: [], notice: URGENT_NOTICE,
    text: found.map(topic => topic.text).join('\n\n'),
    contacts: unique('contacts'),
    references: unique('references').map(id => references[id]),
  }
}
