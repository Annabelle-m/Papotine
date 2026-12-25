// La voix de Papotine : des mots et des syllabes enregistrés d'avance, rangés par paquets dans /voix.
// Rien n'est envoyé ailleurs. Pour un mot inconnu on enchaîne ses syllabes, et en dernier recours la voix de l'appareil lit.
import { coupes } from '../partage/coupes.ts'
import Lecture, { type Syllabe } from '../partage/lecture.js'

const DOSSIER = '/voix/b1/', PAQUETS = 128
type Paquet = { index: Record<string, [number, number]>; sons: ArrayBuffer }
const paquets = new Map<string, Promise<Paquet>>(), decodes = new Map<string, AudioBuffer>()
let ctx: AudioContext | null = null, tour = 0, source: AudioBufferSourceNode | null = null

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0 })
const numero = (cle: string) => { let c = 0xffffffff; for (const o of new TextEncoder().encode(cle)) c = TABLE[(c ^ o) & 255] ^ (c >>> 8); return ((c ^ 0xffffffff) >>> 0) % PAQUETS }

function charger(nom: string): Promise<Paquet> {
  let p = paquets.get(nom)
  if (!p) {
    p = fetch(DOSSIER + nom + '.bin').then(async (r) => {
      if (!r.ok) throw new Error('voix')
      const o = await r.arrayBuffer(), n = new DataView(o).getUint32(0, true)
      return { index: JSON.parse(new TextDecoder().decode(new Uint8Array(o, 4, n))), sons: o.slice(4 + n) }
    })
    p.catch(() => paquets.delete(nom)); paquets.set(nom, p)
  }
  return p
}
async function son(cle: string): Promise<AudioBuffer | null> {
  const deja = decodes.get(cle); if (deja) return deja
  for (const nom of cle.startsWith('m:') ? ['base', String(numero(cle))] : [String(numero(cle))]) {
    const p = await charger(nom), i = Object.hasOwn(p.index, cle) ? p.index[cle] : undefined
    if (i) { const b = await ctx!.decodeAudioData(p.sons.slice(i[0], i[0] + i[1])); if (decodes.size > 400) decodes.clear(); decodes.set(cle, b); return b }
  }
  return null
}
/** À appeler dès l'appui : les tablettes n'autorisent le son qu'à ce moment-là. */
function reveiller() {
  if (!ctx) {
    ctx = new AudioContext()
    const s = (navigator as { audioSession?: { type: string } }).audioSession; if (s) s.type = 'playback' // s'entend même en mode silencieux
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {})
}
export const preparerVoix = () => { charger('base').catch(() => {}) }

/* Où en est la lecture : le texte lu, le numéro du mot, et sa syllabe (-1 : le mot entier). L'écran s'y abonne pour l'éclairer. */
export type Position = { cle: string; mot: number; syl: number }
let position: Position | null = null
const abonnes = new Set<() => void>()
const situer = (p: Position | null) => { if (p === position) return; position = p; abonnes.forEach((f) => f()) }
export const suivreVoix = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f) } }
export const positionVoix = (cle?: string) => (cle && position?.cle === cle ? position : null)

const attendre = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
const jouer = (b: AudioBuffer) => new Promise<void>((ok) => {
  source = ctx!.createBufferSource(); source.buffer = b; source.connect(ctx!.destination)
  const fin = setTimeout(ok, b.duration * 1000 + 1500); source.onended = () => { clearTimeout(fin); ok() }; source.start()
})
function taire() { try { source?.stop() } catch { /* déjà fini */ } window.speechSynthesis?.cancel() }

/* Secours : la voix de l'appareil, en préférant une voix féminine */
const FEMMES = /am[ée]lie|audrey|aur[ée]lie|marie|virginie|julie|hortense|denise|c[ée]line|l[ée]a|chantal|google/i
function appareil(t: string): Promise<void> {
  return new Promise((ok, ko) => {
    const s = window.speechSynthesis; if (!s) return ko(new Error("La voix n'est pas disponible sur cet appareil."))
    const v = s.getVoices().filter((x) => /^fr/i.test(x.lang)), u = new SpeechSynthesisUtterance(t)
    u.lang = 'fr-FR'; u.voice = v.find((x) => FEMMES.test(x.name)) ?? v[0] ?? null; u.rate = 0.8
    const g = setTimeout(() => { s.cancel(); ko(new Error('La voix ne répond pas sur cet appareil.')) }, 2500)
    u.onstart = () => clearTimeout(g); u.onend = () => { clearTimeout(g); ok() }
    u.onerror = (e) => { clearTimeout(g); /interrupted|canceled/.test(e.error) ? ok() : ko(new Error('La voix ne répond pas sur cet appareil.')) }
    s.speak(u)
  })
}

/** Joue une suite de sons. Renvoie false si une autre lecture a pris sa place. */
async function lire(etapes: (() => Promise<void>)[]): Promise<boolean> {
  const n = ++tour; taire(); situer(null); reveiller()
  try { for (const e of etapes) { if (n !== tour) return false; await e() } } finally { if (n === tour) situer(null) }
  return n === tour
}
const uneSyllabe = (s: Syllabe) => async () => { const n = tour, b = await son('s:' + s.ph).catch(() => null); if (n !== tour) return; b ? await jouer(b) : await appareil(s.son) }
const unMot = (mot: string, syl: Syllabe[], eclairer: (i: number) => void = () => {}) => async () => {
  const n = tour, b = await son('m:' + mot.toLowerCase().replace(/’/g, "'")).catch(() => null); if (n !== tour) return
  if (b) {
    // Un seul enregistrement pour tout le mot : on allume chaque syllabe au moment calculé, retard du haut-parleur compris
    const retard = (ctx!.outputLatency || ctx!.baseLatency || 0) * 1000
    if (syl.length) coupes(b.getChannelData(0), b.sampleRate, syl.map((s) => s.ph)).forEach((s, i) => setTimeout(() => { if (n === tour) eclairer(i) }, s * 1000 + retard))
    return jouer(b)
  }
  const l = await Promise.all(syl.map((s) => son('s:' + s.ph).catch(() => null))); if (n !== tour) return
  if (l.some((x) => !x)) { eclairer(-1); return appareil(mot) }
  for (const [i, x] of l.entries()) { if (n !== tour) return; eclairer(i); await jouer(x!) }
}
export const direSyllabe = (s: Syllabe) => lire([uneSyllabe(s)])
export const direMot = (mot: string, eclairer?: (i: number) => void) => lire([unMot(mot, Lecture.mot(mot), eclairer)])
/** Lit un message mot après mot, avec une pause à la ponctuation. `cle` dit quel texte éclairer à l'écran. */
export function direPhrase(t: string, cle = ''): Promise<boolean> {
  const e: (() => Promise<void>)[] = []
  for (const [i, x] of Lecture.phrase(t).entries()) {
    if (x.mot !== undefined) { e.push(unMot(x.mot, x.syl, (syl) => situer({ cle, mot: i, syl })), () => attendre(40)); continue }
    for (const m of x.txt.matchAll(/\d+|[,;:]|[.!?…\n]+/g)) e.push(/\d/.test(m[0]) ? (Number(m[0]) <= 100 ? unMot(String(Number(m[0])), []) : () => appareil(m[0])) : () => attendre(/[,;:]/.test(m[0]) ? 220 : 420))
  }
  return lire(e)
}
export function arreterVoix() { tour++; taire(); situer(null) }
