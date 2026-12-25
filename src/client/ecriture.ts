// Idées de mots pendant l'écriture : le dictionnaire de CP d'abord, l'IA ensuite si un parent l'a activée.
import Lecture from '../partage/lecture.js'
import { MOTS_CP } from '../partage/dictionnaire.ts'
import { sansFautes } from '../partage/fautes.ts'
import { plat } from '../partage/mots.ts'
import { poster } from './api.ts'

export type Idee = { de: string; par: string }
const connus = new Set(MOTS_CP), parSon = new Map<string, string[]>()
for (const w of MOTS_CP) { const k = Lecture.cle(w); parSon.has(k) ? parSon.get(k)!.push(w) : parSon.set(k, [w]) }
export const motsDe = (t: string) => [...t.matchAll(Lecture.MOT)].map((m) => m[0])

function ecart(a: string, b: string): number {
  let p = [...Array(b.length + 1).keys()]
  for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1] ? 1 : 0)); p = c }
  return p[b.length]
}
export const connu = (w: string, prenoms: string[]) => connus.has(w.toLowerCase().replace(/’/g, "'")) || prenoms.some((p) => p.toLowerCase() === w.toLowerCase())
/** « mézon » se prononce comme « maison » : c'est sans doute ce mot-là. */
function chercher(brut: string, prenoms: string[]): string | null {
  const w = brut.toLowerCase().replace(/’/g, "'")
  if (w.length < 2 || connu(brut, prenoms)) return null
  const k = Lecture.cle(w); let c = parSon.get(k); const pareil = !!c
  if (!c && k.length > 3) { c = []; for (const [k2, l] of parSon) if (Math.abs(k2.length - k.length) < 2 && k2[0] === k[0] && ecart(k, k2) === 1) c.push(...l) }
  if (!c?.length) return null
  const best = [...c].sort((a, b) => ecart(plat(w), plat(a)) - ecart(plat(w), plat(b)) || ecart(w, a) - ecart(w, b))[0]
  if (!pareil && ecart(w, best) > Math.max(3, w.length / 2 + 1)) return null
  return /^\p{Lu}/u.test(brut) ? best[0].toUpperCase() + best.slice(1) : best
}
export const remplacer = (t: string, i: Idee) => { let fait = false; return t.replace(Lecture.MOT, (m) => (!fait && m === i.de ? ((fait = true), i.par) : m)) }
export function corrigerLocal(t: string, prenoms: string[]) {
  let phrase = t; const mots: Idee[] = []
  for (const m of new Set(motsDe(t))) { const par = chercher(m, prenoms); if (par && par !== m) { const i = { de: m, par }; mots.push(i); phrase = remplacer(phrase, i) } }
  return { phrase, mots }
}
const memoire = new Map<string, { phrase: string; mots: Idee[] }>(); let pause = 0
/** Même phrase, à l'apostrophe ou aux espaces près ? */
const net = (t: string) => t.replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim()
/** Relit le message d'un adulte. Rend null s'il n'y a rien à corriger, et abandonne si l'IA tarde trop. */
export async function relireAdulte(t: string): Promise<string | null> {
  let phrase = t
  try { phrase = (await Promise.race([corrigerIA(t), new Promise<never>((_, ko) => setTimeout(() => ko(new Error('lent')), 9000))])).phrase } catch (e) { if (net(sansFautes(t)) === net(t)) throw e }
  phrase = sansFautes(phrase) // ce que l'IA aurait laissé passer
  return net(phrase) === net(t) ? null : phrase
}
export async function corrigerIA(t: string) {
  if (memoire.has(t)) return memoire.get(t)!
  if (Date.now() < pause) throw new Error('pause')
  try { const r = await poster<{ phrase: string; mots: Idee[] }>('/aide/corriger', { texte: t }); if (memoire.size > 50) memoire.clear(); memoire.set(t, r); return r } catch (e) { pause = Date.now() + 20_000; throw e }
}
