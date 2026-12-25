import { useEffect, useState } from 'react'
import { activerNotif, couperNotif, etatNotif, type EtatNotif } from './notifications.ts'
import { Installer } from './Installer.tsx'
import { Interrupteur, annoncer, erreur } from './ui.tsx'

export function Notifications() {
  const [e, setE] = useState<EtatNotif | null>(null), [occupe, setOccupe] = useState(false)
  useEffect(() => { etatNotif().then(setE) }, [])
  if (!e) return null
  if (e === 'installer') return <p className="note">Pour recevoir les notifications sur iPhone ou iPad : bouton Partager, puis « Sur l'écran d'accueil ». Ouvre ensuite Papotine depuis son icône et reviens ici.</p>
  if (e === 'absentes') return <p className="note">Ce navigateur ne sait pas recevoir les notifications.</p>
  if (e === 'bloquees') return <p className="note">Les notifications sont bloquées pour ce site dans les réglages du navigateur.</p>
  const changer = async (v: boolean) => { setOccupe(true); try { if (v) { await activerNotif(); annoncer('Notifications activées.') } else await couperNotif() } catch (x) { erreur(x) } setE(await etatNotif()); setOccupe(false) }
  return <Interrupteur titre="Notifications sur cet appareil" aide="Un message arrive ? L'appareil prévient, même si l'appli est fermée." valeur={e === 'actives'} changer={changer} bloque={occupe} />
}

/** En haut des discussions tant que cet appareil ne prévient pas : sinon personne ne trouve le réglage. */
export function InviteNotif({ enfant }: { enfant?: boolean }) {
  const [e, setE] = useState<EtatNotif | null>(null), [occupe, setOccupe] = useState(false)
  const [fermee, setFermee] = useState(() => { try { return localStorage.getItem('notif-plus-tard') === '1' } catch { return false } })
  useEffect(() => { etatNotif().then(setE) }, [])
  if (fermee || (e !== 'possibles' && e !== 'installer')) return null
  const activer = async () => { setOccupe(true); try { await activerNotif(); annoncer('Notifications activées.') } catch (x) { erreur(x) } setE(await etatNotif()); setOccupe(false) }
  const plusTard = () => { try { localStorage.setItem('notif-plus-tard', '1') } catch { /* sans gravité */ } setFermee(true) }
  return <section className="sec"><div className="ca"><p><b>{enfant ? 'Veux-tu savoir quand tu as un message ?' : 'Être prévenu quand un message arrive'}</b><br /><span className="note">{e === 'installer' ? "Sur iPhone et iPad, il faut d'abord ouvrir Papotine depuis l'icône de l'écran d'accueil." : "Une notification, même quand l'appli est fermée, et une pastille sur l'icône."}</span></p><div className="rg"><button className="btn" onClick={plusTard}>Plus tard</button>{e === 'installer' ? <Installer className="btn ok" /> : <button className="btn ok" disabled={occupe} onClick={activer}>Activer</button>}</div></div></section>
}
