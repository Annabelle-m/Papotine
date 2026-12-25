// Une fois entré : garde les données à jour, affiche les notifications, puis le côté enfant ou parent.
import { useCallback, useEffect, useRef, useState } from 'react'
import { INACTIVITE } from '../partage/session.ts'
import { lire, nomConv, poster, quoi, type Etat, type EtatAdulte, type EtatEnfant } from './api.ts'
import { Icone, Visage } from './dessins.tsx'
import { Enfant } from './Enfant.tsx'
import { annoncer } from './ui.tsx'
import { Parent } from './Parent.tsx'
import { pastille, reprendreNotif } from './notifications.ts'

export type Vue = { onglet: 'disc' | 'alertes' | 'famille' | 'mots' | 'aides' | 'profil'; conv: string | null; enfant: string | null }
export type Commun = { signal: number; ecrivent: { conv: string; qui: string }[]; jEcris: (conv: string) => void; vue: Vue; aller: (v: Partial<Vue>) => void; recharger: () => void; rafraichir: () => Promise<void> }
type Banniere = { cle: string; avatar: number; titre: string; texte: string; alerte?: boolean; vers: Partial<Vue> }

const depuisAdresse = (h: string): Partial<Vue> | null => { const m = /^#(alertes|famille|discussion-([\w-]{36}))$/.exec(h); return !m ? null : m[2] ? { onglet: 'disc', conv: m[2] } : { onglet: m[1] as 'alertes' | 'famille', conv: null } }

/** Compare avant et après pour savoir quoi annoncer. */
function nouveautes(a: Etat, b: Etat, ouverte: string | null): Banniere[] {
  const out: Banniere[] = []
  for (const c of b.conversations) {
    const v = a.conversations.find((x) => x.id === c.id)
    const signale = 'alertes' in a && 'alertes' in b && b.alertes.some((x) => x.conv === c.id && !x.lu && !a.alertes.some((y) => y.id === x.id)) // l'alerte suffit
    if (c.dernier && !signale && c.id !== ouverte && c.nonLus > (v?.nonLus ?? 0)) out.push({ cle: 'm' + c.dernier.id, avatar: quoi(b, c.dernier.auteur).avatar, titre: quoi(b, c.dernier.auteur).prenom + (c.type === 'groupe' ? ', ' + nomConv(b, c) : ''), texte: c.dernier.texte || (!c.dernier.media ? 'Nouveau message' : c.dernier.media.genre === 'video' ? 'Vidéo' : 'Photo'), vers: { onglet: 'disc', conv: c.id } })
  }
  if ('demandes' in a && 'demandes' in b) {
    for (const d of b.demandes) if (!a.demandes.some((x) => x.id === d.id)) out.push({ cle: 'd' + d.id, avatar: quoi(b, d.auteur).avatar, titre: `${quoi(b, d.auteur).prenom} veut envoyer ${!d.media ? 'un message' : d.media.genre === 'video' ? 'une vidéo' : 'une photo'}`, texte: 'Appuie pour lire et décider.', vers: { onglet: 'alertes', conv: null } })
    for (const x of b.alertes) if (!x.lu && !a.alertes.some((y) => y.id === x.id)) out.push({ cle: 'a' + x.id, alerte: true, avatar: quoi(b, x.auteur ?? x.enfant).avatar, titre: x.genre === 'banni' ? 'Mot banni repéré' : x.genre === 'acces' ? 'Essais ratés' : "Mot d'alerte repéré", texte: x.auteur ? `${quoi(b, x.auteur).prenom} : « ${x.texte} »` : x.texte, vers: { onglet: 'alertes', conv: null } })
  }
  return out
}

export function Espace({ role, recharger }: { role: 'adulte' | 'enfant'; recharger: () => void }) {
  const [etat, setEtat] = useState<Etat | null>(null), [signal, setSignal] = useState(0), [ban, setBan] = useState<Banniere[]>([]), [err, setErr] = useState('')
  const [vue, setVue] = useState<Vue>(() => ({ onglet: 'disc', conv: null, enfant: null, ...depuisAdresse(location.hash) }))
  const [ecrivent, setEcrivent] = useState<Commun['ecrivent']>([]), direct = useRef<WebSocket | null>(null), dit = useRef(0)
  const jEcris = useCallback((conv: string) => { if (Date.now() - dit.current > 2500 && direct.current?.readyState === 1) { dit.current = Date.now(); direct.current.send('ecrit:' + conv) } }, [])
  const garde = useRef<{ etat: Etat | null; vue: Vue; encours: Promise<void> | null; encore: boolean }>({ etat: null, vue, encours: null, encore: false }); garde.current.vue = vue
  const aller = useCallback((v: Partial<Vue>) => setVue((x) => ({ ...x, conv: null, enfant: null, ...v })), [])

  const rafraichir = useCallback((): Promise<void> => {
    const g = garde.current
    if (g.encours) { g.encore = true; return g.encours } // plusieurs signaux d'affilée : une seule demande de plus
    return (g.encours = (async () => {
      try {
        do {
          g.encore = false; const n = await lire<Etat>('/etat')
          if (g.etat) { const l = nouveautes(g.etat, n, document.hidden ? null : g.vue.conv); if (l.length) { setBan((b) => [...l, ...b.filter((x) => !l.some((y) => y.cle === x.cle))].slice(0, 3)); setTimeout(() => setBan((b) => b.filter((x) => !l.includes(x))), 8000) } }
          g.etat = n; setEtat(n); setErr('')
        } while (g.encore)
      } catch (e) { setErr((e as Error).message) } finally { g.encours = null }
    })())
  }, [])

  useEffect(() => {
    const fins = new Map<string, number>()
    /** « Untel écrit » s'efface tout seul s'il s'arrête, ou dès que quelque chose arrive dans la discussion. */
    const signaler = (conv: string, qui: string) => {
      const k = conv + qui; clearTimeout(fins.get(k)); fins.set(k, window.setTimeout(() => setEcrivent((l) => l.filter((x) => x.conv + x.qui !== k)), 5000))
      setEcrivent((l) => l.some((x) => x.conv + x.qui === k) ? l : [...l, { conv, qui }])
    }
    let ws: WebSocket | null = null, minuterie = 0, essais = 0, fini = false, battement = 0
    const ouvrir = () => {
      if (fini || document.hidden || ws) return
      const w = (ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/direct`))
      w.onopen = () => { essais = 0; direct.current = w; rafraichir(); setSignal((s) => s + 1) }
      w.onmessage = (e) => { if (e.data === '{"t":"la"}') { if (!document.hidden) w.send('la') } else if (e.data !== 'pong') { const d = JSON.parse(e.data) as { t: string; conv: string; qui: string; minutes: number }; if (d.t === 'ecrit') return signaler(d.conv, d.qui); if (d.t === 'temps') return annoncer(`Encore ${d.minutes} minutes, puis c'est la pause.`); dit.current = 0; setEcrivent((l) => l.filter((x) => x.conv !== d.conv)); rafraichir(); setSignal((s) => s + 1) } }
      w.onclose = (e) => { if (ws === w) ws = null; if (fini) return; if (e.code === 4001) { recharger(); return } clearTimeout(minuterie); minuterie = window.setTimeout(ouvrir, Math.min(30_000, 1000 * 2 ** essais++)) }
    }
    // Appli cachée : on coupe le direct, les notifications push prennent le relais
    const visible = () => { if (document.hidden) { const w = ws; ws = null; if (w) { w.onclose = null; w.close() } } else { essais = 0; clearTimeout(minuterie); ouvrir() } }
    const sw = (e: MessageEvent) => { const v = depuisAdresse(e.data?.vers ?? ''); if (v) aller(v) }
    rafraichir(); ouvrir(); reprendreNotif(); if (location.hash) history.replaceState(null, '', '/')
    battement = window.setInterval(() => ws?.readyState === 1 && ws.send('ping'), 25_000)
    document.addEventListener('visibilitychange', visible); navigator.serviceWorker?.addEventListener('message', sw)
    return () => { fini = true; clearTimeout(minuterie); clearInterval(battement); ws?.close(); document.removeEventListener('visibilitychange', visible); navigator.serviceWorker?.removeEventListener('message', sw) }
  }, [])

  useEffect(() => { if (etat) pastille(etat.conversations.reduce((n, x) => n + x.nonLus, 0), etat.conversations.filter((x) => x.nonLus).map((x) => x.id)) }, [etat])

  // Personne ne touche l'écran : on verrouille. Les notifications, elles, continuent.
  useEffect(() => {
    let dernier = Date.now(), dit = 0, ferme = false
    const verifier = () => { if (ferme || document.hidden || Date.now() - dernier < INACTIVITE) return; ferme = true; poster(role === 'enfant' ? '/appareil/fermer' : '/compte/fermer').catch(() => {}).finally(recharger) }
    const actif = () => { verifier(); if (ferme) return; dernier = Date.now(); if (dernier - dit > 60_000) { dit = dernier; poster('/actif').catch(() => {}) } }
    const gestes = ['pointerdown', 'keydown', 'wheel'] as const, t = window.setInterval(verifier, 15_000)
    gestes.forEach((g) => addEventListener(g, actif, { passive: true })); document.addEventListener('visibilitychange', verifier)
    return () => { clearInterval(t); gestes.forEach((g) => removeEventListener(g, actif)); document.removeEventListener('visibilitychange', verifier) }
  }, [role, recharger])

  if (!etat) return <div className="seuil"><div className="carte centre"><h1>Papotine</h1><p>{err || 'Ouverture…'}</p>{err && <button className="btn ok" onClick={rafraichir}>Réessayer</button>}</div></div>
  const c: Commun = { signal, ecrivent, jEcris, vue, aller, recharger, rafraichir }
  return (
    <section className={`appli ${role === 'enfant' ? 'enfant' : 'parent'}`}>
      <div className="nts" aria-live="polite">{ban.map((b) => (
        <div key={b.cle} className={`nt${b.alerte ? ' al' : ''}`}><button onClick={() => { aller(b.vers); setBan((l) => l.filter((x) => x !== b)) }}><Visage n={b.avatar} taille="p" /><div><b>{b.titre}</b><p>{b.texte}</p></div></button><button className="ic" aria-label="Fermer la notification" onClick={() => setBan((l) => l.filter((x) => x !== b))}><Icone n="x" /></button></div>
      ))}</div>
      {role === 'enfant' ? <Enfant etat={etat as EtatEnfant} {...c} /> : <Parent etat={etat as EtatAdulte} {...c} />}
    </section>
  )
}
