import { b64, deB64 } from './securite.ts'
import type { Env } from './outils.ts'

export type Abonnement = { point: string; p256dh: string; auth: string }
export type Notif = { titre: string; texte: string; vers: string; genre: string; nb?: number }
const enc = new TextEncoder()

/** Le serveur n'écrit qu'aux vrais services de notification, jamais à une adresse choisie par un visiteur. */
export function pointValide(u: unknown): u is string {
  try {
    const x = new URL(String(u)), h = x.hostname
    return x.protocol === 'https:' && !x.port && String(u).length < 1000 && (h === 'fcm.googleapis.com' || ['.push.apple.com', '.push.services.mozilla.com', '.notify.windows.com'].some((f) => h.endsWith(f)))
  } catch { return false }
}

const hkdf = async (ikm: Uint8Array, sel: Uint8Array, info: Uint8Array, n: number) =>
  new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: sel, info }, await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), n * 8))
const coller = (...p: Uint8Array[]) => { const r = new Uint8Array(p.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of p) { r.set(x, i); i += x.length } return r }

/** Chiffre la notification pour ce seul appareil (RFC 8291) : Google ou Apple la transportent sans pouvoir la lire. */
export async function chiffrer(a: Abonnement, message: string): Promise<Uint8Array> {
  const eux = deB64(a.p256dh), secret = deB64(a.auth)
  const moi = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])) as CryptoKeyPair
  const pub = new Uint8Array((await crypto.subtle.exportKey('raw', moi.publicKey)) as ArrayBuffer)
  const cleEux = await crypto.subtle.importKey('raw', eux, { name: 'ECDH', namedCurve: 'P-256' }, false, [])
  const commun = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: cleEux } as unknown as SubtleCryptoDeriveKeyAlgorithm, moi.privateKey, 256))
  const ikm = await hkdf(commun, secret, coller(enc.encode('WebPush: info\0'), eux, pub), 32)
  const sel = crypto.getRandomValues(new Uint8Array(16))
  const cle = await hkdf(ikm, sel, enc.encode('Content-Encoding: aes128gcm\0'), 16)
  const iv = await hkdf(ikm, sel, enc.encode('Content-Encoding: nonce\0'), 12)
  const aes = await crypto.subtle.importKey('raw', cle, 'AES-GCM', false, ['encrypt'])
  const corps = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aes, coller(enc.encode(message), new Uint8Array([2]))))
  return coller(sel, new Uint8Array([0, 0, 16, 0, pub.length]), pub, corps)
}

async function signature(env: Env, point: string): Promise<string> {
  const p = deB64(env.VAPID_PUBLIC!)
  const cle = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: b64(p.slice(1, 33)), y: b64(p.slice(33, 65)), d: env.VAPID_PRIVE! }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign'])
  const t = b64(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))) + '.' + b64(enc.encode(JSON.stringify({ aud: new URL(point).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: env.VAPID_CONTACT })))
  return `vapid t=${t}.${b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, cle, enc.encode(t)))}, k=${env.VAPID_PUBLIC}`
}

/** Renvoie false si l'appareil n'existe plus. */
export async function pousser(env: Env, a: Abonnement, n: Notif): Promise<boolean> {
  if (!env.VAPID_PUBLIC || !env.VAPID_PRIVE) return true
  try {
    const r = await fetch(a.point, { method: 'POST', redirect: 'manual', body: await chiffrer(a, JSON.stringify(n)), headers: { authorization: await signature(env, a.point), 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: '86400', urgency: 'high' } })
    return r.status !== 404 && r.status !== 410
  } catch { return true }
}
