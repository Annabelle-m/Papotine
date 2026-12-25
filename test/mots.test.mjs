import { test } from 'node:test'
import assert from 'node:assert/strict'
import { BANNIS, coordonnees, masquer } from '../src/partage/mots.ts'
import Lecture from '../src/partage/lecture.js'
test('mots bannis : variantes attrapées, mots innocents laissés', () => {
  for (const t of ['Idiot', 'idiots', 'IDIIIOT', 'i.d.i.o.t', 'débiles', 'debile', 'ta   gueule']) assert.equal(masquer(t, BANNIS), '***', t)
  for (const t of ['la confiture', 'un cône', 'le concombre', 'compte', 'bordeaux', 'idiotie']) assert.equal(masquer(t, BANNIS), t)
})
test('coordonnées repérées', () => {
  assert.deepEqual(coordonnees('06 12.34-56 78'), ['un numéro']); assert.deepEqual(coordonnees('a@b.fr va sur jeu.com'), ['une adresse e-mail', 'un lien']); assert.deepEqual(coordonnees("J'ai 6 ans. Il est 10h30, on est le 25/12 !"), [])
})
test('syllabes, lettres muettes et sons', () => {
  const v = (m, c) => Lecture.mot(m, c).map((s) => s.parts.map((p) => (p.muet ? `(${p.g})` : p.g)).join('')).join('-')
  for (const [m, a] of Object.entries({ bonjour: 'bon-jour', chocolat: 'cho-co-la(t)', petite: 'pe-tit(e)', monsieur: 'mon-sieu(r)', femme: 'femm(e)', oiseaux: 'oi-seau(x)', famille: 'fa-mill(e)', "l'école": "l'é-col(e)" })) assert.equal(v(m), a)
  assert.equal(v('mangent', { pluriel: true }), 'mang(ent)'); assert.equal(Lecture.cle('mézon'), Lecture.cle('maison'))
})
