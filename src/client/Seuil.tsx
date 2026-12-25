// Les écrans d'avant : connexion d'un adulte, association de l'appareil d'un enfant, et les 3 images.
import { useEffect, useState } from 'react'
import { poster, type Moi } from './api.ts'
import { Visage } from './dessins.tsx'
import { Installer } from './Installer.tsx'
import { Champ, ChoixImages, ChoixVisage, Formulaire, erreur } from './ui.tsx'
import { NB_IMAGES } from '../partage/images.ts'

const CLE = 'papotine.invitation'
/** Le jeton d'invitation arrive après le # : il n'est jamais envoyé dans une adresse. On l'enlève aussitôt. */
export function invitationEnCours(): string | null {
  const m = /^#invitation=([\w-]{20,80})$/.exec(location.hash)
  if (m) { history.replaceState(null, '', '/'); try { sessionStorage.setItem(CLE, m[1]) } catch { /* navigation privée */ } return m[1] }
  try { return sessionStorage.getItem(CLE) } catch { return null }
}
export const oublierInvitation = () => { try { sessionStorage.removeItem(CLE) } catch { /* rien */ } }
export type Invitation = { type: 'proche' | 'parent' | 'enfant'; enfant: string; par: string }
export const phraseInvitation = (i: Invitation) => i.type === 'parent' ? `${i.par} t'invite à gérer avec lui ou elle le compte de ${i.enfant}.` : i.type === 'enfant' ? `${i.par} propose que ton enfant puisse discuter avec ${i.enfant}.` : `${i.par} t'invite à discuter avec ${i.enfant}.`

export function CodeSecours({ code, fini }: { code: string; fini: () => void }) {
  return <div className="carte"><h1 className="moyen">Ton code de secours</h1><p>Si tu oublies ton mot de passe, c'est le seul moyen de revenir. Note-le sur papier ou dans ton gestionnaire de mots de passe : il ne s'affichera plus.</p><div className="secours">{code}</div><button className="btn ok pl" onClick={fini}>C'est noté</button></div>
}

/** Mot de passe oublié : le code de secours en donne un nouveau, avec un nouveau code de secours. */
const Oubli = ({ fini }: { fini: (secours: string) => void }) => <Formulaire bouton="Changer le mot de passe" envoyer={async (f) => { if (f.get('nouveau') !== f.get('encore')) throw new Error('Les deux mots de passe sont différents.'); fini((await poster<{ secours: string }>('/secours', { email: String(f.get('email')), secours: String(f.get('secours')), nouveau: String(f.get('nouveau')) })).secours) }}><Champ nom="email" titre="Adresse e-mail" type="email" autoComplete="username" /><Champ nom="secours" titre="Code de secours" autoCapitalize="characters" /><Champ nom="nouveau" titre="Nouveau mot de passe, 10 caractères minimum" type="password" autoComplete="new-password" minLength={10} /><Champ nom="encore" titre="Répète le nouveau mot de passe" type="password" autoComplete="new-password" minLength={10} /></Formulaire>

export function Accueil({ installe, entrer }: { installe: boolean; entrer: () => void }) {
  const [jeton] = useState(invitationEnCours), [inv, setInv] = useState<Invitation | null>(null), [secours, setSecours] = useState(''), [err, setErr] = useState('')
  const [vue, setVue] = useState<'choix' | 'connexion' | 'inscription' | 'enfant' | 'oubli'>(jeton || !installe ? 'inscription' : 'choix')
  useEffect(() => { if (jeton) poster<Invitation>('/invitation/voir', { jeton }).then(setInv).catch((e) => { oublierInvitation(); setErr(e.message); setVue('choix') }) }, [])
  const s = (f: FormData, k: string) => String(f.get(k) ?? '')
  if (secours) return <div className="seuil"><CodeSecours code={secours} fini={entrer} /></div>
  const retour = <button className="lienb" onClick={() => { setVue('choix'); setErr('') }}>Retour</button>
  return (
    <div className="seuil"><div className="carte">
      <div className="bulle"><span className="mt"><span className="sy">Bon</span><span className="sy b">jour</span></span></div>
      {vue === 'choix' && <><h1>Papotine</h1><p>La messagerie de la famille, pour apprendre à lire et à écrire en se parlant.</p>{err && <p className="err" role="alert">{err}</p>}
        <button className="btn ok pl" onClick={() => setVue('connexion')}>Je suis un adulte</button><button className="btn fort pl" onClick={() => setVue('enfant')}>C'est l'appareil d'un enfant</button><Installer /></>}
      {vue === 'connexion' && <><h1 className="moyen">Se connecter</h1><Formulaire bouton="Entrer" envoyer={async (f) => { await poster('/connexion', { email: s(f, 'email'), mdp: s(f, 'mdp') }); entrer() }}><Champ nom="email" titre="Adresse e-mail" type="email" autoComplete="username" /><Champ nom="mdp" titre="Mot de passe" type="password" autoComplete="current-password" /></Formulaire><button className="lienb" onClick={() => setVue('oubli')}>Mot de passe oublié</button>{jeton ? <button className="lienb" onClick={() => setVue('inscription')}>Créer un compte</button> : retour}</>}
      {vue === 'inscription' && <><h1 className="moyen">{installe ? 'Bienvenue' : 'Premier compte parent'}</h1>{inv && <p><b>{phraseInvitation(inv)}</b> Crée ton compte pour répondre.</p>}
        <Formulaire bouton="Créer mon compte" envoyer={async (f) => { if (s(f, 'mdp') !== s(f, 'encore')) throw new Error('Les deux mots de passe sont différents.'); setSecours((await poster<{ secours: string }>('/inscription', { prenom: s(f, 'prenom'), email: s(f, 'email'), mdp: s(f, 'mdp'), avatar: Number(f.get('avatar')), ...(jeton ? { invitation: jeton } : { installation: s(f, 'installation') }) })).secours) }}>
          <Champ nom="prenom" titre="Prénom ou surnom affiché" maxLength={24} placeholder="Maman, Mamie Jo…" /><Champ nom="email" titre="Adresse e-mail" type="email" autoComplete="username" /><Champ nom="mdp" titre="Mot de passe, 10 caractères minimum" type="password" autoComplete="new-password" minLength={10} /><Champ nom="encore" titre="Répète le mot de passe" type="password" autoComplete="new-password" minLength={10} />
          {!jeton && <Champ nom="installation" titre="Code d'installation" />}<ChoixVisage />
        </Formulaire>{installe && <button className="lienb" onClick={() => setVue('connexion')}>J'ai déjà un compte</button>}</>}
      {vue === 'oubli' && <><h1 className="moyen">Mot de passe oublié</h1><Oubli fini={setSecours} />{retour}</>}
      {vue === 'enfant' && <><h1 className="moyen">L'appareil de l'enfant</h1><p>Sur le téléphone du parent : Famille, puis le prénom de l'enfant, puis « Associer un appareil ». Un code s'affiche pendant 10 minutes.</p><Formulaire bouton="Associer" envoyer={async (f) => { await poster('/appareil/associer', { code: s(f, 'code') }); entrer() }}><Champ nom="code" titre="Code à 8 caractères" autoCapitalize="characters" maxLength={12} /></Formulaire>{retour}</>}
    </div></div>
  )
}

/** Comme dans Family Library : 3 images pour l'enfant, « J'écris » pour le code du parent. */
export function Verrou({ moi, entrer }: { moi: Extract<Moi, { role: 'enfant' }>; entrer: () => void }) {
  const [mode, setMode] = useState<'images' | 'code'>('images'), [v, setV] = useState<number[]>([]), [err, setErr] = useState(''), [occupe, setOccupe] = useState(false)
  const choisir = async (x: number[]) => {
    if (occupe) return
    setV(x); setErr(''); if (x.length < NB_IMAGES) return
    setOccupe(true)
    try { await poster('/appareil/ouvrir', { images: x }); entrer() } catch (e) { setErr((e as Error).message); setV([]) } finally { setOccupe(false) }
  }
  return (
    <div className="seuil"><div className="carte centre">
      <Visage n={moi.avatar} taille="g" /><h1 className="moyen">Coucou {moi.prenom} !</h1>
      {moi.pause ? <><p>Ton compte est en pause. Parles-en avec tes parents.</p><button className="btn" onClick={entrer}>Réessayer</button></> : <>
        <div className="onglets"><button aria-pressed={mode === 'images'} onClick={() => setMode('images')}>3 images</button><button aria-pressed={mode === 'code'} onClick={() => setMode('code')}>J'écris</button></div>
        {err && <p className="err" role="alert">{err}</p>}
        {mode === 'images' ? <ChoixImages valeur={v} changer={choisir} /> : <Formulaire bouton="Ouvrir" envoyer={async (f) => { await poster('/appareil/ouvrir', { code: String(f.get('code')) }); entrer() }}><Champ nom="code" titre="Code des parents" type="password" autoComplete="off" /></Formulaire>}
      </>}
    </div></div>
  )
}

/** Un adulte qui revient : son compte est encore là, il ne manque que le mot de passe. */
export function VerrouAdulte({ moi, entrer }: { moi: Extract<Moi, { role: 'adulte' }>; entrer: () => void }) {
  const [oubli, setOubli] = useState(false), [secours, setSecours] = useState('')
  if (secours) return <div className="seuil"><CodeSecours code={secours} fini={entrer} /></div>
  if (oubli) return <div className="seuil"><div className="carte"><h1 className="moyen">Mot de passe oublié</h1><Oubli fini={setSecours} /><button className="lienb" onClick={() => setOubli(false)}>Retour</button></div></div>
  return (
    <div className="seuil"><div className="carte centre">
      <Visage n={moi.avatar} taille="g" /><h1 className="moyen">Bonjour {moi.prenom}</h1>
      <Formulaire bouton="Entrer" envoyer={async (f) => { await poster('/compte/ouvrir', { mdp: String(f.get('mdp')) }); entrer() }}><Champ nom="mdp" titre="Mot de passe" type="password" autoComplete="current-password" /></Formulaire>
      <button className="lienb" onClick={() => setOubli(true)}>Mot de passe oublié</button>
      <button className="lienb" onClick={() => poster('/deconnexion').then(entrer).catch(erreur)}>Utiliser un autre compte</button>
    </div></div>
  )
}
