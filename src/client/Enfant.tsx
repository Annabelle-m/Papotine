import { useState, type ReactNode } from 'react'
import { poster, quoi, type EtatEnfant } from './api.ts'
import { Conversation } from './Conversation.tsx'
import { Icone, Visage } from './dessins.tsx'
import { ListeConv, NouvelleDiscussion } from './Discussions.tsx'
import type { Commun } from './Espace.tsx'
import { Installer } from './Installer.tsx'
import { InviteNotif, Notifications } from './Notifications.tsx'
import { Champ, Feuille, Formulaire, Menu, ModeSombre, NouvellesImages, TexteSyl, annoncer, erreur, useLarge } from './ui.tsx'

/** Les mêmes aides que chez les parents, dites en trois mots et avec un exemple à regarder. */
const MES_AIDES: [cle: 'lire' | 'ecrire' | 'proposer' | 'corriger', titre: string, exemple: ReactNode][] = [
  ['lire', 'Lire', <TexteSyl t="bateau" />],
  ['ecrire', 'Écrire', <><TexteSyl t="lapin" /> |</>],
  ['proposer', 'Trouver un mot', 'manje → mange'],
  ['corriger', 'Corriger', 'Je relis avant d\'envoyer']
]

/** Le côté enfant : ses discussions, ses aides, son profil. Un seul écran à la fois, sur téléphone comme sur tablette. */
export function Enfant({ etat, ...c }: { etat: EtatEnfant } & Commun) {
  const [f, setF] = useState<'' | 'aides' | 'pseudo' | 'nouvelle' | 'images'>(''), { onglet } = c.vue, conv = etat.conversations.find((x) => x.id === c.vue.conv)
  const large = useLarge(), fermer = () => setF('')
  const aide = (k: string, v: boolean) => poster('/enfant/aides', { aide: k, valeur: v }).then(c.rafraichir).catch(erreur)
  const verrouiller = () => poster('/appareil/fermer').then(c.recharger).catch(erreur)
  const ecrireA = async (id: string) => { try { const r = await poster<{ id: string }>('/conversations', { membres: [id] }); await c.rafraichir(); c.aller({ onglet: 'disc', conv: r.id }) } catch (e) { erreur(e) } }
  // Sur tablette, chaque personne permise a son visage à l'écran, même sans discussion commencée
  const neufs = large ? etat.joignables.filter((i) => !etat.conversations.some((x) => x.type === 'prive' && x.membres.includes(i))) : []
  const mesAides = MES_AIDES.map(([k, t, x]) => <label key={k} className="sw grand"><span><b>{t}</b><span className="ex" aria-hidden="true">{x}</span></span><input type="checkbox" role="switch" checked={etat.aides[k]} onChange={(e) => aide(k, e.target.checked)} /></label>)
  return (
    <>
      <div className="cadre">
        {conv ? <div className="volet"><Conversation key={conv.id} etat={etat} conv={conv} {...c} mesAides={() => setF('aides')} /></div> : <>
          <div className="volet"><header className="hd"><h2>{onglet === 'aides' ? 'Mes aides' : onglet === 'profil' ? 'Mon profil' : `Coucou ${etat.moi.pseudo}`}</h2><button className="ic" onClick={verrouiller} aria-label="Fermer à clé"><Icone n="cad" /></button></header>
            <main key={onglet}>
              {onglet === 'aides' ? <section className="sec">{mesAides}</section>
                : onglet === 'profil' ? <><section className="sec"><div className="colonne centre"><Visage n={etat.moi.avatar} taille="g" /><h2>{etat.moi.pseudo}</h2></div><div className="colonne mg"><button className="btn pl" onClick={() => setF('pseudo')}>Changer mon pseudo</button><button className="btn pl" onClick={() => setF('images')}>Changer mes 3 images</button></div></section><section className="sec"><ModeSombre /><Notifications /><div className="colonne"><Installer /><button className="btn pl" onClick={() => location.reload()}>Actualiser Papotine</button><button className="btn ok pl" onClick={verrouiller}>Me déconnecter</button></div></section></>
                : <><InviteNotif enfant /><div className="gens"><ListeConv e={etat} liste={etat.conversations} vide={!neufs.length} ouvrir={(id) => c.aller({ conv: id })} />{neufs.map((i) => <button key={i} className="li" onClick={() => ecrireA(i)}><Visage n={quoi(etat, i).avatar} /><div><b>{quoi(etat, i).prenom}</b><p>Dis bonjour !</p></div></button>)}</div><button className="btn ok plus" onClick={() => setF('nouvelle')}>Écrire à quelqu'un</button></>}
            </main></div>
          <Menu choix={[['disc', 'Discussions', 'chat'], ['aides', 'Mes aides', 'abc'], ['profil', 'Profil', 'moi']]} actif={onglet === 'aides' || onglet === 'profil' ? onglet : 'disc'} nb={{ disc: etat.conversations.reduce((n, x) => n + x.nonLus, 0) }} aller={(k) => c.aller({ onglet: k })} />
        </>}
      </div>
      {f === 'aides' && <Feuille titre="Mes aides" fermer={fermer}>{mesAides}</Feuille>}
      {f === 'pseudo' && <Feuille titre="Mon pseudo" fermer={fermer}><Formulaire bouton="Enregistrer" envoyer={async (d) => { await poster('/enfant/pseudo', { pseudo: d.get('pseudo') }); await c.rafraichir(); fermer() }}><Champ nom="pseudo" titre="Mon pseudo" defaultValue={etat.moi.pseudo} maxLength={24} /><p className="note">Il s'affiche seulement sur ton écran. Les autres voient toujours {etat.moi.prenom}.</p></Formulaire></Feuille>}
      {f === 'images' && <Feuille titre="Mes 3 images" fermer={fermer}><NouvellesImages enregistrer={async (a, b) => { await poster('/enfant/images', { images: a, encore: b }); fermer(); annoncer('Bravo ! Tes nouvelles images sont enregistrées.') }} /></Feuille>}
      {f === 'nouvelle' && <NouvelleDiscussion e={etat} fermer={fermer} ouvrir={async (id) => { await c.rafraichir(); fermer(); c.aller({ conv: id }) }} />}
    </>
  )
}
