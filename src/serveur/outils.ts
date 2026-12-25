/** Une réponse d'erreur voulue : tout le reste devient une erreur 500 sans détail. */
export class Refus extends Error {
  statut: number
  constructor(statut: number, message: string) { super(message); this.statut = statut }
}
export const refuser = (statut: number, message: string): never => { throw new Refus(statut, message) }
export const introuvable = () => refuser(404, 'Introuvable.')

export type Env = {
  COEUR: DurableObjectNamespace; ASSETS: Fetcher; AI?: Ai
  MODELE_IA: string; ZONE: string; POIVRE: string; CODE_INSTALLATION: string
  VAPID_PUBLIC?: string; VAPID_PRIVE?: string; VAPID_CONTACT?: string
}

export const json = (corps: unknown, statut = 200, entetes: Record<string, string> = {}) =>
  new Response(JSON.stringify(corps), { status: statut, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...entetes } })

export const maintenant = () => Date.now()
export const MIN = 60_000, HEURE = 60 * MIN, JOUR = 24 * HEURE

/* Lecture prudente de ce qu'envoie le navigateur */
export type Corps = Record<string, unknown>
export function texte(c: Corps, cle: string, max: number, nom = 'Ce champ'): string {
  const v = c[cle]
  // Les caractères invisibles et de contrôle servent surtout à tromper le filtre de mots
  const t = typeof v === 'string' ? v.replace(/[\u0000-\u0009\u000B-\u001F\u007F-\u009F\u00AD\u200B-\u200C\u200E-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u206F\uFEFF]/g, '').normalize('NFC').trim() : ''
  if (!t) refuser(400, `${nom} est vide.`)
  if (t.length > max) refuser(400, `${nom} est trop long.`)
  return t
}
export const entier = (v: unknown, min: number, max: number, defaut: number) => (Number.isInteger(v) && (v as number) >= min && (v as number) <= max ? (v as number) : defaut)
export const id = () => crypto.randomUUID()
