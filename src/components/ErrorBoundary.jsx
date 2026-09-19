import { Component } from 'react'
export default class ErrorBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (this.state.failed) return <main className="admin-status-page"><section className="admin-login-card"><h1>No pudimos abrir esta vista</h1><p>Recarga la página para volver a intentarlo o regresa al inicio.</p><button className="exp-button" onClick={() => window.location.reload()}>Volver a intentar</button> <a href={import.meta.env.BASE_URL}>Ir al inicio</a></section></main>
    return this.props.children
  }
}
