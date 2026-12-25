// Tout passe par le serveur : le navigateur ne connaît aucune clé et ne décide d'aucun droit.
export class ErreurApi extends Error { statut: number; constructor(statut: number, m: string) { super(m); this.statut = statut } }
let surPerte = () => {}
export const quandSessionPerdue = (f: () => void) => { surPerte = f }

export async function appel<T = { ok: true }>(methode: string, chemin: string, corps?: unknown): Promise<T> {
  const form = corps instanceof FormData
  let r: Response
  try { r = await fetch('/api' + chemin, { method: methode, body: corps === undefined ? undefined : form ? corps : JSON.stringify(corps), headers: corps === undefined || form ? {} : { 'content-type': 'application/json' } }) } catch { throw new ErreurApi(0, 'Pas de connexion. Réessaie dans un moment.') }
  const j = await r.json().catch(() => ({}))
  if (!r.ok) { if ((r.status === 401 || r.status === 423) && !/^\/(appareil|compte)\//.test(chemin)) surPerte(); throw new ErreurApi(r.status, j.erreur ?? "Quelque chose n'a pas marché.") }
  return j
}
export const lire = <T,>(c: string) => appel<T>('GET', c)
export const poster = <T = { ok: true }>(c: string, b: unknown = {}) => appel<T>('POST', c, b)

export type Moi = { role: 'visiteur'; installe: boolean } | { role: 'adulte'; ouvert: boolean; prenom: string; avatar: number } | { role: 'enfant'; ouvert: boolean; reste: number; pause: boolean; prenom: string; avatar: number }
export type Media = { id: string; genre: 'photo' | 'video' }
export type Msg = { id: number; conv: string; auteur: string; texte: string; etat: 'ok' | 'attente' | 'refuse'; cree: number; media: Media | null; nonRemis: boolean; aDecider: boolean; pour: string[]; attendParent: boolean; nonMontre: boolean; recolle: string; refusPar: string; modifie: boolean; supprime: number | null; versions: { texte: string; cree: number }[] }
export type Conv = { id: string; type: 'prive' | 'groupe'; nom: string; cree: number; membres: string[]; dedans: boolean; entreParents: boolean; attendre: number; nonLus: number; dernier: Msg | null; peutEcrire: boolean }
export type Aides = { lire: boolean; ecrire: boolean; proposer: boolean; corriger: boolean; ia: boolean }
export type Contact = { id: string; prenom: string; avatar: number; genre: 'adulte' | 'enfant'; etat: 'ok' | 'attente' | 'bloque'; email?: string; parents?: string; accordAutre: boolean }
export type Fiche = { id: string; prenom: string; avatar: number; etat: 'actif' | 'pause'; aides: Aides; principal: boolean; contacts: Contact[]; parents: { id: string; prenom: string; avatar: number; etat: 'ok' | 'attente'; principal: boolean; email: string }[]; suite: number; ecran: { limite: number; pause: number; utilise: number; jusqua: number }; appareils: { sid: string; libelle: string; vu: number }[]; mots: { bannis: string[]; alertes: string[] } }
export type Decide = { id: number; enfant: string; auteur: string; conv: string; texte: string; media: Media | null; quoi: 'message' | 'photo' | 'vidéo'; oui: boolean; par: string; parMoi: boolean; cree: number }
export type Alerte = { id: string; enfant: string; genre: 'banni' | 'alerte' | 'acces'; auteur: string | null; conv: string | null; texte: string; mots: string[]; cree: number; lu: boolean }
type Base = { conversations: Conv[]; joignables: string[]; personnes: Record<string, { prenom: string; avatar: number; genre: 'adulte' | 'enfant' }> }
export type EtatEnfant = Base & { moi: { id: string; prenom: string; pseudo: string; avatar: number; genre: 'enfant' }; aides: Aides }
export type EtatAdulte = Base & { moi: { id: string; prenom: string; avatar: number; genre: 'adulte'; email: string; corriger: boolean }; enfants: Fiche[]; demandes: Msg[]; historique: Decide[]; alertes: Alerte[]; ia: boolean }
export type Etat = EtatEnfant | EtatAdulte

export const quoi = (e: Etat, id: string | null) => (id && e.personnes[id]) || { prenom: 'Ancien contact', avatar: 0, genre: 'adulte' as const }
export const nomConv = (e: Etat, c: Conv) => (c.type === 'groupe' ? c.nom : c.membres.filter((m) => m !== e.moi.id).map((m) => quoi(e, m).prenom).join(' et '))
export const heure = (t: number) => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
export function jour(t: number) {
  const d = new Date(t), a = new Date(), h = new Date(a.getFullYear(), a.getMonth(), a.getDate() - 1)
  return d.toDateString() === a.toDateString() ? "Aujourd'hui" : d.toDateString() === h.toDateString() ? 'Hier' : d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
}

/** Prépare une photo (réduite, refaite sans ses infos cachées) ou vérifie une vidéo. */
export async function preparerFichier(f: File): Promise<{ genre: 'photo' | 'video'; blob: Blob; url: string }> {
  if (f.type.startsWith('video/')) { if (f.size > 15 * 1024 * 1024) throw new Error('Cette vidéo est trop lourde (15 Mo maximum).'); return { genre: 'video', blob: f, url: URL.createObjectURL(f) } }
  const src = URL.createObjectURL(f), im = new Image(); im.src = src
  try { await im.decode() } catch { throw new Error('Cette photo ne peut pas être lue.') }
  const k = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas')
  c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); c.getContext('2d')!.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(src)
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.82))
  if (!blob) throw new Error('Cette photo ne peut pas être lue.')
  return { genre: 'photo', blob, url: URL.createObjectURL(blob) }
}
