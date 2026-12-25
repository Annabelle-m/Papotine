import { appel, lire, poster } from './api.ts'

const deB64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
export const enregistrerSW = () => { if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {}) }
export type EtatNotif = 'actives' | 'possibles' | 'bloquees' | 'installer' | 'absentes'

export async function etatNotif(): Promise<EtatNotif> {
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return ios ? 'installer' : 'absentes'
  if (Notification.permission === 'denied') return 'bloquees'
  const a = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()
  return a && Notification.permission === 'granted' ? 'actives' : 'possibles'
}
const donner = (a: PushSubscription) => { const j = a.toJSON(); return poster('/push', { point: a.endpoint, p256dh: j.keys?.p256dh, auth: j.keys?.auth }) }
export async function activerNotif() {
  if ((await Notification.requestPermission()) !== 'granted') throw new Error("Les notifications n'ont pas été autorisées.")
  const { cle } = await lire<{ cle: string | null }>('/push')
  if (!cle) throw new Error('Les notifications ne sont pas configurées sur le serveur.')
  const reg = await navigator.serviceWorker.ready
  await donner((await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: deB64(cle) })))
}
export async function couperNotif() { await (await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription())?.unsubscribe(); await appel('DELETE', '/push') }
/** À l'ouverture : l'abonnement suit la personne connectée sur cet appareil. */
export async function reprendreNotif() { try { if ((await etatNotif()) !== 'actives') return; const a = await (await navigator.serviceWorker.ready).pushManager.getSubscription(); if (a) await donner(a) } catch { /* sans gravité */ } }

/** Le petit rond rouge sur l'icône de l'écran d'accueil. Une discussion lue retire aussi sa notification (et donc le point sur Android). */
export async function pastille(nonLus: number, encore: string[] = []) {
  try {
    if ('setAppBadge' in navigator) await (nonLus ? navigator.setAppBadge(nonLus) : navigator.clearAppBadge())
    const reg = await navigator.serviceWorker?.getRegistration()
    for (const n of (await reg?.getNotifications()) ?? []) if (n.tag.startsWith('message#discussion-') && !encore.some((c) => n.tag.endsWith(c))) n.close()
  } catch { /* sans gravité */ }
}
