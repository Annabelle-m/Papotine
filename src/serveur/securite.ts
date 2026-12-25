import { refuser } from './outils.ts'

const enc = new TextEncoder()
export const b64 = (o: ArrayBuffer | Uint8Array) => { let s = ''; for (const x of o instanceof Uint8Array ? o : new Uint8Array(o)) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') }
export const deB64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))

/** Jeton impossible à deviner (256 bits). La base ne garde que son empreinte. */
export const jeton = () => b64(crypto.getRandomValues(new Uint8Array(32)))
export const empreinte = async (s: string) => b64(await crypto.subtle.digest('SHA-256', enc.encode(s)))

/** Code court à recopier à la main, sans caractères qui se ressemblent. */
export function codeLisible(n: number): string {
  const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789' // 31 signes
  let s = ''
  while (s.length < n) for (const x of crypto.getRandomValues(new Uint8Array(n))) if (x < 248 && s.length < n) s += A[x % 31]
  return s
}

/* Secrets (mot de passe, code parent, images) : PBKDF2 avec sel, plus un « poivre » gardé hors de la base.
   Une copie volée de la base ne suffit donc pas pour essayer des mots de passe.
   Cloudflare limite un calcul à 100 000 tours : on en enchaîne plusieurs. */
const TOURS = 100_000
async function deriver(poivre: string, secret: string, sel: Uint8Array, passes: number): Promise<Uint8Array> {
  const h = await crypto.subtle.importKey('raw', enc.encode(poivre), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  let k = new Uint8Array(await crypto.subtle.sign('HMAC', h, enc.encode(secret.normalize('NFC'))))
  for (let i = 0; i < passes; i++) {
    const cle = await crypto.subtle.importKey('raw', k, 'PBKDF2', false, ['deriveBits'])
    k = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: sel, iterations: TOURS }, cle, 256))
  }
  return k
}
export async function hacher(poivre: string, secret: string, passes = 6): Promise<string> {
  const sel = crypto.getRandomValues(new Uint8Array(16))
  return `${passes}$${b64(sel)}$${b64(await deriver(poivre, secret, sel, passes))}`
}
export async function verifier(poivre: string, secret: string, garde: string | null | undefined): Promise<boolean> {
  // Compte inconnu : on calcule quand même, pour que la durée ne révèle rien
  const [p, sel, attendu] = (garde ?? `6$${b64(new Uint8Array(16))}$${b64(new Uint8Array(32))}`).split('$')
  const r = await deriver(poivre, secret, deB64(sel), Number(p))
  return egal(r, deB64(attendu)) && !!garde
}
export function egal(a: Uint8Array, b: Uint8Array): boolean {
  let d = a.length ^ b.length
  for (let i = 0; i < a.length; i++) d |= a[i] ^ (b[i % b.length] ?? 0)
  return d === 0
}
export const egalTexte = async (a: string, b: string) => egal(enc.encode(await empreinte(a)), enc.encode(await empreinte(b)))

const COURANTS = ['motdepasse', 'password', 'azertyuiop', 'qwertyuiop', '1234567890', '0123456789', 'papotine', 'bonjour123', 'jetaime']
export function verifierForce(mdp: unknown): string {
  if (typeof mdp !== 'string' || mdp.length < 10) return refuser(400, 'Le mot de passe doit avoir au moins 10 caractères.')
  if (mdp.length > 200) return refuser(400, 'Le mot de passe est trop long.')
  const m = mdp.toLowerCase()
  if (new Set(m).size < 5 || COURANTS.some((c) => m.includes(c) && m.length < c.length + 6)) return refuser(400, 'Ce mot de passe est trop facile à deviner.')
  return mdp
}

/* Témoin de session : illisible par le JavaScript de la page, jamais envoyé depuis un autre site */
const NOM = '__Host-papotine'
export const temoin = (v: string, dureeS: number) => `${NOM}=${v}; Path=/; Max-Age=${dureeS}; HttpOnly; Secure; SameSite=Strict`
export const lireTemoin = (req: Request) => (req.headers.get('cookie') ?? '').split(/;\s*/).find((c) => c.startsWith(NOM + '='))?.slice(NOM.length + 1) || null
