import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { Navigateur, demarrer, envoi, image } from './aide.mjs'

let s, maman, lou, mamie, papaLeo, leo, louId, leoId, mamieId, mamanId, discMamie, discMaman, louInfo
const MDP = 'Soleil-du-matin-7', refuse = (r, statut, quoi) => assert.equal(r.statut, statut, `${quoi ?? ''} ${JSON.stringify(r)}`)
const ouvrir = (n, images = [0, 4, 5]) => n.post('/api/appareil/ouvrir', { images })
async function inviter(parent, enfant, type, invite, inscription, corps = {}) {
  const { lien } = await parent.post(`/api/enfants/${enfant}/invitations`, { type }), jeton = lien.split('=')[1]
  if (inscription) refuse(await invite.post('/api/inscription', { ...inscription, mdp: MDP, invitation: jeton }), 200)
  return { jeton, accepter: (c = corps) => invite.post('/api/invitation/accepter', { jeton, ...c }) }
}
before(async () => { s = await demarrer(8811); [maman, lou, mamie, papaLeo, leo] = Array.from({ length: 5 }, () => new Navigateur(s.url)) })
after(() => s?.arreter())

test("le premier compte demande le code d'installation, les suivants une invitation", async () => {
  refuse(await maman.post('/api/inscription', { prenom: 'Maman', email: 'maman@test.fr', mdp: MDP, installation: 'faux' }), 403)
  refuse(await maman.post('/api/inscription', { prenom: 'Maman', email: 'maman@test.fr', mdp: 'court', installation: 'code-de-test' }), 400)
  const r = await maman.post('/api/inscription', { prenom: 'Maman', email: 'maman@test.fr', mdp: MDP, installation: 'code-de-test' })
  refuse(r, 200); assert.match(r.secours, /^(\w{5}-){3}\w{5}$/); maman.secours = r.secours
  assert.match(maman.dernierTemoin, /^__Host-papotine=.+HttpOnly; Secure; SameSite=Strict/)
  refuse(await new Navigateur(s.url).post('/api/inscription', { prenom: 'Intrus', email: 'x@test.fr', mdp: MDP, installation: 'code-de-test' }), 403)
  mamanId = (await maman.get('/api/etat')).moi.id
})

test("l'enfant : appareil associé par un code à usage unique, puis 3 images", async () => {
  const e = await maman.post('/api/enfants', { prenom: 'Lou', images: [0, 4, 5], code: 'maman-2026' }); refuse(e, 200); louId = e.id
  refuse(await maman.post('/api/enfants', { prenom: 'Zoé', images: [0, 4, 99], code: 'maman-2026' }), 400)
  const { code } = await maman.post(`/api/enfants/${louId}/appareil`)
  refuse(await lou.post('/api/appareil/associer', { code: 'AAAA-AAAA' }), 403)
  refuse(await lou.post('/api/appareil/associer', { code: code.toLowerCase() }), 200)
  refuse(await new Navigateur(s.url).post('/api/appareil/associer', { code }), 403, 'code réutilisé')
  const m = await lou.get('/api/moi'); assert.deepEqual([m.role, m.ouvert, m.prenom], ['enfant', false, 'Lou'])
  refuse(await lou.get('/api/etat'), 423, 'verrouillé'); refuse(await lou.get('/api/direct'), 423)
  refuse(await ouvrir(lou, [4, 0, 5]), 403, "l'ordre compte"); refuse(await ouvrir(lou), 200)
  louInfo = await lou.get('/api/etat'); assert.equal(louInfo.moi.prenom, 'Lou')
  assert.equal(JSON.stringify(louInfo).includes('@'), false, 'aucune adresse e-mail côté enfant'); for (const k of ['enfants', 'alertes', 'demandes', 'mots']) assert.equal(k in louInfo, false)
})

test("l'enfant n'a accès à aucune action de parent", async () => {
  for (const [m, c, b] of [['POST', '/api/enfants', {}], ['PATCH', `/api/enfants/${louId}`, { aide: 'ia', valeur: true }], ['POST', `/api/enfants/${louId}/code`, { code: '123456' }], ['POST', `/api/enfants/${louId}/images`, {}], ['POST', `/api/enfants/${louId}/appareil`, {}], ['POST', `/api/enfants/${louId}/invitations`, { type: 'proche' }], ['POST', `/api/enfants/${louId}/contacts/${mamanId}`, { etat: 'ok' }], ['PUT', `/api/enfants/${louId}/mots`, { liste: 'bannis', mots: [] }], ['POST', '/api/messages/1/decision', { oui: true }], ['DELETE', '/api/conversations/x', undefined], ['PATCH', '/api/conversations/x', {}], ['POST', '/api/invitation/accepter', {}], ['PATCH', '/api/profil', {}], ['POST', '/api/supprimer-compte', {}], ['POST', '/api/deconnexion', {}]])
    refuse(await lou.f(m, c, b), 423, `${m} ${c}`)
  refuse(await lou.post('/api/enfant/aides', { aide: 'ia', valeur: true }), 400)
  refuse(await lou.get('/api/nimportequoi'), 404)
})

test('les images se changent en les choisissant deux fois, le code parent dépanne', async () => {
  refuse(await lou.post('/api/enfant/images', { images: [1, 2, 3], encore: [1, 2, 4] }), 400)
  refuse(await lou.post('/api/enfant/images', { images: [1, 2, 3], encore: [1, 2, 3] }), 200)
  await lou.post('/api/appareil/fermer'); refuse(await lou.get('/api/etat'), 423)
  refuse(await ouvrir(lou), 403, 'anciennes images'); refuse(await ouvrir(lou, [1, 2, 3]), 200)
  await lou.post('/api/appareil/fermer'); refuse(await lou.post('/api/appareil/ouvrir', { code: 'maman-2025' }), 403); refuse(await lou.post('/api/appareil/ouvrir', { code: 'maman-2026' }), 200)
  refuse(await lou.post('/api/enfant/images', { images: [0, 4, 5], encore: [0, 4, 5] }), 200)
  refuse(await maman.post(`/api/enfants/${louId}/code`, { code: 'nouveau-code', mdp: 'faux' }), 403); refuse(await maman.post(`/api/enfants/${louId}/code`, { code: 'nouveau-code', mdp: MDP }), 200)
  await lou.post('/api/appareil/fermer'); refuse(await lou.post('/api/appareil/ouvrir', { code: 'maman-2026' }), 403); refuse(await lou.post('/api/appareil/ouvrir', { code: 'nouveau-code' }), 200)
})

test("un proche accepte l'invitation, mais n'écrit qu'après confirmation du parent", async () => {
  const i = await inviter(maman, louId, 'proche', mamie, { prenom: 'Mamie Jo', email: 'mamie@test.fr' })
  refuse(await i.accepter(), 200); refuse(await i.accepter(), 404, 'invitation réutilisée'); mamieId = (await mamie.get('/api/etat')).moi.id
  refuse(await mamie.post('/api/conversations', { membres: [louId] }), 403); refuse(await lou.post('/api/conversations', { membres: [mamieId] }), 403)
  assert.equal(JSON.stringify(await lou.get('/api/etat')).includes('Mamie'), false, "l'enfant ne voit pas une demande en attente")
  refuse(await mamie.post(`/api/enfants/${louId}/contacts/${mamieId}`, { etat: 'ok' }), 404, 'elle ne peut pas se confirmer elle-même')
  refuse(await maman.post(`/api/enfants/${louId}/contacts/${mamieId}`, { etat: 'ok' }), 200)
  const c = await lou.post('/api/conversations', { membres: [mamieId] }); refuse(c, 200); discMamie = c.id
  assert.equal((await mamie.post('/api/conversations', { membres: [louId] })).id, discMamie, 'une seule discussion privée')
  refuse(await maman.post(`/api/enfants/${louId}/contacts/${crypto.randomUUID()}`, { etat: 'ok' }), 404)
})

test("deux enfants : l'accord des deux familles est obligatoire", async () => {
  const i = await inviter(maman, louId, 'enfant', papaLeo, { prenom: 'Papa de Léo', email: 'papa@test.fr' })
  leoId = (await papaLeo.post('/api/enfants', { prenom: 'Léo', images: [6, 7, 8], code: 'papa-2026' })).id
  refuse(await i.accepter({ enfant: louId }), 404, "l'enfant d'un autre"); refuse(await i.accepter({ enfant: leoId }), 200)
  await leo.post('/api/appareil/associer', { code: (await papaLeo.post(`/api/enfants/${leoId}/appareil`)).code }); refuse(await ouvrir(leo, [6, 7, 8]), 200)
  refuse(await leo.post('/api/conversations', { membres: [louId] }), 403); refuse(await maman.post(`/api/enfants/${louId}/contacts/${leoId}`, { etat: 'ok' }), 200); refuse(await leo.post('/api/conversations', { membres: [louId] }), 200)
  // Mamie est un contact de Lou, pas de Léo
  refuse(await lou.post('/api/conversations', { membres: [leoId, mamieId] }), 403, 'groupe interdit'); refuse(await mamie.post('/api/conversations', { membres: [leoId] }), 403); refuse(await maman.post('/api/conversations', { membres: [leoId] }), 403)
  assert.equal((await mamie.get('/api/etat')).joignables.includes(leoId), false)
})

test('chacun ne lit que ses discussions, le parent lit celles de son enfant', async () => {
  refuse(await lou.post(`/api/conversations/${discMamie}/messages`, { texte: 'Coucou mamie !' }), 200)
  for (const n of [mamie, maman, lou]) assert.equal((await n.get(`/api/conversations/${discMamie}/messages`)).messages.at(-1).texte, 'Coucou mamie !')
  for (const n of [papaLeo, leo]) { refuse(await n.get(`/api/conversations/${discMamie}/messages`), 404); refuse(await n.post(`/api/conversations/${discMamie}/messages`, { texte: 'x' }), 404) }
  refuse(await new Navigateur(s.url).get(`/api/conversations/${discMamie}/messages`), 401)
  refuse(await papaLeo.f('DELETE', `/api/conversations/${discMamie}`), 404); refuse(await lou.f('DELETE', `/api/conversations/${discMamie}`), 423); refuse(await papaLeo.f('PATCH', `/api/enfants/${louId}`, { etat: 'pause' }), 404)
})

test("mots bannis masqués pour l'enfant, alertes avec le vrai texte pour le parent seulement", async () => {
  await lou.post(`/api/conversations/${discMamie}/messages`, { texte: "t'es un IDIIIOT, i.d.i.o.t !" })
  const m = (await lou.get(`/api/conversations/${discMamie}/messages`)).messages.at(-1); assert.equal(m.texte, "t'es un ***, *** !")
  await mamie.post(`/api/conversations/${discMamie}/messages`, { texte: "C'est un sec\u200Bret, appelle le 06 12 34 56 78" })
  const { alertes: a, demandes } = await maman.get('/api/etat'); assert.match(demandes.at(-1).texte, /secret, appelle/); assert.match(a[0].texte, /IDIIIOT/); assert.equal(a[0].genre, 'banni')
  assert.equal((await papaLeo.get('/api/etat')).alertes.length, 0); assert.equal((await mamie.get('/api/etat')).alertes.length, 0)
  refuse(await papaLeo.post(`/api/alertes/${a[0].id}/vu`), 404)
  refuse(await maman.f('PUT', `/api/enfants/${louId}/mots`, { liste: 'bannis', mots: ['Patate', 'patate', '', 7] }), 200)
  assert.deepEqual((await maman.get('/api/etat')).enfants[0].mots.bannis, ['Patate'])
  await lou.post(`/api/conversations/${discMamie}/messages`, { texte: 'grosse patâtes' }); assert.equal((await mamie.get(`/api/conversations/${discMamie}/messages`)).messages.at(-1).texte, 'grosse ***')
})

test("photo d'un enfant : personne ne la voit avant l'accord d'un parent", async () => {
  const photo = () => lou.f('POST', `/api/conversations/${discMamie}/media`, envoi(image(), 'image/jpeg', 'mon dessin'))
  const p = await photo(); refuse(p, 200); assert.equal(p.etat, 'attente')
  assert.equal((await mamie.get(`/api/conversations/${discMamie}/messages`)).messages.some((x) => x.id === p.id), false)
  refuse(await mamie.get(`/api/medias/${p.media.id}`), 404); refuse(await papaLeo.get(`/api/medias/${p.media.id}`), 404)
  refuse(await mamie.post(`/api/messages/${p.id}/decision`, { oui: true }), 404); refuse(await papaLeo.post(`/api/messages/${p.id}/decision`, { oui: true }), 404)
  assert.equal((await maman.get('/api/etat')).demandes.at(-1).id, p.id); assert.equal((await maman.brut('GET', `/api/medias/${p.media.id}`)).status, 200)
  refuse(await maman.post(`/api/messages/${p.id}/decision`, { oui: true }), 200); refuse(await maman.post(`/api/messages/${p.id}/decision`, { oui: false }), 404, 'déjà décidé')
  const r = await mamie.brut('GET', `/api/medias/${p.media.id}`), o = Buffer.from(await r.arrayBuffer()); assert.equal(r.status, 200); assert.equal(o.includes('GPS'), false, 'position GPS effacée'); assert.equal(o.at(-1), 0xd9)
  assert.equal((await mamie.get('/api/etat')).conversations.find((c) => c.id === discMamie).nonLus > 0, true)
  const q = await photo(); await maman.post(`/api/messages/${q.id}/decision`, { oui: false }); refuse(await maman.get(`/api/medias/${q.media.id}`), 404, 'photo refusée effacée'); assert.equal((await lou.get(`/api/conversations/${discMamie}/messages`)).messages.at(-1).etat, 'refuse')
})

test('fichiers piégés refusés, vidéo nettoyée et lue par morceaux', async () => {
  const c = `/api/conversations/${discMamie}/media`
  for (const [o, t] of [['<svg onload=alert(1)>', 'image/svg+xml'], ['<html><script>1</script>', 'image/jpeg'], ['MZ\x90', 'video/mp4']]) refuse(await mamie.f('POST', c, envoi(o, t)), 415)
  const boite = (t, ...x) => { const b = Buffer.concat(x), h = Buffer.alloc(8); h.writeUInt32BE(b.length + 8); h.write(t, 4); return Buffer.concat([h, b]) }
  const v = Buffer.concat([boite('ftyp', Buffer.from('isom0000')), boite('moov', boite('mvhd', Buffer.alloc(20)), boite('udta', Buffer.from('+44.8378-000.5792/'))), boite('mdat', Buffer.alloc(1_500_000, 7))])
  const m = await mamie.f('POST', c, envoi(v, 'video/mp4')); refuse(m, 200); assert.equal(m.etat, 'ok', "un adulte autorisé n'a pas besoin d'accord")
  refuse(await lou.get(`/api/medias/${m.media.id}`), 404, "pas avant l'accord du parent"); refuse(await maman.post(`/api/messages/${m.id}/decision`, { oui: true }), 200)
  const r = await lou.brut('GET', `/api/medias/${m.media.id}`, undefined, { range: 'bytes=0-199' }), o = Buffer.from(await r.arrayBuffer()); assert.equal(r.status, 206); assert.equal(o.length, 200); assert.equal(o.includes('44.8378'), false); assert.equal(o.includes('udta'), false)
  const bout = Buffer.from(await (await lou.brut('GET', `/api/medias/${m.media.id}`, undefined, { range: 'bytes=1048570-1048590' })).arrayBuffer()); assert.deepEqual(bout, v.subarray(1048570, 1048591))
  // Trop lourd : refusé avant même d'être lu (la connexion peut être coupée net)
  assert.equal(await mamie.f('POST', c, envoi(Buffer.alloc(16_000_000), 'video/mp4')).then((r) => r.statut, () => 413), 413)
})

test('groupe : un parent inconnu de Léo ne peut pas lui écrire, un contact bloqué est coupé', async () => {
  discMaman = (await lou.post('/api/conversations', { membres: [mamanId] })).id
  const duo = (await lou.post('/api/conversations', { membres: [leoId] })).id
  const m = await maman.post(`/api/conversations/${duo}/messages`, { texte: 'Bonjour les enfants' }); refuse(m, 200)
  assert.equal((await lou.get(`/api/conversations/${duo}/messages`)).messages.length, 1); assert.equal((await leo.get(`/api/conversations/${duo}/messages`)).messages.length, 0, 'Léo ne connaît pas cette adulte')
  const g = await maman.post('/api/conversations', { membres: [louId, mamieId], nom: 'Famille' }); refuse(g, 200); refuse(await maman.f('PATCH', `/api/conversations/${g.id}`, { nom: 'F', membres: [louId, mamanId, mamieId, leoId] }), 403)
  await maman.post(`/api/enfants/${louId}/contacts/${mamieId}`, { etat: 'bloque' })
  refuse(await mamie.get(`/api/conversations/${discMamie}/messages`), 404); refuse(await lou.post(`/api/conversations/${discMamie}/messages`, { texte: 'x' }), 404)
  refuse(await mamie.post(`/api/conversations/${g.id}/messages`, { texte: 'coucou groupe' }), 404, 'coupée aussi du groupe')
  await lou.post(`/api/conversations/${g.id}/messages`, { texte: 'pendant le blocage' })
  const vieux = await inviter(maman, louId, 'proche', mamie); await vieux.accepter(); refuse(await mamie.get(`/api/conversations/${discMamie}/messages`), 404, 'toujours bloquée malgré un nouveau lien')
  await maman.post(`/api/enfants/${louId}/contacts/${mamieId}`, { etat: 'ok' }); refuse(await mamie.get(`/api/conversations/${discMamie}/messages`), 200)
  assert.equal((await mamie.get(`/api/conversations/${g.id}/messages`)).messages.length, 0, 'ce qui a été dit pendant le blocage reste caché')
})

test('un autre site ne peut pas agir, et la page est protégée', async () => {
  refuse(await maman.f('POST', `/api/conversations/${discMaman}/messages`, { texte: 'x' }, { origin: 'https://pirate.example' }), 403)
  refuse(await maman.f('POST', `/api/conversations/${discMaman}/messages`, { texte: 'x'.repeat(1001) }), 400); refuse(await maman.f('POST', `/api/conversations/${discMaman}/messages`, { texte: 'x'.repeat(70_000) }), 413)
  refuse(await maman.post('/api/push', { point: 'https://interne.example/x', p256dh: 'a'.repeat(87), auth: 'a'.repeat(22) }), 400)
  const r = await fetch(s.url + '/'), csp = r.headers.get('content-security-policy') ?? ''; assert.match(csp, /script-src 'self'/); assert.equal(csp.includes('unsafe'), false); assert.equal(r.headers.get('x-frame-options'), 'DENY')
})

test('pause, retrait d\'appareil et déconnexion coupent tout de suite', async () => {
  await maman.f('PATCH', `/api/enfants/${louId}`, { etat: 'pause' }); refuse(await lou.get('/api/etat'), 423); refuse(await ouvrir(lou), 423)
  await maman.f('PATCH', `/api/enfants/${louId}`, { etat: 'actif' }); refuse(await ouvrir(lou), 200)
  const ws = new WebSocket(s.url.replace('http', 'ws') + '/api/direct', { headers: { cookie: lou.temoin, origin: s.url } }), ferme = new Promise((r) => (ws.onclose = r)); await new Promise((r, x) => { ws.onopen = r; ws.onerror = x })
  const recu = new Promise((r) => (ws.onmessage = (e) => r(e.data))); await maman.post(`/api/conversations/${discMaman}/messages`, { texte: 'direct' }); assert.deepEqual(JSON.parse(await recu), { t: 'nouveau', conv: discMaman })
  const a = (await maman.get('/api/etat')).enfants[0].appareils; assert.equal(a.length, 1); refuse(await papaLeo.f('DELETE', `/api/enfants/${louId}/appareils/${a[0].sid}`), 404)
  refuse(await maman.f('DELETE', `/api/enfants/${louId}/appareils/${a[0].sid}`), 200); await ferme; assert.equal((await lou.get('/api/moi')).role, 'visiteur')
})

test('les essais en série sont freinés, même tous en même temps', async () => {
  const { code } = await maman.post(`/api/enfants/${louId}/appareil`); await lou.post('/api/appareil/associer', { code })
  const r = await Promise.all(Array.from({ length: 12 }, (_, i) => ouvrir(lou, [11, 11, i % 12]))); assert.deepEqual([r.filter((x) => x.statut === 403).length, r.filter((x) => x.statut === 429).length], [5, 7])
  refuse(await ouvrir(lou), 429, 'même les bonnes images attendent'); assert.equal((await maman.get('/api/etat')).alertes[0].genre, 'acces')
  refuse(await lou.post('/api/appareil/ouvrir', { code: 'nouveau-code' }), 200, 'le code parent dépanne')
  const p = new Navigateur(s.url), c = []; for (let i = 0; i < 8; i++) c.push((await p.post('/api/connexion', { email: 'maman@test.fr', mdp: 'faux-mot-de-passe' })).statut); assert.deepEqual(c, [403, 403, 403, 403, 403, 403, 429, 429])
})

test('code de secours, changement de mot de passe et suppression', async () => {
  const autre = new Navigateur(s.url); refuse(await autre.post('/api/secours', { email: 'maman@test.fr', secours: 'FAUX', nouveau: 'Nouveau-secret-9' }), 403)
  const r = await autre.post('/api/secours', { email: 'maman@test.fr', secours: maman.secours, nouveau: 'Nouveau-secret-9' }); refuse(r, 200); assert.notEqual(r.secours, maman.secours)
  refuse(await maman.get('/api/etat'), 401, "l'ancienne session est fermée")
  refuse(await autre.post(`/api/enfants/${louId}/supprimer`, { mdp: 'Nouveau-secret-9' }), 200)
  assert.equal((await lou.get('/api/moi')).role, 'visiteur'); refuse(await mamie.get(`/api/conversations/${discMamie}/messages`), 404); assert.equal((await leo.get('/api/etat')).conversations.length, 0)
})
