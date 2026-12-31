import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, MemoryRouter } from 'react-router-dom'
import App from './App'
import './index.css'
import { preparerApercu } from './lib/apercu'
import { demarrerAnimations } from './lib/animations'

preparerApercu()
setTimeout(demarrerAnimations, 0)
// Filigrane animé en fond (dessins originaux, voir index.css)
if (!document.getElementById('filigrane')) {
  const f = document.createElement('div'); f.id = 'filigrane'; f.setAttribute('aria-hidden', 'true')
  f.innerHTML = '<div class="haut"></div><div class="scene s1"></div><div class="scene s2"></div><div class="scene s3"></div><div class="scene s4"></div>'
  document.body.prepend(f)
}

// VITE_ROUTER=memory sert uniquement pour l'aperçu intégré (pas d'URL).
const Router = import.meta.env.VITE_ROUTER === 'memory' ? MemoryRouter : BrowserRouter

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Router>
      <App />
    </Router>
  </React.StrictMode>,
)
