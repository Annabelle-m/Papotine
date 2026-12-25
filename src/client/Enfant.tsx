import { useState } from 'react'
import { poster, type EtatEnfant } from './api.ts'
import { Conversation } from './Conversation.tsx'
import { Icone } from './dessins.tsx'
import { ListeConv, NouvelleDiscussion } from './Discussions.tsx'
import type { Commun } from './Espace.tsx'
import { Installer } from './Installer.tsx'
import { InviteNotif, Notifications } from './Notifications.tsx'
import { AIDES, Feuille, Interrupteur, NouvellesImages, annoncer, erreur, useLarge } from './ui.tsx'

/** Le côté enfant : ses discussions, ses aides, ses images. Rien d'autre n'existe ici. */
export function Enfant({ etat, ...c }: { etat: EtatEnfant } & Commun) {
  const [f, setF] = useState<'' | 'aides' | 'nouvelle' | 'images'>(''), conv = etat.conversations.find((x) => x.id === c.vue.conv)
  const large = useLarge()
  const aide = (k: string, v: boolean) => poster('/enfant/aides', { aide: k, valeur: v }).then(c.rafraichir).catch(erreur)
  const verrouiller = () => poster('/appareil/fermer').then(c.recharger).catch(erreur)
  return (
    <>
      <div className="cadre">
      {(!conv || large) && <div className="volet cote">
        <header className="hd"><h2>Coucou {etat.moi.prenom}</h2><button className="ic" onClick={() => setF('aides')} aria-label="Mes aides pour lire et écrire"><Icone n="abc" /></button><button className="ic" onClick={verrouiller} aria-label="Fermer à clé"><Icone n="cad" /></button></header>
        <main><InviteNotif enfant /><ListeConv e={etat} liste={etat.conversations} choisie={conv?.id} ouvrir={(id) => c.aller({ conv: id })} /><button className="btn ok plus" onClick={() => setF('nouvelle')}>Écrire à quelqu'un</button></main>
      </div>}
      {conv ? <div className="volet"><Conversation key={conv.id} etat={etat} conv={conv} {...c} mesAides={() => setF('aides')} /></div> : large && <div className="volet attente"><p>Choisis une discussion</p></div>}
      </div>
      {f === 'aides' && <Feuille titre="Mes aides" fermer={() => setF('')}>{AIDES.map(([k, t, a]) => <Interrupteur key={k} titre={t} aide={a} valeur={etat.aides[k]} changer={(v) => aide(k, v)} />)}<Notifications /><Installer /><button className="btn pl" onClick={() => setF('images')}>Changer mes 3 images</button></Feuille>}
      {f === 'images' && <Feuille titre="Mes 3 images" fermer={() => setF('')}><NouvellesImages enregistrer={async (a, b) => { await poster('/enfant/images', { images: a, encore: b }); setF(''); annoncer('Bravo ! Tes nouvelles images sont enregistrées.') }} /></Feuille>}
      {f === 'nouvelle' && <NouvelleDiscussion e={etat} fermer={() => setF('')} ouvrir={async (id) => { await c.rafraichir(); setF(''); c.aller({ conv: id }) }} />}
    </>
  )
}
