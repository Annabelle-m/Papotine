import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/nunito/index.css'
import '@fontsource/andika/400.css'
import '@fontsource/andika/700.css'
import './style.css'
import { App } from './App.tsx'
import { enregistrerSW } from './notifications.ts'

// Clavier ouvert sur iPhone et iPad : l'appli se réduit à la partie visible, la zone d'écriture reste à l'écran
const vv = window.visualViewport
if (vv) {
  const ajuster = () => { if (vv.scale > 1.01) return; document.documentElement.style.setProperty('--h', `${Math.round(vv.height)}px`); if (vv.offsetTop) scrollTo(0, 0) }
  vv.addEventListener('resize', ajuster); vv.addEventListener('scroll', ajuster); ajuster()
}
enregistrerSW()
createRoot(document.getElementById('racine')!).render(<StrictMode><App /></StrictMode>)
