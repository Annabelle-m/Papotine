import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { Navigateur, demarrer } from './aide.mjs'
let s; before(async () => { s = await demarrer(8812, 'test/faux-ia.ts') }); after(() => s?.arreter())

test("l'IA ne marche que si un parent l'active, et sa réponse passe par le filtre", async () => {
  const p = new Navigateur(s.url), e = new Navigateur(s.url)
  await p.post('/api/inscription', { prenom: 'Papa', email: 'p@t.fr', mdp: 'Soleil-du-matin-7', installation: 'code-de-test' })
  const { id } = await p.post('/api/enfants', { prenom: 'Lou', images: [0, 1, 2], code: 'papa-2026' })
  await e.post('/api/appareil/associer', { code: (await p.post(`/api/enfants/${id}/appareil`)).code }); await e.post('/api/appareil/ouvrir', { images: [0, 1, 2] })
  const ia = (texte) => e.post('/api/aide/corriger', { texte })
  assert.equal((await ia('Je manje')).statut, 403); const a = await p.post('/api/aide/corriger', { texte: 'Je manje' }); assert.equal(a.phrase, 'Je mange un gâteau', "l'adulte est relu sans réglage")
  await p.post('/api/profil/corriger', { valeur: false }); assert.equal((await p.get('/api/etat')).moi.corriger, false); assert.equal((await p.post('/api/aide/corriger', { texte: 'x' })).statut, 403)
  assert.equal((await p.f('PATCH', `/api/enfants/${id}`, { aide: 'ia', valeur: true })).statut, 200)
  const r = await ia('Je manje un gato'); assert.equal(r.phrase, 'Je mange un gâteau'); assert.deepEqual(r.mots, [{ de: 'manje', par: 'mange' }])
  const g = await ia('un gros mot'); assert.equal(g.phrase, 'un gros mot', "l'IA ne peut pas souffler un mot banni"); assert.deepEqual(g.mots, [{ de: 'mot', par: 'mots' }])
  assert.equal((await ia('panne')).statut, 503)
})
