import { useEffect, useState } from 'react'
import { activerNotif, couperNotif, etatNotif, type EtatNotif } from './notifications.ts'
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
