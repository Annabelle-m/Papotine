import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/nunito/index.css'
import '@fontsource/andika/400.css'
import '@fontsource/andika/700.css'
import './style.css'
import { App } from './App.tsx'
import { preparerInstallation } from './Installer.tsx'
import { surveillerMaj } from './maj.ts'
import { appliquerTheme } from './theme.ts'
import { enregistrerSW } from './notifications.ts'

// Clavier ouvert sur iPhone et iPad : l'appli se réduit à la partie visible, la zone d'écriture reste à l'écran
const vv = window.visualViewport
if (vv) {
  const ajuster = () => {
    if (vv.scale > 1.01) return
    document.documentElement.style.setProperty('--h', `${Math.round(vv.height)}px`)
    // Clavier ouvert et peu de place : on ne garde que ce qui sert à écrire (voir « clavier » dans style.css)
    document.documentElement.classList.toggle('clavier', document.activeElement?.matches('.cp textarea') === true && vv.height < 480 && navigator.maxTouchPoints > 0)
    if (vv.offsetTop) scrollTo(0, 0)
  }
  vv.addEventListener('resize', ajuster); vv.addEventListener('scroll', ajuster); ajuster()
  document.addEventListener('focusin', ajuster); document.addEventListener('focusout', () => setTimeout(ajuster, 60))
}
preparerInstallation()
enregistrerSW()
surveillerMaj()
appliquerTheme()
createRoot(document.getElementById('racine')!).render(<StrictMode><App /></StrictMode>)
