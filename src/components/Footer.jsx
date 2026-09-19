import { Brand } from './Header.jsx'
import Icon from './Icon.jsx'

const baseUrl = import.meta.env.BASE_URL

export default function Footer() {
  return <footer className="px-footer">
    <div className="px-container px-footer-main">
      <div className="px-footer-brand"><Brand inverse /><p>Información que acerca.<br />Un directorio para encontrar tu próximo punto.</p></div>
      <div><h2>Encuentra tu punto</h2><a href={`${baseUrl}mapa`}>Explorar el directorio <Icon name="arrow" size={15} /></a><a href={`${baseUrl}guia`}>Cómo usar PuntOax</a><a href={`${baseUrl}investigacion`}>Investigación territorial</a></div>
      <div><h2>Conoce el proyecto</h2><a href={`${baseUrl}guia#datos`}>Sobre nuestros datos</a><a href={`${baseUrl}guia#privacidad`}>Privacidad y preferencias</a><a href={`${baseUrl}admin`}>Acceso administrativo</a></div>
    </div>
    <div className="px-container px-footer-bottom"><span>© {new Date().getFullYear()} PuntOax · Hecho para Oaxaca.</span><span>Un directorio informativo. Confirma los datos antes de acudir.</span></div>
  </footer>
}
