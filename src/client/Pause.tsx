import { useEffect, useState } from 'react'
import type { Moi } from './api.ts'
import { Ecouter } from './Conversation.tsx'
import { Visage } from './dessins.tsx'
import { TexteSyl } from './ui.tsx'

/** Temps d'écran fini : cet écran reste affiché jusqu'à l'heure de reprise, puis l'appli se rouvre toute seule. */
export function Pause({ moi, entrer }: { moi: Extract<Moi, { role: 'enfant' }>; entrer: () => void }) {
  const [fin] = useState(() => Math.round((Date.now() + moi.reste) / 60_000) * 60_000), [t, setT] = useState(Date.now())
  useEffect(() => { const f = () => { setT(Date.now()); if (Date.now() >= fin) entrer() }, i = window.setInterval(f, 5000); document.addEventListener('visibilitychange', f); return () => { clearInterval(i); document.removeEventListener('visibilitychange', f) } }, [fin])
  // Un parent a pu arrêter la pause : on redemande de temps en temps
  useEffect(() => { const i = window.setInterval(() => { if (!document.hidden) entrer() }, 30_000); return () => clearInterval(i) }, [])
  const d = new Date(fin), demain = d.toDateString() !== new Date(t).toDateString(), m = Math.max(1, Math.ceil((fin - t) / 60_000)), h = Math.floor(m / 60)
  const heure = `${d.getHours()} heures${d.getMinutes() ? ' ' + d.getMinutes() : ''}`, phrase = `C'est la pause. Tu pourras revenir ${demain ? 'demain ' : ''}à ${heure}.`
  return (
    <div className="seuil pause"><div className="carte centre">
      <Visage n={moi.avatar} taille="g" /><h1 className="moyen">À tout à l'heure, {moi.prenom} !</h1>
      <p className="lec"><TexteSyl t={phrase} cle="pause" /></p><Ecouter t={phrase} cle="pause" />
      <p className="reprise">{d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}<small>{demain ? 'demain' : h ? `dans ${h} h ${String(m % 60).padStart(2, '0')}` : `dans ${m} minute${m > 1 ? 's' : ''}`}</small></p>
    </div></div>
  )
}
