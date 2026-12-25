import { useState } from 'react'
import { appel, jour, nomConv, poster, type Contact, type Conv, type Fiche } from './api.ts'
import { Icone, Visage } from './dessins.tsx'
import { VisageConv } from './Discussions.tsx'
import { AConfirmer, type P } from './Parent.tsx'
import { AIDES, Champ, ChoixImages, ChoixVisage, Feuille, Formulaire, Interrupteur, NouvellesImages, annoncer, erreur } from './ui.tsx'

export function NouvelEnfant({ fermer, fini, dedans }: { fermer?: () => void; fini: (id: string) => unknown; dedans?: boolean }) {
  const [im, setIm] = useState<number[]>([])
  const form = <Formulaire bouton="Créer le compte" envoyer={async (f) => { if (im.length < 3) throw new Error('Choisis 3 images avec ton enfant.'); await fini((await poster<{ id: string }>('/enfants', { prenom: f.get('prenom'), avatar: Number(f.get('avatar')), images: im, code: f.get('code') })).id) }}>
    <Champ nom="prenom" titre="Prénom de l'enfant" maxLength={24} /><ChoixVisage valeur={1} /><div className="colonne"><b>Ses 3 images secrètes, dans l'ordre</b><ChoixImages valeur={im} changer={setIm} /></div>
    <Champ nom="code" titre="Code parent, 6 caractères minimum" type="password" autoComplete="new-password" minLength={6} /><p className="note">Le code parent ouvre la messagerie si l'enfant oublie ses images. Seuls ses parents peuvent le changer.</p></Formulaire>
  return dedans ? form : <Feuille titre="Nouveau compte enfant" fermer={fermer!}>{form}</Feuille>
}

/** Les contacts d'un enfant : inviter, bloquer, supprimer. Dans sa fiche, et sur téléphone directement dans l'onglet Famille. */
export function Contacts({ e, etat, ...c }: { e: Fiche } & P) {
  const [inviter, setInviter] = useState(false), [oter, setOter] = useState<Contact | null>(null), [effacer, setEffacer] = useState(false), [conv, setConv] = useState<Conv | null>(null)
  const vuParElle = { ...etat, moi: { ...etat.moi, id: e.id } } // les noms et visages des autres, pas le sien
  const siennes = etat.conversations.filter((x) => x.membres.includes(e.id))
  const contact = (id: string, n: string) => poster(`/enfants/${e.id}/contacts/${id}`, { etat: n }).then(c.rafraichir).catch(erreur)
  const fratrie = etat.enfants.filter((x) => x.id !== e.id && !e.contacts.some((k) => k.id === x.id)), surs = e.contacts.filter((k) => k.etat !== 'attente')
  return (
    <>
      <section className="sec"><h3>À qui {e.prenom} peut écrire</h3><p className="note">Ses parents sont toujours autorisés. {e.prenom} ne peut ajouter ni accepter personne.</p>
        {surs.map((k) => <div className="li nu" key={k.id}><Visage n={k.avatar} taille="p" /><div><b>{k.prenom}</b><p>{k.etat === 'bloque' ? 'Bloqué' : !k.accordAutre ? "Attend l'accord de l'autre parent" : k.genre === 'enfant' ? `Enfant de ${k.parents}` : k.email}</p></div><button className={`mini${k.etat === 'ok' ? ' non' : ''}`} onClick={() => contact(k.id, k.etat === 'ok' ? 'bloque' : 'ok')}>{k.etat === 'ok' ? 'Bloquer' : 'Débloquer'}</button><button className="ic" aria-label={`Supprimer ${k.prenom} des contacts`} onClick={() => { setEffacer(false); setOter(k) }}><Icone n="x" /></button></div>)}
        {fratrie.map((x) => <div className="li nu" key={x.id}><Visage n={x.avatar} taille="p" /><div><b>{x.prenom}</b><p>Ton autre enfant</p></div><button className="mini" onClick={() => contact(x.id, 'ok')}>Ajouter</button></div>)}
        <button className="btn ok pl mg" onClick={() => setInviter(true)}>Inviter quelqu'un</button></section>
      {siennes.length > 0 && <section className="sec"><h3>Discussions de {e.prenom}</h3>
        {siennes.map((x) => <div className="li nu" key={x.id}><VisageConv e={vuParElle} c={x} taille="p" /><div><b>{x.type === 'groupe' ? x.nom : nomConv(vuParElle, x)}</b><p>{x.type === 'groupe' ? 'Groupe : ' + nomConv(vuParElle, { ...x, type: 'prive' }) : 'À deux'}</p></div><button className="mini" onClick={() => c.aller({ onglet: 'disc', conv: x.id })}>Lire</button><button className="ic" aria-label={`Supprimer la discussion ${nomConv(etat, x)}`} onClick={() => setConv(x)}><Icone n="x" /></button></div>)}</section>}
      {oter && <Feuille titre={`Supprimer ${oter.prenom} ?`} fermer={() => setOter(null)}><p>{e.prenom} et {oter.prenom} ne pourront plus s'écrire, et ne seront plus ensemble dans un groupe. Pour revenir en arrière, il faudra une nouvelle invitation.</p>
        <Interrupteur titre="Effacer aussi leurs discussions" aide="Messages et photos effacés pour de bon, pour tout le monde. Sinon, tu gardes l'historique." valeur={effacer} changer={setEffacer} />
        <Formulaire danger bouton="Supprimer" envoyer={async () => { await poster(`/enfants/${e.id}/contacts/${oter.id}`, { etat: 'retire', effacer }); await c.rafraichir(); setOter(null) }} /></Feuille>}
      {conv && <Feuille titre="Supprimer la discussion ?" fermer={() => setConv(null)}><p>Tous ses messages, photos et vidéos seront effacés pour tout le monde, historique compris.</p><Formulaire danger bouton="Tout supprimer" envoyer={async () => { await appel('DELETE', `/conversations/${conv.id}`); await c.rafraichir(); setConv(null) }} /></Feuille>}
      {inviter && <Inviter e={e} fermer={() => setInviter(false)} />}
    </>
  )
}

type F = '' | 'appareil' | 'ici' | 'code' | 'images' | 'profil' | 'supprimer'
export function FicheEnfant({ e, etat, ...c }: { e: Fiche } & P) {
  const [f, setF] = useState<F>(''), fermer = () => setF(''), base = `/enfants/${e.id}`
  const go = (x: Promise<unknown>, m?: string) => x.then(c.rafraichir).then(() => m && annoncer(m)).catch(erreur)
  const attente = e.contacts.some((k) => k.etat === 'attente') || (e.principal && e.parents.some((k) => k.etat === 'attente'))
  return (
    <>
      {e.etat === 'pause' && <section className="sec"><p className="att2">Compte en pause : {e.prenom} ne peut ni lire ni écrire.</p></section>}
      {attente && <section className="sec"><h3>À confirmer</h3><AConfirmer e={e} rafraichir={c.rafraichir} /></section>}
      <Contacts e={e} etat={etat} {...c} />
      <section className="sec"><h3>Ses appareils</h3>{!e.appareils.length && <p className="note">Aucun appareil associé. {e.prenom} ne peut ouvrir sa messagerie que sur un appareil que tu as choisi.</p>}
        {e.appareils.map((a) => <div className="li nu" key={a.sid}><div><b>{a.libelle}</b><p>Utilisé : {jour(a.vu).toLowerCase()}</p></div><button className="mini non" onClick={() => go(appel('DELETE', `${base}/appareils/${a.sid}`), 'Appareil retiré.')}>Retirer</button></div>)}
        <div className="rg mg"><button className="btn" onClick={() => setF('appareil')}>Associer un appareil</button><button className="btn" onClick={() => setF('ici')}>Utiliser celui-ci</button></div></section>
      <section className="sec"><h3>Aides à la lecture et à l'écriture</h3>{AIDES.map(([k, t, a]) => <Interrupteur key={k} titre={t} aide={a} valeur={e.aides[k]} changer={(v) => go(appel('PATCH', base, { aide: k, valeur: v }))} />)}
        <Interrupteur titre="Idées par l'IA" aide={etat.ia ? `Ce que ${e.prenom} écrit est envoyé à une IA hébergée par Cloudflare, sans son nom, pour corriger la phrase entière. Sinon un petit dictionnaire de CP suffit.` : "Pas disponible sur ce serveur : les idées viennent d'un petit dictionnaire de CP."} valeur={etat.ia && e.aides.ia} bloque={!etat.ia} changer={(v) => go(appel('PATCH', base, { aide: 'ia', valeur: v }))} /></section>
      <section className="sec"><h3>Ses parents</h3>{e.parents.filter((k) => k.etat === 'ok').map((k) => <div className="li nu" key={k.id}><Visage n={k.avatar} taille="p" /><div><b>{k.prenom}</b><p>{k.principal ? 'Parent principal' : k.email}</p></div>{e.principal && !k.principal && <button className="mini non" onClick={() => go(poster(`${base}/parents/${k.id}`, { etat: 'retire' }))}>Retirer</button>}</div>)}</section>
      <section className="sec"><h3>Compte</h3><div className="rg"><button className="mini" onClick={() => setF('images')}>Nouvelles images</button><button className="mini" onClick={() => setF('code')}>Changer le code parent</button><button className="mini" onClick={() => setF('profil')}>Prénom et visage</button><button className="mini" onClick={() => go(appel('PATCH', base, { etat: e.etat === 'pause' ? 'actif' : 'pause' }))}>{e.etat === 'pause' ? 'Débloquer le compte' : 'Bloquer le compte'}</button>{e.principal && <button className="mini non" onClick={() => setF('supprimer')}>Supprimer le compte</button>}</div></section>

      {f === 'appareil' && <Associer e={e} fermer={fermer} />}
      {f === 'ici' && <Feuille titre="Donner cet appareil" fermer={fermer}><p>Ton compte sera déconnecté d'ici, et cet appareil n'ouvrira plus que la messagerie de {e.prenom}, avec ses 3 images. Pour revenir en arrière, retire l'appareil depuis un autre téléphone.</p><Formulaire bouton={`C'est l'appareil de ${e.prenom}`} envoyer={async () => { await poster(`${base}/appareil/ici`); c.recharger() }} /></Feuille>}
      {f === 'images' && <Feuille titre={`Les 3 images de ${e.prenom}`} fermer={fermer}><NouvellesImages enregistrer={async (a) => { await poster(`${base}/images`, { images: a }); fermer(); annoncer('Nouvelles images enregistrées.') }} /></Feuille>}
      {f === 'code' && <Feuille titre="Code parent" fermer={fermer}><Formulaire bouton="Enregistrer" envoyer={async (d) => { await poster(`${base}/code`, { code: d.get('code'), mdp: d.get('mdp') }); fermer(); annoncer('Code parent changé.') }}><Champ nom="code" titre="Nouveau code, 6 caractères minimum" type="password" autoComplete="new-password" minLength={6} /><Champ nom="mdp" titre="Ton mot de passe" type="password" autoComplete="current-password" /></Formulaire></Feuille>}
      {f === 'profil' && <Feuille titre={e.prenom} fermer={fermer}><Formulaire bouton="Enregistrer" envoyer={async (d) => { await appel('PATCH', base, { prenom: d.get('prenom'), avatar: Number(d.get('avatar')) }); await c.rafraichir(); fermer() }}><Champ nom="prenom" titre="Prénom" defaultValue={e.prenom} maxLength={24} /><ChoixVisage valeur={e.avatar} /></Formulaire></Feuille>}
      {f === 'supprimer' && <Feuille titre={`Supprimer le compte de ${e.prenom} ?`} fermer={fermer}><p>Ses messages, ses photos et ses discussions privées seront effacés pour de bon.</p><Formulaire danger bouton="Supprimer pour toujours" envoyer={async (d) => { await poster(`${base}/supprimer`, { mdp: d.get('mdp') }); c.aller({ onglet: 'famille' }); await c.rafraichir() }}><Champ nom="mdp" titre="Ton mot de passe" type="password" autoComplete="current-password" /></Formulaire></Feuille>}
    </>
  )
}

function Inviter({ e, fermer }: { e: Fiche; fermer: () => void }) {
  const [lien, setLien] = useState(''), [type, setType] = useState('proche')
  const copier = () => navigator.clipboard.writeText(lien).then(() => annoncer('Lien copié.')).catch(() => annoncer('Appuie longuement sur le lien pour le copier.'))
  return <Feuille titre="Inviter quelqu'un" fermer={fermer}>{lien ? <><p>Envoie ce lien à une seule personne. Il marche une fois, pendant 2 jours. Tu devras ensuite confirmer que c'est bien elle.</p><div className="secours">{lien}</div><button className="btn ok pl" onClick={copier}>Copier le lien</button>{'share' in navigator && <button className="btn pl" onClick={() => navigator.share({ text: `Rejoins ${e.prenom} sur Papotine`, url: lien }).catch(() => {})}>Partager</button>}</> : (
    <Formulaire bouton="Créer le lien" envoyer={async () => setLien((await poster<{ lien: string }>(`/enfants/${e.id}/invitations`, { type })).lien)}><label className="f">Qui invites-tu ?<select className="champ" value={type} onChange={(x) => setType(x.target.value)}><option value="proche">Un adulte de la famille ou un proche</option><option value="enfant">Un autre enfant, par son parent</option>{e.principal && <option value="parent">L'autre parent de {e.prenom}</option>}</select></label><p className="note">{type === 'enfant' ? "Le lien va au parent de l'autre enfant. Les deux familles doivent être d'accord." : type === 'parent' ? `Cette personne aura les mêmes droits que toi : lire, autoriser, bloquer.` : `Cette personne pourra seulement discuter avec ${e.prenom} et ses parents.`}</p></Formulaire>)}</Feuille>
}
function Associer({ e, fermer }: { e: Fiche; fermer: () => void }) {
  const [code, setCode] = useState('')
  return <Feuille titre="Associer un appareil" fermer={fermer}>{code ? <><p>Sur l'appareil de {e.prenom}, ouvre <b>{location.host}</b>, choisis « C'est l'appareil d'un enfant » et recopie ce code dans les 10 minutes.</p><div className="secours">{code}</div></> : <><p>Un code à usage unique va s'afficher. Tu recevras une notification quand il sera utilisé.</p><Formulaire bouton="Afficher le code" envoyer={async () => setCode((await poster<{ code: string }>(`/enfants/${e.id}/appareil`)).code)} /></>}</Feuille>
}
