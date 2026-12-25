import { useState, type ReactNode } from 'react'
import { poster, type EtatEnfant } from './api.ts'
import { Conversation } from './Conversation.tsx'
import { Icone, Visage } from './dessins.tsx'
import { ListeConv, NouvelleDiscussion } from './Discussions.tsx'
import type { Commun } from './Espace.tsx'
import { Installer } from './Installer.tsx'
import { InviteNotif, Notifications } from './Notifications.tsx'
import { Champ, Feuille, Formulaire, NouvellesImages, TexteSyl, annoncer, erreur, useLarge } from './ui.tsx'

/** Les mêmes aides que chez les parents, dites en trois mots et avec un exemple à regarder. */
const MES_AIDES: [cle: 'lire' | 'ecrire' | 'proposer' | 'corriger', titre: string, exemple: ReactNode][] = [
  ['lire', 'Lire', <TexteSyl t="bateau" />],
  ['ecrire', 'Écrire', <><TexteSyl t="lapin" /> |</>],
  ['proposer', 'Trouver un mot', 'manje → mange'],
  ['corriger', 'Corriger', 'Je relis avant d\'envoyer']
]

/** Le côté enfant : ses discussions, ses aides, ses images. Rien d'autre n'existe ici. */
export function Enfant({ etat, ...c }: { etat: EtatEnfant } & Commun) {
  const [f, setF] = useState<'' | 'aides' | 'profil' | 'pseudo' | 'nouvelle' | 'images'>(''), conv = etat.conversations.find((x) => x.id === c.vue.conv)
  const large = useLarge()
  const aide = (k: string, v: boolean) => poster('/enfant/aides', { aide: k, valeur: v }).then(c.rafraichir).catch(erreur)
  const verrouiller = () => poster('/appareil/fermer').then(c.recharger).catch(erreur)
  return (
    <>
      <div className="cadre">
      {(!conv || large) && <div className="volet cote">
        <header className="hd"><h2>Coucou {etat.moi.pseudo}</h2><button className="ic" onClick={() => setF('aides')} aria-label="Mes aides pour lire et écrire"><Icone n="abc" /></button><button className="ic" onClick={() => setF('profil')} aria-label="Mon profil"><Visage n={etat.moi.avatar} taille="p" /></button><button className="ic" onClick={verrouiller} aria-label="Fermer à clé"><Icone n="cad" /></button></header>
        <main><InviteNotif enfant /><ListeConv e={etat} liste={etat.conversations} choisie={conv?.id} ouvrir={(id) => c.aller({ conv: id })} /><button className="btn ok plus" onClick={() => setF('nouvelle')}>Écrire à quelqu'un</button></main>
      </div>}
      {conv ? <div className="volet"><Conversation key={conv.id} etat={etat} conv={conv} {...c} mesAides={() => setF('aides')} /></div> : large && <div className="volet attente"><p>Choisis une discussion</p></div>}
      </div>
      {f === 'aides' && <Feuille titre="Mes aides" fermer={() => setF('')}>{MES_AIDES.map(([k, t, x]) => <label key={k} className="sw grand"><span><b>{t}</b><span className="ex" aria-hidden="true">{x}</span></span><input type="checkbox" role="switch" checked={etat.aides[k]} onChange={(e) => aide(k, e.target.checked)} /></label>)}</Feuille>}
      {f === 'profil' && <Feuille titre="Mon profil" fermer={() => setF('')}><div className="colonne centre"><Visage n={etat.moi.avatar} taille="g" /><h2>{etat.moi.pseudo}</h2></div><button className="btn pl" onClick={() => setF('pseudo')}>Changer mon pseudo</button><button className="btn pl" onClick={() => setF('images')}>Changer mes 3 images</button><Notifications /><Installer /><button className="btn pl" onClick={verrouiller}>Me déconnecter</button></Feuille>}
      {f === 'pseudo' && <Feuille titre="Mon pseudo" fermer={() => setF('')}><Formulaire bouton="Enregistrer" envoyer={async (d) => { await poster('/enfant/pseudo', { pseudo: d.get('pseudo') }); await c.rafraichir(); setF('profil') }}><Champ nom="pseudo" titre="Mon pseudo" defaultValue={etat.moi.pseudo} maxLength={24} /><p className="note">Il s'affiche seulement sur ton écran. Les autres voient toujours {etat.moi.prenom}.</p></Formulaire></Feuille>}
      {f === 'images' && <Feuille titre="Mes 3 images" fermer={() => setF('')}><NouvellesImages enregistrer={async (a, b) => { await poster('/enfant/images', { images: a, encore: b }); setF(''); annoncer('Bravo ! Tes nouvelles images sont enregistrées.') }} /></Feuille>}
      {f === 'nouvelle' && <NouvelleDiscussion e={etat} fermer={() => setF('')} ouvrir={async (id) => { await c.rafraichir(); setF(''); c.aller({ conv: id }) }} />}
    </>
  )
}
