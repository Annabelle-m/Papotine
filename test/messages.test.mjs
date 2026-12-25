import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { createDecipheriv, createECDH, hkdfSync, randomBytes } from 'node:crypto'
import { Navigateur, demarrer, envoi, image } from './aide.mjs'

const MDP = 'Soleil-du-matin-7', attendre = (ms) => new Promise((r) => setTimeout(r, ms)), ok = (r) => { assert.equal(r.statut, 200, JSON.stringify(r)); return r }
let s, maman, mac, lou, mamie, louId, disc
const derniers = async (n) => (await n.get(`/api/conversations/${disc}/messages`)).messages
before(async () => {
  s = await demarrer(8813, 'test/faux-push.ts'); [maman, mac, lou, mamie] = Array.from({ length: 4 }, () => new Navigateur(s.url))
  ok(await maman.post('/api/inscription', { prenom: 'Maman', email: 'm@t.fr', mdp: MDP, installation: 'code-de-test' })); ok(await mac.post('/api/connexion', { email: 'm@t.fr', mdp: MDP }))
  louId = (await maman.post('/api/enfants', { prenom: 'Lou', images: [0, 1, 2], code: 'maman-2026' })).id
  await lou.post('/api/appareil/associer', { code: (await maman.post(`/api/enfants/${louId}/appareil`)).code }); ok(await lou.post('/api/appareil/ouvrir', { images: [0, 1, 2] }))
  const jeton = (await maman.post(`/api/enfants/${louId}/invitations`, { type: 'proche' })).lien.split('=')[1]
  await mamie.post('/api/inscription', { prenom: 'Mamie', email: 'j@t.fr', mdp: MDP, invitation: jeton }); await mamie.post('/api/invitation/accepter', { jeton })
  const mamieId = (await mamie.get('/api/etat')).moi.id; ok(await maman.post(`/api/enfants/${louId}/contacts/${mamieId}`, { etat: 'ok' }))
  disc = (await lou.post('/api/conversations', { membres: [mamieId] })).id
})
after(() => s?.arreter())

test("modifier : tout le monde lit le nouveau texte, seul le parent relit l'ancien", async () => {
  const m = ok(await lou.post(`/api/conversations/${disc}/messages`, { texte: 'Bonjoure mamie' }))
  for (const n of [mamie, maman]) assert.equal((await n.f('PATCH', `/api/messages/${m.id}`, { texte: 'pirate' })).statut, 404, "pas le message d'un autre")
  ok(await lou.f('PATCH', `/api/messages/${m.id}`, { texte: 'Bonjour idiot' }))
  for (const n of [lou, mamie]) { const x = (await derniers(n)).at(-1); assert.deepEqual([x.texte, x.modifie, x.versions], ['Bonjour ***', true, []]) }
  assert.equal((await derniers(maman)).at(-1).versions[0].texte, 'Bonjoure mamie'); assert.equal((await maman.get('/api/etat')).alertes[0].texte, 'Bonjour idiot', 'la modification passe aussi par le filtre')
})

test("supprimer : effacé pour l'enfant et mamie, encore lisible par le parent", async () => {
  const m = ok(await mamie.f('POST', `/api/conversations/${disc}/media`, envoi(image(), 'image/jpeg', 'un secret de mamie')))
  assert.equal((await lou.get('/api/etat')).conversations[0].nonLus, 1)
  for (const n of [lou, maman]) assert.equal((await n.f('DELETE', `/api/messages/${m.id}`)).statut, 404)
  ok(await mamie.f('DELETE', `/api/messages/${m.id}`)); assert.equal((await mamie.f('DELETE', `/api/messages/${m.id}`)).statut, 404); assert.equal((await mamie.f('PATCH', `/api/messages/${m.id}`, { texte: 'x' })).statut, 404)
  for (const n of [lou, mamie]) {
    const x = (await derniers(n)).at(-1); assert.deepEqual([x.texte, x.media, x.versions], ['', null, []]); assert.ok(x.supprime)
    assert.equal((await n.brut('GET', `/api/medias/${m.media.id}`)).status, 404); assert.equal(JSON.stringify(await n.get('/api/etat')).includes('secret de mamie'), false)
  }
  assert.equal((await lou.get('/api/etat')).conversations[0].nonLus, 0)
  assert.equal((await derniers(maman)).at(-1).texte, 'un secret de mamie'); assert.equal((await maman.brut('GET', `/api/medias/${m.media.id}`)).status, 200)
  const p = ok(await lou.f('POST', `/api/conversations/${disc}/media`, envoi(image()))); ok(await lou.f('DELETE', `/api/messages/${p.id}`))
  assert.equal((await maman.get('/api/etat')).demandes.length, 0); assert.equal((await maman.post(`/api/messages/${p.id}/decision`, { oui: true })).statut, 404, 'une photo supprimée ne part plus')
})

test("notification : envoyée sauf si CET appareil montre l'appli, avec le nombre de messages non lus", async () => {
  const cle = createECDH('prime256v1'); cle.generateKeys(); const auth = randomBytes(16)
  ok(await maman.post('/api/push', { point: 'https://fcm.googleapis.com/fcm/send/tel', p256dh: cle.getPublicKey('base64url'), auth: auth.toString('base64url') }))
  const lire = (b) => {
    const c = Buffer.from(b, 'base64'), pub = c.subarray(21, 21 + c[20]), corps = c.subarray(21 + c[20]), h = (k, x, i, n) => Buffer.from(hkdfSync('sha256', k, x, i, n))
    const ikm = h(cle.computeSecret(pub), auth, Buffer.concat([Buffer.from('WebPush: info\0'), cle.getPublicKey(), pub]), 32), sel = c.subarray(0, 16)
    const d = createDecipheriv('aes-128-gcm', h(ikm, sel, 'Content-Encoding: aes128gcm\0', 16), h(ikm, sel, 'Content-Encoding: nonce\0', 12)); d.setAuthTag(corps.subarray(-16))
    return JSON.parse(Buffer.concat([d.update(corps.subarray(0, -16)), d.final()]).subarray(0, -1).toString())
  }
  const direct = async (n, repond) => { const w = new WebSocket(s.url.replace('http', 'ws') + '/api/direct', { headers: { cookie: n.temoin, origin: s.url } }); w.onmessage = (e) => repond && e.data === '{"t":"la"}' && w.send('la'); await new Promise((r, x) => { w.onopen = r; w.onerror = x }); return w }
  const { id } = await lou.post('/api/conversations', { membres: [(await maman.get('/api/etat')).moi.id] })
  const ecrire = async (ms) => { await maman.get('/api/recues'); ok(await lou.post(`/api/conversations/${id}/messages`, { texte: 'coucou' })); await attendre(ms); return (await maman.get('/api/recues')).l.map((x) => lire(x.corps)) }
  const a = await ecrire(600); assert.equal(a.length, 1); assert.deepEqual([a[0].titre, a[0].nb, a[0].genre], ['Lou', 1, 'message']); assert.equal(JSON.stringify(a).includes('coucou'), false)
  const w1 = await direct(mac, true); assert.equal((await ecrire(600))[0]?.nb, 2, "l'ordinateur ouvert n'empêche pas le téléphone de sonner")
  const w2 = await direct(maman, true); assert.equal((await ecrire(3200)).length, 0, "appli sous les yeux : pas de notification"); w2.close()
  const w3 = await direct(maman, false); assert.equal((await ecrire(3200)).length, 1, 'connexion fantôme : la notification part quand même'); w3.close(); w1.close()
  // Déconnectée ou inactive : plus rien ne s'ouvre, mais le téléphone sonne encore
  ok(await maman.post('/api/compte/fermer')); assert.equal((await maman.get('/api/etat')).statut, 423); assert.equal((await maman.get('/api/direct')).statut, 423); assert.equal((await maman.post(`/api/enfants/${louId}/supprimer`, { mdp: MDP })).statut, 423)
  assert.equal((await ecrire(600)).length, 1, 'notification même déconnectée')
  assert.equal((await maman.post('/api/compte/ouvrir', { mdp: 'faux' })).statut, 403); assert.equal((await maman.post('/api/actif')).statut, 423, "l'activité seule ne déverrouille pas"); assert.equal((await lou.post('/api/compte/ouvrir', { mdp: MDP })).statut, 423)
  ok(await maman.post('/api/compte/ouvrir', { mdp: MDP })); ok(await maman.get('/api/etat'))
})

test("après un moment d'inactivité, adulte et enfant sont verrouillés", async () => {
  await maman.get('/api/vieillir'); for (const n of [maman, mac, lou, mamie]) { assert.equal((await n.get('/api/etat')).statut, 423); assert.equal((await n.get('/api/moi')).ouvert, false) }
  ok(await maman.post('/api/compte/ouvrir', { mdp: MDP })); ok(await lou.post('/api/appareil/ouvrir', { images: [0, 1, 2] })); ok(await mamie.post('/api/compte/ouvrir', { mdp: MDP })); ok(await maman.post('/api/actif'))
  ok(await maman.post('/api/deconnexion')); await maman.get('/api/recues'); assert.equal((await maman.get('/api/moi')).role, 'visiteur'); maman.temoin = mac.temoin; ok(await maman.post('/api/compte/ouvrir', { mdp: MDP }))
})

test("le pseudo n'existe que sur l'écran de l'enfant", async () => {
  ok(await lou.post('/api/enfant/pseudo', { pseudo: 'Super Lapin' })); assert.equal((await lou.get('/api/etat')).moi.pseudo, 'Super Lapin'); assert.equal((await lou.get('/api/moi')).prenom, 'Super Lapin')
  for (const n of [maman, mamie]) { const e = JSON.stringify(await n.get('/api/etat')); assert.equal(e.includes('Super Lapin'), false); assert.ok(e.includes('"Lou"')) }
  assert.equal((await maman.post('/api/enfant/pseudo', { pseudo: 'x' })).statut, 401)
})

test('les trois petits points : seulement pour ceux qui recevraient le message', async () => {
  const ouvrir = async (n) => { const w = new WebSocket(s.url.replace('http', 'ws') + '/api/direct', { headers: { cookie: n.temoin, origin: s.url } }); w.l = []; w.onmessage = (e) => { const d = e.data[0] === '{' && JSON.parse(e.data); if (d.t === 'ecrit') w.l.push([d.conv, d.qui]) }; await new Promise((r, x) => { w.onopen = r; w.onerror = x }); return w }
  const [m, l, g] = [await ouvrir(maman), await ouvrir(lou), await ouvrir(mamie)], mamieId = (await mamie.get('/api/etat')).moi.id, louConv = (await lou.get('/api/etat')).conversations.find((c) => c.id !== disc).id
  g.send('ecrit:' + disc); g.send('ecrit:' + louConv); g.send('ecrit:n-importe-quoi'); await attendre(300)
  assert.deepEqual(l.l, [[disc, mamieId]], "l'enfant le voit, et pas pour une discussion où mamie n'est pas"); assert.deepEqual(m.l, [[disc, mamieId]], 'le parent aussi'); assert.deepEqual(g.l, [])
  ok(await maman.post(`/api/enfants/${louId}/contacts/${mamieId}`, { etat: 'bloque' })); g.send('ecrit:' + disc); await attendre(300); assert.equal(l.l.length, 1, 'une personne bloquée ne montre plus rien')
  ok(await maman.post(`/api/enfants/${louId}/contacts/${mamieId}`, { etat: 'ok' })); await maman.get('/api/vieillir'); l.send('ecrit:' + disc); await attendre(300); assert.equal(g.l.length, 0, 'session verrouillée : rien ne part'); [m, l, g].forEach((w) => w.close())
})
