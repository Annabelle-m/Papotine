import { useEffect, useState } from 'react'
import { appel, heure, jour, poster, quoi, type Conv, type EtatAdulte, type Fiche } from './api.ts'
import { Compte } from './Compte.tsx'
import { Conversation, Decision } from './Conversation.tsx'
import { Icone, Visage } from './dessins.tsx'
import { InviteNotif } from './Notifications.tsx'
import { ListeConv, NouvelleDiscussion, SupprimerConv } from './Discussions.tsx'
import type { Commun, Vue } from './Espace.tsx'
import { Contacts, FicheEnfant, NouvelEnfant } from './FicheEnfant.tsx'
import { invitationEnCours, oublierInvitation, phraseInvitation, type Invitation } from './Seuil.tsx'
import { Feuille, Formulaire, Menu, annoncer, erreur, useLarge } from './ui.tsx'
import { ALERTES, BANNIS, trouver } from '../partage/mots.ts'

export type P = { etat: EtatAdulte } & Commun
export function Parent({ etat, ...c }: P) {
  const [f, setF] = useState<'' | 'nouvelle' | 'enfant'>(''), [toutes, setToutes] = useState(false), [tri, setTri] = useState(false), [aOter, setAOter] = useState<Conv | null>(null), { vue } = c
  const large = useLarge(), conv = etat.conversations.find((x) => x.id === vue.conv), parent = etat.enfants.length > 0
  const attente = etat.enfants.reduce((n, e) => n + e.contacts.filter((k) => k.etat === 'attente').length + (e.principal ? e.parents.filter((k) => k.etat === 'attente').length : 0), 0)
  const nb = { disc: etat.conversations.reduce((n, x) => n + x.nonLus, 0), alertes: etat.demandes.length + etat.alertes.filter((a) => !a.lu).length + attente, famille: 0, mots: 0, aides: 0, profil: 0 }
  const T: [Vue['onglet'], string, string][] = parent ? [['disc', 'Discussions', 'chat'], ['alertes', 'Alertes', 'bell'], ['famille', 'Famille', 'fam'], ['mots', 'Mots', 'mots'], ['profil', 'Profil', 'moi']] : [['disc', 'Discussions', 'chat'], ['famille', 'Famille', 'fam'], ['profil', 'Profil', 'moi']]
  const titre = { disc: 'Discussions', alertes: 'Alertes', famille: 'Famille', mots: 'Mots surveillés', aides: '', profil: 'Mon profil' }[vue.onglet]
  // Sur grand écran, la page Famille montre tout de suite un enfant : pas de panneau vide
  const fiche = etat.enfants.find((x) => x.id === vue.enfant) ?? (large && vue.onglet === 'famille' ? etat.enfants[0] : undefined), enPage = large && vue.onglet === 'famille' && !!fiche
  const detail = conv || (fiche && !enPage), gauche = !detail || large
  const ouvrir = (id: string) => c.aller({ conv: id }), p = { etat, ...c }
  return (
    <>
      <div className="cadre">
      {gauche && <div className={`volet ${vue.onglet === 'disc' || conv ? 'cote' : 'seul'}`}>
        <header className="hd"><h2>{titre}</h2><button className="ic" onClick={() => c.aller({ onglet: 'profil' })} aria-label="Mon profil"><Visage n={etat.moi.avatar} taille="p" /></button></header>
        <main key={vue.onglet}>
          {vue.onglet === 'disc' ? <>
            {parent && <div className="fil"><button aria-pressed={!toutes} onClick={() => setToutes(false)}>Les miennes</button><button aria-pressed={toutes} onClick={() => setToutes(true)}>Toutes celles des enfants</button></div>}
            <InviteNotif />
            <ListeConv e={etat} liste={toutes ? etat.conversations.filter((x) => x.membres.some((m) => etat.enfants.some((e) => e.id === m))) : etat.conversations.filter((x) => x.dedans)} choisie={conv?.id} ouvrir={ouvrir} oter={tri ? setAOter : undefined} />
            <button className="btn ok plus" onClick={() => setF('nouvelle')}>Nouvelle discussion</button>
            {etat.conversations.length > 0 && <button className="lienb trier" aria-pressed={tri} onClick={() => setTri(!tri)}>{tri ? 'Terminé' : 'Supprimer des discussions'}</button>}
          </> : vue.onglet === 'alertes' ? <Alertes {...p} /> : vue.onglet === 'profil' ? <Compte {...p} /> : enPage && fiche ? <>
            <div className="enfants">{etat.enfants.map((e) => <button key={e.id} aria-pressed={e.id === fiche.id} onClick={() => c.aller({ enfant: e.id })}><Visage n={e.avatar} taille="p" />{e.prenom}</button>)}<button className="neuf" onClick={() => setF('enfant')}>Créer un compte enfant</button></div>
            <div className="colonnes" key={fiche.id}><FicheEnfant e={fiche} {...p} /></div>
          </> : vue.onglet === 'famille' ? <>
            <section className="sec"><h3>Mes enfants</h3>{etat.enfants.map((e) => <button key={e.id} className="li nu" aria-current={e.id === fiche?.id || undefined} onClick={() => c.aller({ enfant: e.id })}><Visage n={e.avatar} /><div><b>{e.prenom}</b><p>{e.etat === 'pause' ? 'Compte en pause' : 'Contacts, appareils, aides et code'}</p></div></button>)}{!parent && <p className="note">Si tu as un enfant qui sait bientôt lire, tu peux lui créer un compte et l'accompagner.</p>}</section><button className="btn ok plus" onClick={() => setF('enfant')}>Créer un compte enfant</button>
            {!large && etat.enfants.map((e) => <Contacts key={e.id} e={e} {...p} />)}
          </> : <Mots {...p} />}
        </main>
      </div>}
      {conv ? <div className="volet"><Conversation key={conv.id} etat={etat} conv={conv} {...c} /></div>
        : fiche && !enPage ? <div className="volet"><header className="hd"><button className="ic retour" onClick={() => c.aller({})} aria-label="Retour"><Icone n="dos" /></button><h2>{fiche.prenom}<small>Compte enfant</small></h2></header><main key={fiche.id}><FicheEnfant e={fiche} {...p} /></main></div>
        : large && vue.onglet === 'disc' && <div className="volet attente"><div><Icone n="chat" /><p>{etat.conversations.length ? 'Touche une discussion à gauche pour la lire' : 'Tes discussions s\'afficheront ici'}</p></div></div>}
      {(!conv || large) && <Menu choix={T} actif={vue.onglet} nb={nb} aller={(k) => c.aller({ onglet: k })} />}
      </div>
      {f === 'nouvelle' && <NouvelleDiscussion e={etat} fermer={() => setF('')} ouvrir={async (id) => { await c.rafraichir(); setF(''); ouvrir(id) }} />}
      {aOter && <SupprimerConv e={etat} conv={aOter} fermer={() => setAOter(null)} fini={async () => { if (conv?.id === aOter.id) c.aller({}); await c.rafraichir(); setAOter(null) }} />}
      {f === 'enfant' && <NouvelEnfant fermer={() => setF('')} fini={async (id) => { await c.rafraichir(); setF(''); c.aller({ onglet: 'famille', enfant: id }) }} />}
      <Invite {...p} />
    </>
  )
}

/** Réponse à une invitation reçue par lien. */
function Invite({ etat, ...c }: P) {
  const [jeton, setJeton] = useState(invitationEnCours), [i, setI] = useState<Invitation | null>(null)
  const fermer = () => { oublierInvitation(); setJeton(null) }
  useEffect(() => { if (jeton) poster<Invitation>('/invitation/voir', { jeton }).then(setI).catch((e) => { erreur(e); fermer() }) }, [jeton])
  if (!jeton || !i) return null
  const accepter = async (corps: object) => { await poster('/invitation/accepter', { jeton, ...corps }); fermer(); await c.rafraichir(); annoncer(`C'est fait. ${i.par} doit encore confirmer.`) }
  return <Feuille titre="Invitation" fermer={fermer}><p>{phraseInvitation(i)}</p>
    {i.type !== 'enfant' ? <Formulaire bouton="Accepter" envoyer={() => accepter({})} /> : etat.enfants.length ? <Formulaire bouton="Accepter pour cet enfant" envoyer={(f) => accepter({ enfant: f.get('enfant') })}><label className="f">Ton enfant<select className="champ" name="enfant">{etat.enfants.map((e) => <option key={e.id} value={e.id}>{e.prenom}</option>)}</select></label></Formulaire> : <><p>Crée d'abord le compte de ton enfant. L'invitation t'attendra.</p><NouvelEnfant dedans fini={c.rafraichir} /></>}
  </Feuille>
}

export function AConfirmer({ e, rafraichir }: { e: Fiche; rafraichir: () => Promise<void> }) {
  const go = (c: string, etat: string) => poster(`/enfants/${e.id}/${c}`, { etat }).then(rafraichir).catch(erreur)
  return <>{e.contacts.filter((k) => k.etat === 'attente').map((k) => <div className="ca" key={k.id}><div className="ligne"><Visage n={k.avatar} taille="p" /><p><b>{k.prenom}</b> pourra discuter avec <b>{e.prenom}</b><br /><span className="note">{k.genre === 'enfant' ? `Enfant de ${k.parents}` : k.email}</span></p></div><p className="note">Confirme seulement si c'est bien la personne à qui tu as envoyé le lien.</p><div className="rg"><button className="btn non" onClick={() => go(`contacts/${k.id}`, 'retire')}>Refuser</button><button className="btn ok" onClick={() => go(`contacts/${k.id}`, 'ok')}>Confirmer</button></div></div>)}
    {e.principal && e.parents.filter((k) => k.etat === 'attente').map((k) => <div className="ca" key={k.id}><div className="ligne"><Visage n={k.avatar} taille="p" /><p><b>{k.prenom}</b> aura les mêmes droits que toi sur le compte de <b>{e.prenom}</b><br /><span className="note">{k.email}</span></p></div><div className="rg"><button className="btn non" onClick={() => go(`parents/${k.id}`, 'retire')}>Refuser</button><button className="btn ok" onClick={() => go(`parents/${k.id}`, 'ok')}>Confirmer</button></div></div>)}</>
}

function Surligne({ t, mots }: { t: string; mots: string[] }) {
  const out = []; let p = 0
  for (const x of trouver(t, mots)) { if (x.de < p) continue; out.push(t.slice(p, x.de), <mark key={x.de}>{t.slice(x.de, x.a)}</mark>); p = x.a }
  return <p>{out}{t.slice(p)}</p>
}
function Alertes({ etat, ...c }: P) {
  const [tout, setTout] = useState(false)
  const attente = etat.enfants.some((e) => e.contacts.some((k) => k.etat === 'attente') || (e.principal && e.parents.some((k) => k.etat === 'attente')))
  return (
    <>
      {attente && <section className="sec"><h3>Personnes à confirmer</h3>{etat.enfants.map((e) => <AConfirmer key={e.id} e={e} rafraichir={c.rafraichir} />)}</section>}
      <section className="sec"><h3>À valider</h3>{!etat.demandes.length && <p className="note">Rien à valider pour le moment.</p>}{etat.demandes.map((m) => { const k = etat.conversations.find((x) => x.id === m.conv); return (
        <div className="ca" key={m.id}><div className="ligne"><Visage n={quoi(etat, m.auteur).avatar} taille="p" /><p><b>{quoi(etat, m.auteur).prenom}</b> veut envoyer {m.media ? (m.media.genre === 'video' ? 'une vidéo' : 'une photo') : 'un message'} à <b>{m.pour.length ? m.pour.map((x) => quoi(etat, x).prenom).join(' et ') + (k?.type === 'groupe' ? `, dans ${k.nom}` : '') : k ? (k.type === 'groupe' ? k.nom : k.membres.filter((x) => x !== m.auteur).map((x) => quoi(etat, x).prenom).join(', ')) : '?'}</b></p></div>{m.media?.genre === 'video' ? <video src={`/api/medias/${m.media.id}`} controls playsInline preload="metadata" /> : m.media && <img src={`/api/medias/${m.media.id}`} alt="Photo à autoriser" />}{(m.recolle || m.texte) && <Surligne t={m.recolle || m.texte} mots={etat.enfants.filter((x) => m.pour.includes(x.id) || x.id === m.auteur).flatMap((x) => x.mots.alertes)} />}<Decision etat={etat} m={m} fini={c.rafraichir} /></div>) })}</section>
      {etat.historique.length > 0 && <section className="sec"><h3>Historique</h3>{(tout ? etat.historique : etat.historique.slice(0, 5)).map((x) => <div className="ca" key={x.id}><div className="ligne"><Visage n={quoi(etat, x.auteur).avatar} taille="p" /><p><b>{quoi(etat, x.auteur).prenom}</b>{x.auteur !== x.enfant ? <> à <b>{quoi(etat, x.enfant).prenom}</b></> : (() => { const k = etat.conversations.find((y) => y.id === x.conv); return k ? <> à <b>{k.type === 'groupe' ? k.nom : k.membres.filter((y) => y !== x.auteur).map((y) => quoi(etat, y).prenom).join(', ')}</b></> : null })()}<br /><span className="note">{jour(x.cree)}, {heure(x.cree)}</span></p></div>
        {x.media ? (x.media.genre === 'video' ? <video src={`/api/medias/${x.media.id}`} controls playsInline preload="metadata" /> : <img src={`/api/medias/${x.media.id}`} alt="Photo validée" />) : x.quoi !== 'message' && <p className="note">{x.quoi === 'photo' ? 'Photo effacée' : 'Vidéo effacée'}</p>}
        {x.texte && <Surligne t={x.texte} mots={etat.enfants.find((y) => y.id === x.enfant)?.mots.alertes ?? []} />}
        <p className={`verdict ${x.oui ? 'oui' : 'non'}`}>{x.auteur === x.enfant ? (x.oui ? 'Envoi autorisé' : 'Envoi refusé') : x.oui ? 'Affiché' : 'Refusé'} par {x.parMoi ? 'toi' : x.par}</p></div>)}
        {etat.historique.length > 5 && <button className="btn pl" onClick={() => setTout(!tout)}>{tout ? 'Voir moins' : `Voir tout (${etat.historique.length})`}</button>}</section>}
      <section className="sec"><h3>Mots repérés</h3>{!etat.alertes.length && <p className="note">Rien de repéré.</p>}{etat.alertes.map((a) => { const k = etat.conversations.find((x) => x.id === a.conv); return (
        <div className={`ca${a.lu ? ' pale' : ''}`} key={a.id}><div className="ligne"><Visage n={quoi(etat, a.auteur ?? a.enfant).avatar} taille="p" /><p><b>{quoi(etat, a.auteur ?? a.enfant).prenom}</b>{k && (k.type === 'groupe' ? ` dans ${k.nom}` : ` avec ${k.membres.filter((x) => x !== a.auteur).map((x) => (x === etat.moi.id ? 'toi' : quoi(etat, x).prenom)).join(', ')}`)}<br /><span className="note">{jour(a.cree)}, {heure(a.cree)}{a.genre === 'banni' ? ', mot masqué' : ''}</span></p></div><Surligne t={a.texte} mots={a.mots} />{a.mots.some((m) => /^une? /.test(m)) && <p className="att2">Contient {a.mots.filter((m) => /^une? /.test(m)).join(' et ')}.</p>}<div className="rg">{k && <button className="mini" onClick={() => c.aller({ conv: k.id })}>Voir la discussion</button>}{!a.lu && <button className="mini" onClick={() => poster(`/alertes/${a.id}/vu`).then(c.rafraichir).catch(erreur)}>C'est vu</button>}</div></div>) })}</section>
    </>
  )
}

function Mots({ etat, ...c }: P) {
  const [qui, setQui] = useState(etat.enfants[0]?.id), [montre, setMontre] = useState(false), e = etat.enfants.find((x) => x.id === qui) ?? etat.enfants[0]
  if (!e) return null
  const garder = (liste: 'bannis' | 'alertes', mots: string[]) => appel('PUT', `/enfants/${e.id}/mots`, { liste, mots }).then(c.rafraichir)
  const bloc = (l: 'bannis' | 'alertes', titre: string, aide: string) => (
    <section className="sec"><h3>{titre}</h3><p className="note">{aide}</p>
      <form className="aj" onSubmit={(x) => { x.preventDefault(); const f = x.currentTarget, m = String(new FormData(f).get('mot')).trim(); if (m) garder(l, [m, ...e.mots[l]]).then(() => f.reset()).catch(erreur) }}><input className="champ" name="mot" maxLength={60} placeholder="Ajouter un mot ou une phrase" aria-label={`Ajouter : ${titre}`} autoComplete="off" /><button className="btn ok">Ajouter</button></form>
      <div className="chips">{e.mots[l].map((m) => <span className="chip" key={m}>{montre || l === 'alertes' ? m : m[0] + '•'.repeat(Math.max(2, m.length - 1))}<button aria-label="Retirer ce mot" onClick={() => garder(l, e.mots[l].filter((x) => x !== m)).catch(erreur)}><Icone n="x" /></button></span>)}</div>
      <div className="rg mg">{l === 'bannis' && <button className="mini" onClick={() => setMontre(!montre)}>{montre ? 'Cacher les mots' : 'Afficher les mots'}</button>}<button className="mini" onClick={() => garder(l, l === 'bannis' ? BANNIS : ALERTES).catch(erreur)}>Remettre la liste de départ</button></div></section>)
  return <>{etat.enfants.length > 1 && <div className="fil">{etat.enfants.map((x) => <button key={x.id} aria-pressed={x.id === e.id} onClick={() => setQui(x.id)}>{x.prenom}</button>)}</div>}{bloc('bannis', 'Mots bannis', "Ils s'affichent *** pour tout le monde et tu reçois une alerte.")}{bloc('alertes', "Mots d'alerte", `Si ${e.prenom} reçoit ou écrit un message avec un de ces mots, il attend ton accord avant de s'afficher ou de partir. Les numéros, adresses e-mail et liens comptent aussi.`)}</>
}
