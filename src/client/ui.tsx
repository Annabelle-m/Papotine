import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from 'react'
import { IMAGES, NB_IMAGES, NB_VISAGES } from '../partage/images.ts'
import Lecture, { type Syllabe } from '../partage/lecture.js'
import { ErreurApi } from './api.ts'
import { Icone, Visage } from './dessins.tsx'
import { useSombre } from './theme.ts'
import { direMot, direSyllabe, positionVoix, suivreVoix } from './voix.ts'

/** Écran assez large pour deux volets côte à côte (tablette, ordinateur). Même largeur que dans style.css. */
const LARGE = matchMedia('(min-width: 740px)')
export function useLarge() {
  const [l, setL] = useState(LARGE.matches)
  useEffect(() => { const f = () => setL(LARGE.matches); f(); LARGE.addEventListener('change', f); return () => LARGE.removeEventListener('change', f) }, [])
  return l
}

/* ---------- Petit message en bas de l'écran ---------- */
let montrer: (m: string) => void = () => {}
export const annoncer = (m: string) => montrer(m)
// 401 et 423 : l'écran change déjà tout seul
export const erreur = (e: unknown) => e instanceof ErreurApi && [401, 423].includes(e.statut) ? undefined : annoncer(e instanceof Error ? e.message : "Quelque chose n'a pas marché.")
export function Annonce() {
  const [m, setM] = useState('')
  useEffect(() => { let t = 0; montrer = (x) => { setM(x); clearTimeout(t); t = window.setTimeout(() => setM(''), 4500) } }, [])
  return m ? <div className="toast" role="status">{m}</div> : null
}

/* ---------- Feuille qui monte du bas ---------- */
export function Feuille({ titre, fermer, children }: { titre: string; fermer: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === 'Escape' && fermer(); addEventListener('keydown', k); ref.current?.focus(); return () => removeEventListener('keydown', k) }, [])
  return (
    <div className="sh" onClick={(e) => e.target === e.currentTarget && fermer()}>
      <div role="dialog" aria-modal="true" aria-label={titre} ref={ref} tabIndex={-1}>
        <div className="tt"><h2>{titre}</h2><button className="ic" onClick={fermer} aria-label="Fermer"><Icone n="x" /></button></div>
        {children}
      </div>
    </div>
  )
}
/** Formulaire qui affiche l'erreur du serveur et bloque les doubles envois. */
export function Formulaire({ envoyer, bouton, children, danger }: { envoyer: (f: FormData) => Promise<unknown>; bouton: string; children?: ReactNode; danger?: boolean }) {
  const [err, setErr] = useState(''), [occupe, setOccupe] = useState(false)
  const go = async (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); if (occupe) return; setErr(''); setOccupe(true); try { await envoyer(new FormData(e.currentTarget)) } catch (x) { setErr((x as Error).message) } finally { setOccupe(false) } }
  return <form className="f f2" onSubmit={go}>{children}{err && <p className="err" role="alert">{err}</p>}<button className={`btn pl ${danger ? 'non' : 'ok'}`} disabled={occupe}>{occupe ? 'Un instant…' : bouton}</button></form>
}
type PChamp = { nom: string; titre: string } & React.InputHTMLAttributes<HTMLInputElement>
export const Champ = ({ nom, titre, ...p }: PChamp) => p.type === 'password' ? <ChampSecret nom={nom} titre={titre} {...p} /> : <label className="f">{titre}<input className="champ" name={nom} id={'ch-' + nom} type="text" autoComplete="off" required {...p} /></label>
/** Mot de passe ou code : caché au départ, l'œil le montre. */
function ChampSecret({ nom, titre, ...p }: PChamp) {
  const [vu, setVu] = useState(false)
  return <div className="f"><label htmlFor={'ch-' + nom}>{titre}</label><div className="secret"><input className="champ" name={nom} id={'ch-' + nom} autoComplete="off" required {...p} type={vu ? 'text' : 'password'} autoCapitalize="none" autoCorrect="off" spellCheck={false} /><button type="button" className="ic" aria-label={vu ? 'Masquer' : 'Afficher'} aria-pressed={vu} onClick={() => setVu(!vu)}><Icone n={vu ? 'oeilx' : 'oeil'} /></button></div></div>
}
export const Interrupteur = ({ titre, aide, valeur, changer, bloque }: { titre: string; aide?: string; valeur: boolean; changer: (v: boolean) => void; bloque?: boolean }) => (
  <label className="sw"><span><b>{titre}</b>{aide && <small>{aide}</small>}</span><input type="checkbox" role="switch" checked={valeur} disabled={bloque} onChange={(e) => changer(e.target.checked)} /></label>
)
export function ModeSombre() { const [v, set] = useSombre(); return <Interrupteur titre="Mode sombre" valeur={v} changer={set} /> }
export const ChoixVisage = ({ valeur = 0 }: { valeur?: number }) => (
  <fieldset className="sansbord"><legend className="f">Visage</legend><div className="avs visages">{Array.from({ length: NB_VISAGES }, (_, i) => <label key={i} aria-label={`Visage ${i + 1}`}><input type="radio" name="avatar" value={i} defaultChecked={i === valeur} /><Visage n={i} /></label>)}</div></fieldset>
)

/* ---------- Les 3 images secrètes ---------- */
export function ChoixImages({ valeur, changer }: { valeur: number[]; changer: (v: number[]) => void }) {
  return (
    <>
      <p className="cases" aria-label={`${valeur.length} image${valeur.length > 1 ? 's' : ''} choisie${valeur.length > 1 ? 's' : ''} sur ${NB_IMAGES}`}>{Array.from({ length: NB_IMAGES }, (_, i) => <span key={i}>{IMAGES[valeur[i]]}</span>)}</p>
      <div className="images">{IMAGES.map((e, i) => <button type="button" key={e} onClick={() => changer(valeur.length >= NB_IMAGES ? [i] : [...valeur, i])}>{e}</button>)}</div>
    </>
  )
}
/** Un nouveau secret se choisit deux fois, pour être sûr de s'en souvenir. */
export function NouvellesImages({ enregistrer }: { enregistrer: (a: number[], b: number[]) => Promise<unknown> }) {
  const [un, setUn] = useState<number[] | null>(null), [v, setV] = useState<number[]>([]), [m, setM] = useState('')
  const suite = async () => {
    if (!un) { setUn(v); setV([]); setM(''); return }
    if (v.join() !== un.join()) { setUn(null); setV([]); setM("Ce n'est pas pareil. Recommence !"); return }
    try { await enregistrer(un, v) } catch (e) { setM((e as Error).message); setUn(null); setV([]) }
  }
  return <div className="colonne centre"><p><b>{un ? '2. Encore une fois' : '1. Choisis 3 nouvelles images'}</b></p><ChoixImages valeur={v} changer={setV} />{m && <p className="err" role="alert">{m}</p>}<button type="button" className="btn ok pl" disabled={v.length < NB_IMAGES} onClick={suite}>{un ? 'Enregistrer' : 'Suivant'}</button></div>
}

/* ---------- Syllabes : un trait par syllabe, lettres muettes en gris ---------- */
export function MotSyl({ mot, syl, choisir, lu }: { mot: string; syl: Syllabe[]; choisir?: (m: string) => void; lu?: number }) {
  const [joue, setJoue] = useState(-1)
  const lire = async (i: number) => { choisir?.(mot); setJoue(i); try { await direSyllabe(syl[i]) } catch (e) { erreur(e) } setJoue((x) => (x === i ? -1 : x)) }
  return <span className="mt">{syl.map((s, i) => <span key={i} role="button" className={`sy${i % 2 ? ' b' : ''}${joue === i || lu === i || lu === -1 ? ' joue' : ''}`} onClick={() => lire(i)}>{s.parts.map((p, k) => (p.muet ? <i key={k}>{p.g}</i> : p.g))}</span>)}</span>
}
/** `cle` relie ce texte à la voix : la syllabe prononcée s'éclaire. */
export function TexteSyl({ t, choisir, change, cle }: { t: string; choisir?: (m: string) => void; change?: Set<string>; cle?: string }) {
  const morceaux = useMemo(() => Lecture.phrase(t), [t]), p = useSyncExternalStore(suivreVoix, () => positionVoix(cle))
  return <>{morceaux.map((x, i) => { if (x.mot === undefined) return x.txt; const lu = p?.mot === i ? p.syl : undefined; return change && !change.has(x.mot) ? <mark key={i}><MotSyl mot={x.mot} syl={x.syl} lu={lu} /></mark> : <MotSyl key={i + x.mot} mot={x.mot} syl={x.syl} choisir={choisir} lu={lu} /> })}</>
}
/** Le mot en grand, à écouter syllabe par syllabe. */
export function Loupe({ mot, fermer }: { mot: string; fermer: () => void }) {
  const syl = Lecture.mot(mot), [joue, setJoue] = useState(-1)
  const tout = async () => { for (let i = 0; i < syl.length; i++) { setJoue(i); try { if (!(await direSyllabe(syl[i]))) break } catch (e) { erreur(e); break } } setJoue(-1) }
  return (
    <div className="loupe">
      <div className="gd"><span className="mt">{syl.map((s, i) => <span key={i} role="button" className={`sy${i % 2 ? ' b' : ''}${joue === i ? ' joue' : ''}`} onClick={() => direSyllabe(s).catch(erreur)}>{s.parts.map((p, k) => (p.muet ? <i key={k}>{p.g}</i> : p.g))}</span>)}</span><button className="ic" onClick={fermer} aria-label="Fermer"><Icone n="x" /></button></div>
      <div className="rg">{syl.length > 1 && <button className="btn" onClick={tout}>Syllabe par syllabe</button>}<button className="btn ok" onClick={() => direMot(mot, setJoue).catch(erreur).finally(() => setJoue(-1))}><Icone n="son" />Tout le mot</button></div>
    </div>
  )
}
export const AIDES: [cle: 'lire' | 'ecrire' | 'proposer' | 'corriger', titre: string, aide: string][] = [
  ['lire', 'Lire avec les syllabes', "Un trait sous chaque syllabe, les lettres muettes en gris. On appuie pour entendre le son."],
  ['ecrire', 'Écrire avec les syllabes', "Les mots s'affichent découpés pendant qu'on écrit, et on peut les écouter."],
  ['proposer', 'Proposer un mot', "Si un mot est mal écrit, une idée s'affiche. On la prend ou on la laisse."],
  ['corriger', "Corriger l'orthographe", "Avant l'envoi, le message corrigé est proposé. Rien ne change sans accord."]
]

/** Le menu, au même endroit pour tout le monde : en bas, ou à gauche avec les mots en entier quand l'écran est très large (parents). */
export function Menu<T extends string>({ choix, actif, nb = {}, aller }: { choix: [cle: T, nom: string, icone: string][]; actif: T; nb?: Partial<Record<T, number>>; aller: (k: T) => void }) {
  return <nav className="nav">{choix.map(([k, n, i]) => <button key={k} aria-current={actif === k ? 'page' : undefined} onClick={() => aller(k)}><Icone n={i} />{n}{(nb[k] ?? 0) > 0 && <span className="pt">{nb[k]}</span>}</button>)}</nav>
}
