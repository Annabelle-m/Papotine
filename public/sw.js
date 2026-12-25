// Reçoit les notifications, même quand l'appli est fermée. Ne garde aucune copie des messages.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
self.addEventListener('push', (e) => {
  let n = {}
  try { n = e.data.json() } catch { /* notification vide */ }
  // La pastille sur l'icône : le nombre de messages non lus, compté par le serveur
  if (Number.isInteger(n.nb) && self.navigator.setAppBadge) e.waitUntil(self.navigator.setAppBadge(n.nb).catch(() => {}))
  e.waitUntil(self.registration.showNotification(n.titre || 'Papotine', { body: n.texte || "Il y a du nouveau.", icon: '/icone-192.png', badge: '/icone-192.png', tag: (n.genre || '') + (n.vers || ''), renotify: true, data: n.vers || '' }))
})
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const vers = typeof e.notification.data === 'string' && e.notification.data.startsWith('#') ? e.notification.data : ''
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then((l) => { if (l[0]) { l[0].postMessage({ vers }); return l[0].focus() } return self.clients.openWindow('/' + vers) }))
})
