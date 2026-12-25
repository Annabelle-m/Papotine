import { useState } from 'react'
import { appel, heure, nomConv, poster, quoi, type Conv, type Etat, type EtatAdulte } from './api.ts'
import { Visage, Visages } from './dessins.tsx'
import { Champ, Feuille, Formulaire, Interrupteur } from './ui.tsx'

export function VisageConv({ e, c, taille }: { e: Etat; c: Conv; taille?: 'p' }) {
  const autres = c.membres.filter((m) => m !== e.moi.id)
  return c.type === 'groupe' ? <Visages a={quoi(e, autres[0]).avatar} b={quoi(e, autres[1]).avatar} taille={taille} /> : <Visage n={quoi(e, autres[0]).avatar} taille={taille} />
}
const resume = (e: Etat, c: Conv) => {
  const m = c.dernier; if (!m) return 'Dis bonjour !'
  const qui = c.type === 'groupe' || !c.dedans ? (m.auteur === e.moi.id ? 'Moi' : quoi(e, m.auteur).prenom) + ' : ' : ''
  if (m.supprime) return qui + 'Message supprimé'
  return qui + (m.media ? (m.media.genre === 'video' ? 'Vidéo ' : 'Photo ') + (m.etat === 'attente' ? '(en attente) ' : m.etat === 'refuse' ? '(refusée) ' : '') : m.etat === 'attente' ? '(en attente) ' : m.etat === 'refuse' ? '(refusé) ' : '') + m.texte
}
export function ListeConv({ e, liste, ouvrir, choisie, vide = true, oter }: { oter?: (c: Conv) => void; vide?: boolean; e: Etat; liste: Conv[]; ouvrir: (id: string) => void; choisie?: string }) {
  if (!liste.length) return vide && <p className="vide">Pas encore de discussion.</p>
  return <>{[...liste].sort((a, b) => (b.dernier?.cree ?? b.cree) - (a.dernier?.cree ?? a.cree)).map((c) => oter ? (
    <div key={c.id} className="li"><VisageConv e={e} c={c} /><div><b>{nomConv(e, c)}</b><p>{resume(e, c)}</p></div><button className="mini non" onClick={() => oter(c)}>Supprimer</button></div>
  ) : (
    <button key={c.id} className="li" aria-current={c.id === choisie || undefined} onClick={() => ouvrir(c.id)}><VisageConv e={e} c={c} /><div><b>{nomConv(e, c)}</b><p>{resume(e, c)}</p></div><span className="h">{c.dernier && heure(c.dernier.cree)}{c.nonLus > 0 && <span className="pt">{c.nonLus}</span>}</span></button>
  ))}</>
}

export function NouvelleDiscussion({ e, fermer, ouvrir }: { e: Etat; fermer: () => void; ouvrir: (id: string) => void }) {
  const enfant = e.moi.genre === 'enfant', [m, setM] = useState<string[]>([]), [avecMoi, setAvecMoi] = useState(true)
  return (
    <Feuille titre={enfant ? 'À qui tu veux écrire ?' : 'Nouvelle discussion'} fermer={fermer}>
      {!e.joignables.length ? <p>{enfant ? "Tes parents n'ont pas encore ajouté de contact." : "Personne pour l'instant. Invite un proche depuis l'onglet Famille."}</p> : (
        <Formulaire bouton="C'est parti" envoyer={async (f) => { if (!m.length) throw new Error('Choisis au moins une personne.'); ouvrir((await poster<{ id: string }>('/conversations', { membres: m, nom: f.get('nom') ?? '', sansMoi: !avecMoi })).id) }}>
          {!enfant && 'enfants' in e && e.enfants.length > 0 && <Interrupteur titre="Je participe" aide="Sinon la discussion est créée entre les personnes choisies." valeur={avecMoi} changer={setAvecMoi} />}
          <div>{e.joignables.map((i) => <label key={i} className="li nu"><Visage n={quoi(e, i).avatar} /><div><b>{quoi(e, i).prenom}</b></div><input type="checkbox" className="cx" checked={m.includes(i)} onChange={(x) => setM(x.target.checked ? [...m, i] : m.filter((k) => k !== i))} /></label>)}</div>
          {m.length + (avecMoi ? 1 : 0) > 2 && <Champ nom="nom" titre="Nom du groupe" maxLength={40} placeholder="Notre groupe" required={false} />}
        </Formulaire>)}
    </Feuille>
  )
}

/** Supprimer une discussion : pour tout le monde si mon enfant y est, sinon seulement de mon compte. */
export function SupprimerConv({ e, conv, fermer, fini }: { e: EtatAdulte; conv: Conv; fermer: () => void; fini: () => Promise<unknown> }) {
  const pourTous = conv.membres.some((m) => e.enfants.some((x) => x.id === m))
  return <Feuille titre="Supprimer la discussion ?" fermer={fermer}><p><b>{nomConv(e, conv)}</b></p><p>{pourTous ? 'Tous ses messages, photos et vidéos seront effacés pour tout le monde, historique compris.' : "Elle disparaît de ton compte, avec ses messages. Les autres la gardent. Si quelqu'un t'écrit, elle revient avec les nouveaux messages seulement."}</p>
    <Formulaire danger bouton="Supprimer" envoyer={async () => { await appel('DELETE', `/conversations/${conv.id}`); await fini() }} /></Feuille>
}
