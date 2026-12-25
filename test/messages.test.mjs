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
  for (const n of [mamie, maman]) assert.equal((await n.f('PATCH', `/api/messages/${m.id}`, { texte: 'pirate' })).statut, 404, "pas le message d'un autre"); assert.equal((await mamie.f('DELETE', `/api/messages/${m.id}`)).statut, 404)
  ok(await lou.f('PATCH', `/api/messages/${m.id}`, { texte: 'Bonjour idiot' }))
  for (const n of [lou, mamie]) { const x = (await derniers(n)).at(-1); assert.deepEqual([x.texte, x.modifie, x.versions], ['Bonjour ***', true, []]) }
  assert.equal((await derniers(maman)).at(-1).versions[0].texte, 'Bonjoure mamie'); assert.equal((await maman.get('/api/etat')).alertes[0].texte, 'Bonjour idiot', 'la modification passe aussi par le filtre')
})

test("supprimer : effacé pour l'enfant et mamie, encore lisible par le parent", async () => {
  const m = ok(await mamie.f('POST', `/api/conversations/${disc}/media`, envoi(image(), 'image/jpeg', 'un secret de mamie')))
  ok(await maman.post(`/api/messages/${m.id}/decision`, { oui: true }))
  assert.equal((await lou.get('/api/etat')).conversations[0].nonLus, 1)
  assert.equal((await lou.f('DELETE', `/api/messages/${m.id}`)).statut, 404)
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

test("photo reçue : l'enfant ne sait rien tant que son parent n'a pas dit oui", async () => {
  ok(await maman.post('/api/compte/ouvrir', { mdp: MDP })); ok(await lou.post('/api/appareil/ouvrir', { images: [0, 1, 2] })); ok(await mamie.post('/api/compte/ouvrir', { mdp: MDP }))
  const photo = async (n, conv = disc) => ok(await n.f('POST', `/api/conversations/${conv}/media`, envoi(image(), 'image/jpeg', 'surprise'))), vu = async (id) => (await derniers(lou)).some((x) => x.id === id), decider = (n, p, oui) => n.post(`/api/messages/${p.id}/decision`, { oui })
  const p = await photo(mamie); assert.equal(p.attendParent, true); ok(await mamie.post(`/api/conversations/${disc}/messages`, { texte: 'tu as vu ?' }))
  assert.equal(await vu(p.id), false); assert.equal((await lou.get(`/api/medias/${p.media.id}`)).statut, 404); assert.equal(JSON.stringify(await lou.get('/api/etat')).includes('surprise'), false)
  await lou.post(`/api/conversations/${disc}/lu`, { id: p.id + 1 })
  for (const n of [lou, mamie]) assert.notEqual((await decider(n, p, true)).statut, 200)
  const d = (await maman.get('/api/etat')).demandes; assert.deepEqual(d.map((x) => [x.id, x.pour, x.aDecider]), [[p.id, [louId], true]]); assert.equal((await maman.brut('GET', `/api/medias/${p.media.id}`)).status, 200)
  ok(await decider(maman, p, true)); assert.equal((await decider(maman, p, false)).statut, 404, 'déjà décidé'); assert.equal(await vu(p.id), true); assert.equal((await lou.brut('GET', `/api/medias/${p.media.id}`)).status, 200)
  assert.ok((await lou.get('/api/etat')).conversations.find((c) => c.id === disc).nonLus >= 1, 'elle arrive comme non lue')
  const q = await photo(mamie); ok(await decider(maman, q, false)); assert.equal(await vu(q.id), false); assert.equal((await maman.get(`/api/medias/${q.media.id}`)).statut, 404, 'effacée'); assert.equal((await derniers(mamie)).at(-1).etat, 'refuse')
  const r = await photo(maman); assert.equal(r.attendParent, false); assert.equal(await vu(r.id), true, 'la photo de son parent arrive directement')
  // Groupe : le refus ne vaut que pour l'enfant, et un message supprimé ne demande plus rien
  const mamieId = (await mamie.get('/api/etat')).moi.id, g = (await maman.post('/api/conversations', { membres: [louId, mamieId], nom: 'Famille' })).id, dans = async (n, id) => (await n.get(`/api/conversations/${g}/messages`)).messages.some((x) => x.id === id)
  const t = await photo(mamie, g); ok(await decider(maman, t, false)); assert.deepEqual([await dans(lou, t.id), await dans(maman, t.id)], [false, true])
  const u = await photo(mamie, g); ok(await mamie.f('DELETE', `/api/messages/${u.id}`)); assert.equal((await maman.get('/api/etat')).demandes.length, 0); assert.equal((await decider(maman, u, true)).statut, 404); assert.equal(await dans(lou, u.id), false)
})

test('supprimer un contact le sort des groupes, et efface leurs discussions si le parent le demande', async () => {
  const mamanId = (await maman.get('/api/etat')).moi.id, mamieId = (await mamie.get('/api/etat')).moi.id, liste = async (n) => (await n.get('/api/etat')).conversations.map((c) => c.id)
  const g = ok(await maman.post('/api/conversations', { membres: [louId, mamieId], nom: 'À trois' })).id; ok(await mamie.post(`/api/conversations/${g}/messages`, { texte: 'coucou' }))
  ok(await maman.post(`/api/enfants/${louId}/contacts/${mamieId}`, { etat: 'retire' }))
  assert.deepEqual((await maman.get('/api/etat')).conversations.find((c) => c.id === g).membres.sort(), [mamanId, louId].sort()); assert.equal((await liste(mamie)).includes(g), false); assert.ok((await liste(maman)).includes(disc), "le parent garde l'historique")
  assert.equal((await liste(lou)).includes(disc), false); assert.equal((await lou.f('DELETE', `/api/conversations/${g}`)).statut, 423); ok(await maman.f('DELETE', `/api/conversations/${g}`)); assert.equal((await liste(lou)).includes(g), false)
  // Mamie revient, puis tout est effacé
  const jeton = (await maman.post(`/api/enfants/${louId}/invitations`, { type: 'proche' })).lien.split('=')[1]; ok(await mamie.post('/api/invitation/accepter', { jeton })); ok(await maman.post(`/api/enfants/${louId}/contacts/${mamieId}`, { etat: 'ok' }))
  const h = ok(await maman.post('/api/conversations', { membres: [louId, mamieId], nom: 'Encore' })).id
  ok(await maman.post(`/api/enfants/${louId}/contacts/${mamieId}`, { etat: 'retire', effacer: true })); for (const x of [disc, h]) assert.equal((await liste(maman)).includes(x), false)
})

test('un adulte supprime une discussion de son compte, les autres la gardent', async () => {
  const jeton = (await maman.post(`/api/enfants/${louId}/invitations`, { type: 'proche' })).lien.split('=')[1]; ok(await mamie.post('/api/invitation/accepter', { jeton })); const mamieId = (await mamie.get('/api/etat')).moi.id, mamanId = (await maman.get('/api/etat')).moi.id; ok(await maman.post(`/api/enfants/${louId}/contacts/${mamieId}`, { etat: 'ok' }))
  const a = async (n, id) => (await n.get('/api/etat')).conversations.find((c) => c.id === id), textes = async (n, id) => (await n.get(`/api/conversations/${id}/messages`)).messages.map((m) => m.texte)
  // Avec l'enfant : mamie l'efface chez elle, Lou et maman gardent tout
  const d = ok(await lou.post('/api/conversations', { membres: [mamieId] })).id; ok(await mamie.post(`/api/conversations/${d}/messages`, { texte: 'un' })); ok(await mamie.f('DELETE', `/api/conversations/${d}`))
  assert.equal(await a(mamie, d), undefined); for (const n of [lou, maman]) assert.deepEqual(await textes(n, d), ['un'])
  ok(await lou.post(`/api/conversations/${d}/messages`, { texte: 'deux' })); assert.equal((await a(mamie, d)).nonLus, 1); assert.deepEqual(await textes(mamie, d), ['deux'], "l'ancien ne revient pas")
  // Entre adultes : chacun la sienne, puis effacée pour de bon ; rouvrir marche
  const e = ok(await maman.post('/api/conversations', { membres: [mamieId] })).id; ok(await mamie.post(`/api/conversations/${e}/messages`, { texte: 'secret' })); ok(await maman.f('DELETE', `/api/conversations/${e}`)); assert.equal(await a(maman, e), undefined); assert.ok(await a(mamie, e))
  assert.equal(ok(await maman.post('/api/conversations', { membres: [mamieId] })).id, e); assert.ok(await a(maman, e), 'rouverte, vide'); assert.deepEqual(await textes(maman, e), [])
  ok(await maman.f('DELETE', `/api/conversations/${e}`)); ok(await mamie.f('DELETE', `/api/conversations/${e}`)); assert.equal((await mamie.get(`/api/conversations/${e}/messages`)).statut, 404); assert.ok(mamanId)
})

test("un parent retire n'importe quel message des discussions de son enfant", async () => {
  const mamieId = (await mamie.get('/api/etat')).moi.id, d = ok(await lou.post('/api/conversations', { membres: [mamieId] })).id, lire = async (n) => (await n.get(`/api/conversations/${d}/messages`)).messages
  for (const n of [mamie, lou]) { const m = ok(await n.post(`/api/conversations/${d}/messages`, { texte: 'à retirer' })); ok(await maman.f('DELETE', `/api/messages/${m.id}`)); for (const x of [lou, mamie]) assert.equal((await lire(x)).find((y) => y.id === m.id).texte, ''); assert.equal((await lire(maman)).find((y) => y.id === m.id).texte, 'à retirer'); assert.equal((await maman.f('DELETE', `/api/messages/${m.id}`)).statut, 404) }
})

test("temps d'écran : à la fin l'appli se ferme, et rien ne la rouvre avant l'heure sauf un parent", async () => {
  const e = `/api/enfants/${louId}/ecran`, regler = (n, limite, pause) => n.f('PUT', e, { limite, pause }), ouvrir = () => lou.post('/api/appareil/ouvrir', { images: [0, 1, 2] }), fiche = async () => (await maman.get('/api/etat')).enfants[0].ecran
  assert.equal((await regler(mamie, 30, 60)).statut, 404); assert.equal((await regler(lou, 0, 0)).statut, 423); assert.equal((await regler(maman, 31, 60)).statut, 400); ok(await regler(maman, 30, 60)); ok(await lou.get('/api/etat'))
  await maman.get('/api/temps-fini'); assert.equal((await lou.get('/api/etat')).statut, 423); const m = await lou.get('/api/moi'); assert.equal(m.ouvert, false); assert.ok(m.reste > 59 * 60_000 && m.reste <= 61 * 60_000)
  assert.equal((await ouvrir()).statut, 423); assert.equal((await lou.post('/api/appareil/ouvrir', { code: 'maman-2026' })).statut, 423, 'le code parent non plus'); assert.equal((await mamie.post(e + '/plus')).statut, 404); assert.ok((await fiche()).jusqua)
  ok(await maman.post(e + '/plus')); ok(await ouvrir()); ok(await lou.get('/api/etat')); assert.deepEqual([(await fiche()).utilise, (await fiche()).jusqua], [15, 0])
  await maman.get('/api/temps-fini'); await lou.get('/api/etat'); await maman.get('/api/pause-finie'); ok(await ouvrir()); ok(await lou.get('/api/etat')); assert.equal((await fiche()).utilise, 0, 'le compte repart')
  ok(await regler(maman, 15, 0)); await maman.get('/api/temps-fini'); await lou.get('/api/etat'); const fin = new Date(Math.round((Date.now() + (await lou.get('/api/moi')).reste) / 60_000) * 60_000); assert.equal(fin.toLocaleTimeString('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' }), '07:00')
  ok(await regler(maman, 0, 60)); assert.equal((await lou.get('/api/moi')).reste, 0); ok(await ouvrir()); ok(await lou.get('/api/etat'))
})

test('un parent change le statut d\'un adulte : proche, parent, et retour', async () => {
  const moi = (await mamie.get('/api/etat')).moi.id, mamanId = (await maman.get('/api/etat')).moi.id, changer = (n, x, etat) => n.post(`/api/enfants/${louId}/parents/${x}`, { etat })
  assert.equal((await changer(mamie, moi, 'parent')).statut, 404, 'personne ne se nomme parent'); assert.equal((await changer(lou, moi, 'parent')).statut, 423); assert.equal((await changer(maman, crypto.randomUUID(), 'parent')).statut, 404)
  ok(await changer(maman, moi, 'parent')); let e = (await mamie.get('/api/etat')).enfants; assert.deepEqual([e.length, e[0].id, e[0].principal], [1, louId, false]); assert.equal((await maman.get('/api/etat')).enfants[0].contacts.some((k) => k.id === moi), false)
  assert.equal((await changer(mamie, mamanId, 'proche')).statut, 404, 'le parent principal ne peut pas être retiré'); assert.equal((await changer(mamie, moi, 'proche')).statut, 400)
  ok(await changer(maman, moi, 'proche')); assert.equal((await mamie.get('/api/etat')).enfants.length, 0); assert.equal((await maman.get('/api/etat')).enfants[0].contacts.find((k) => k.id === moi).etat, 'ok'); assert.equal((await changer(maman, mamanId, 'proche')).statut, 400)
  ok(await maman.post(`/api/enfants/${louId}/contacts/${moi}`, { etat: 'bloque' })); assert.equal((await changer(maman, moi, 'parent')).statut, 404, 'pas une personne bloquée')
})

test("mot d'alerte : reçu ou écrit par l'enfant, le message attend l'accord de son parent", async () => {
  const moi = (await mamie.get('/api/etat')).moi.id; ok(await maman.post(`/api/enfants/${louId}/contacts/${moi}`, { etat: 'ok' })); const d = ok(await lou.post('/api/conversations', { membres: [moi] })).id
  const lire = async (n, id) => (await n.get(`/api/conversations/${d}/messages`)).messages.find((x) => x.id === id), ecrire = async (n, texte) => ok(await n.post(`/api/conversations/${d}/messages`, { texte })), decider = (id, oui) => maman.post(`/api/messages/${id}/decision`, { oui })
  await maman.get('/api/recues'); const a = await ecrire(mamie, 'garde ce secret'); assert.equal(a.attendParent, true); assert.equal(await lire(lou, a.id), undefined); assert.equal(JSON.stringify(await lou.get('/api/etat')).includes('secret'), false)
  const q = (await maman.get('/api/etat')).demandes; assert.deepEqual(q.map((x) => [x.id, x.pour, x.media]), [[a.id, [louId], null]]); ok(await decider(a.id, true)); assert.equal((await lire(lou, a.id)).texte, 'garde ce secret')
  const b = await ecrire(mamie, 'appelle le 06 12 34 56 78'); ok(await decider(b.id, false)); assert.equal(await lire(lou, b.id), undefined); assert.equal((await lire(mamie, b.id)).nonMontre, true); assert.equal((await lire(maman, b.id)).texte.startsWith('appelle'), true, 'le parent garde le texte')
  const c = await ecrire(mamie, 'bonne nuit'); assert.ok(await lire(lou, c.id)); ok(await mamie.f('PATCH', `/api/messages/${c.id}`, { texte: 'notre secret' })); assert.equal(await lire(lou, c.id), undefined, 'mot ajouté après coup : retenu'); ok(await decider(c.id, true)); assert.ok(await lire(lou, c.id))
  // Dans l'autre sens : ce que l'enfant écrit attend aussi
  const e = await ecrire(lou, 'un secret'); assert.equal(e.etat, 'attente'); assert.equal(await lire(mamie, e.id), undefined); assert.equal(JSON.stringify(await mamie.get('/api/etat')).includes('un secret'), false); assert.notEqual((await mamie.post(`/api/messages/${e.id}/decision`, { oui: true })).statut, 200)
  assert.deepEqual((await maman.get('/api/etat')).demandes.map((x) => x.id), [e.id]); ok(await decider(e.id, true)); assert.ok((await mamie.get(`/api/conversations/${d}/messages`)).messages.some((x) => x.texte === 'un secret'))
  const f = await ecrire(lou, 'autre secret'); ok(await decider(f.id, false)); assert.equal(await lire(mamie, f.id), undefined); assert.equal((await lire(lou, f.id)).etat, 'refuse'); assert.equal((await lire(maman, f.id)).texte, 'autre secret')
  const g = await ecrire(lou, 'coucou'); assert.ok(await lire(mamie, g.id)); assert.equal(ok(await lou.f('PATCH', `/api/messages/${g.id}`, { texte: 'mon secret' })).etat, 'attente'); assert.equal(await lire(mamie, g.id), undefined, 'mot ajouté après coup'); ok(await decider(g.id, true))
  const h = ok(await lou.post('/api/conversations', { membres: [(await maman.get('/api/etat')).moi.id] })).id; assert.equal(ok(await lou.post(`/api/conversations/${h}/messages`, { texte: 'un secret pour toi' })).etat, 'ok', 'à son parent : directement')
  const ph = ok(await lou.f('POST', `/api/conversations/${h}/media`, envoi(image()))); assert.equal(ph.etat, 'ok', 'photo à son parent : directement'); assert.equal((await maman.brut('GET', `/api/medias/${ph.media.id}`)).status, 200); assert.equal((await maman.get('/api/etat')).demandes.length, 0)
  const pg = ok(await lou.f('POST', `/api/conversations/${d}/media`, envoi(image()))); assert.equal(pg.etat, 'attente', 'photo à un proche : toujours validée'); ok(await decider(pg.id, false))
  const m = ok(await maman.post(`/api/conversations/${d}/messages`, { texte: 'mon secret' })); assert.ok(await lire(lou, m.id), 'son propre parent écrit librement')
})

test('historique des décisions, et le nom du parent qui a dit non', async () => {
  const moi = (await mamie.get('/api/etat')).moi.id, d = ok(await lou.post('/api/conversations', { membres: [moi] })).id, der = async (n) => (await n.get(`/api/conversations/${d}/messages`)).messages.at(-1), ecrire = async (n, texte) => ok(await n.post(`/api/conversations/${d}/messages`, { texte })), decider = async (id, oui) => ok(await maman.post(`/api/messages/${id}/decision`, { oui }))
  const avant = (await maman.get('/api/etat')).alertes.length
  const a = await ecrire(mamie, 'un secret refusé'); await decider(a.id, false); const b = await ecrire(mamie, 'un secret montré'); await decider(b.id, true); const c = await ecrire(lou, 'mon secret refusé'); await decider(c.id, false)
  const e = await maman.get('/api/etat'); assert.deepEqual(e.historique.slice(0, 3).map((x) => [x.texte, x.oui, x.par, x.parMoi, x.quoi]), [['mon secret refusé', false, 'Maman', true, 'message'], ['un secret montré', true, 'Maman', true, 'message'], ['un secret refusé', false, 'Maman', true, 'message']]); assert.equal(e.alertes.length, avant, 'pas affiché deux fois')
  assert.equal((await der(lou)).refusPar, 'Maman'); assert.equal((await mamie.get(`/api/conversations/${d}/messages`)).messages.find((x) => x.id === a.id).refusPar, 'Maman')
  for (const n of [lou, mamie]) assert.equal('historique' in (await n.get('/api/etat')) && (await n.get('/api/etat')).historique.length > 0, false)
})

test('mot découpé sur plusieurs messages : masqué, ou montré et refusé en bloc', async () => {
  const moi = (await mamie.get('/api/etat')).moi.id, d = ok(await lou.post('/api/conversations', { membres: [moi] })).id, lire = async (n) => (await n.get(`/api/conversations/${d}/messages`)).messages, ecrire = async (n, ...l) => { const r = []; for (const texte of l) r.push(ok(await n.post(`/api/conversations/${d}/messages`, { texte }))); return r }, decider = async (id, oui) => ok(await maman.post(`/api/messages/${id}/decision`, { oui })), demandes = async () => (await maman.get('/api/etat')).demandes
  const vus = async (n, l) => { const x = await lire(n); return l.map((m) => x.find((y) => y.id === m.id)?.texte ?? null) }
  // Banni, même si l'autre répond au milieu
  const b = await ecrire(mamie, 'm', 'e', 'r'); await ecrire(lou, 'quoi ?'); b.push(...(await ecrire(mamie, 'd', 'e'))); assert.deepEqual(await vus(lou, b), Array(5).fill('***')); const al = (await maman.get('/api/etat')).alertes[0]; assert.equal(al.genre, 'banni'); assert.match(al.texte, /= merde/)
  // Alerte reçue : le premier morceau disparaît aussi, une seule demande pour le tout
  const a = await ecrire(mamie, 'ad', 'dresse'); assert.deepEqual(await vus(lou, a), [null, null]); let q = await demandes(); assert.deepEqual(q.map((x) => [x.id, x.recolle]), [[a[1].id, 'ad + dresse = adresse']]); await decider(a[0].id, true); assert.deepEqual(await vus(lou, a), ['ad', 'dresse']); assert.equal((await maman.get('/api/etat')).historique[0].texte, 'ad + dresse = adresse')
  const n = await ecrire(mamie, '06 12', '34 56 78'); await decider(n[1].id, false); assert.deepEqual(await vus(lou, n), [null, null]); assert.equal((await demandes()).length, 0)
  // Alerte écrite par l'enfant
  const e = await ecrire(lou, 'se', 'cret'); assert.equal(e[1].etat, 'attente'); assert.deepEqual(await vus(mamie, e), [null, null]); q = await demandes(); assert.equal(q.length, 1); await decider(q[0].id, true); assert.deepEqual((await lire(mamie)).slice(-2).map((x) => x.texte), ['se', 'cret']); assert.equal((await demandes()).length, 0)
  const f = await ecrire(lou, 'se', 'cret'); await decider(f[1].id, false); assert.deepEqual((await lire(lou)).slice(-2).map((x) => x.etat), ['refuse', 'refuse'])
  // Supprimer un morceau casse le mot : l'autre est rendu
  const s1 = await ecrire(mamie, 'pe', 'ur'); assert.deepEqual(await vus(lou, s1), [null, null]); ok(await mamie.f('DELETE', `/api/messages/${s1[1].id}`)); assert.equal((await vus(lou, s1))[0], 'pe'); assert.equal((await demandes()).length, 0)
  // En modifiant un ancien message
  const g = await ecrire(mamie, 'bla', 'cret'); ok(await mamie.f('PATCH', `/api/messages/${g[0].id}`, { texte: 'se' })); assert.deepEqual(await vus(lou, g), [null, null]); await decider(g[0].id, true); assert.deepEqual(await vus(lou, g), ['se', 'cret'])
})

test('messages à la suite : limite choisie par le parent, sauf avec lui', async () => {
  const moi = (await mamie.get('/api/etat')).moi.id, mamanId = (await maman.get('/api/etat')).moi.id, d = ok(await lou.post('/api/conversations', { membres: [moi] })).id, p = ok(await lou.post('/api/conversations', { membres: [mamanId] })).id, dit = (n, c, texte = 'coucou') => n.post(`/api/conversations/${c}/messages`, { texte }), attendre = async (n, c) => (await n.get('/api/etat')).conversations.find((x) => x.id === c).attendre
  assert.equal((await mamie.f('PATCH', `/api/enfants/${louId}`, { suite: 3 })).statut, 404); assert.equal((await maman.f('PATCH', `/api/enfants/${louId}`, { suite: 4 })).statut, 400); ok(await maman.f('PATCH', `/api/enfants/${louId}`, { suite: 3 })); assert.equal((await maman.get('/api/etat')).enfants[0].suite, 3)
  ok(await dit(lou, d)); for (let i = 0; i < 3; i++) ok(await dit(mamie, d)); assert.equal((await dit(mamie, d)).statut, 403); assert.equal((await mamie.f('POST', `/api/conversations/${d}/media`, envoi(image()))).statut, 403); assert.ok((await attendre(mamie, d)) > Date.now())
  for (let i = 0; i < 3; i++) ok(await dit(lou, d)); assert.equal((await dit(lou, d)).statut, 403); ok(await dit(mamie, d)); assert.equal(await attendre(lou, d), 0); ok(await dit(lou, d))
  for (let i = 0; i < 5; i++) { ok(await dit(lou, p)); } for (let i = 0; i < 5; i++) ok(await dit(maman, p)); ok(await maman.f('PATCH', `/api/enfants/${louId}`, { suite: 0 }))
})
