// Le raccourci sur l'écran d'accueil : Papotine s'ouvre alors en plein écran, comme une vraie appli.
import { useEffect, useState } from 'react'
import { Feuille, annoncer } from './ui.tsx'

type Invite = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }
let invite: Invite | null = null
const suiveurs = new Set<() => void>()
/** À appeler au démarrage : Android propose l'installation une seule fois, il faut la garder. */
export function preparerInstallation() {
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); invite = e as Invite; suiveurs.forEach((f) => f()) })
  addEventListener('appinstalled', () => { invite = null; suiveurs.forEach((f) => f()) })
}
export const dejaInstallee = () => matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || (navigator as { standalone?: boolean }).standalone === true
const apple = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

export function Installer({ className = 'btn pl' }: { className?: string }) {
  const [aide, setAide] = useState(false), [, relancer] = useState(0)
  useEffect(() => { const f = () => relancer((n) => n + 1); suiveurs.add(f); return () => { suiveurs.delete(f) } }, [])
  if (dejaInstallee()) return null
  const go = async () => { if (!invite) return setAide(true); const i = invite; await i.prompt(); if ((await i.userChoice).outcome === 'accepted') { invite = null; annoncer("Papotine est sur l'écran d'accueil.") } }
  return (
    <>
      <button type="button" className={className} onClick={go}>Mettre Papotine sur l'écran d'accueil</button>
      {aide && <Feuille titre="Ajouter le raccourci" fermer={() => setAide(false)}>
        {apple ? <ol className="etapes"><li>Appuie sur <b>Partager</b> <svg className="i partage" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2" /></svg> en haut de Safari (en bas sur iPhone).</li><li>Choisis <b>Sur l'écran d'accueil</b>, puis <b>Ajouter</b>.</li><li>Ouvre Papotine avec sa <b>nouvelle icône</b> : elle s'affiche en plein écran.</li></ol>
          : <ol className="etapes"><li>Ouvre le menu <b>⋮</b> de Chrome.</li><li>Choisis <b>Ajouter à l'écran d'accueil</b>, puis <b>Installer</b>.</li><li>Ouvre Papotine avec sa nouvelle icône : elle s'affiche en plein écran.</li></ol>}
        <p className="note">Si l'appli redemande un code ou une connexion la première fois, c'est normal.</p>
        <button className="btn ok pl" onClick={() => setAide(false)}>J'ai compris</button>
      </Feuille>}
    </>
  )
}
