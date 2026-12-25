import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ALERTES, BANNIS, coordonnees, masquer, recoller, trouver } from '../src/partage/mots.ts'
import { sansFautes } from '../src/partage/fautes.ts'
import { coupes } from '../src/partage/coupes.ts'
import { prochainMatin } from '../src/serveur/outils.ts'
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

test('la syllabe prononcée : le creux de volume entre deux syllabes est retrouvé', () => {
  const f = 22050, son = new Float32Array(f * 0.8) // 0,1 s de silence, une syllabe de 0,25 s, un creux, une syllabe de 0,35 s
  for (let i = 0; i < son.length; i++) { const t = i / f; if ((t > 0.1 && t < 0.35) || (t > 0.38 && t < 0.73)) son[i] = Math.sin(i / 8) }
  const [a, b] = coupes(son, f, ['b.a', 't.o']); assert.equal(a, 0); assert.ok(Math.abs(b - 0.365) < 0.03, String(b)); assert.deepEqual(coupes(son, f, ['m.a.t']), [0])
})
test('le prochain matin, 7 h à Paris, même les nuits de changement d\'heure', () => {
  for (const [a, b] of [['2026-12-25T19:00Z', '2026-12-26T06:00Z'], ['2026-07-10T01:00Z', '2026-07-10T05:00Z'], ['2027-03-27T20:00Z', '2027-03-28T05:00Z'], ['2026-10-24T20:00Z', '2026-10-25T06:00Z'], ['2026-12-31T22:30Z', '2027-01-01T06:00Z']]) assert.equal(new Date(prochainMatin(Date.parse(a))).toISOString(), new Date(b).toISOString(), a)
})
test('fautes fréquentes corrigées sans IA, phrases justes laissées telles quelles', () => {
  for (const [a, b] of [['Tu va bien ?', 'Tu vas bien ?'], ['tu a fini tes devoirs', 'tu as fini tes devoirs'], ['Tu est belle', 'Tu es belle'], ['tu ne veut pas', 'tu ne veux pas'], ["tu m'a manqué", "tu m'as manqué"], ['Sa va ma cherie ?', 'Ça va ma chérie ?'], ['je suit la', 'je suis la'], ["j'est faim", "j'ai faim"], ['ta mangé quoi', 'tu as mangé quoi'], ['a demain', 'à demain'], ['elle es gentille', 'elle est gentille'], ['jtm', "je t'aime"]]) assert.equal(sansFautes(a), b)
  for (const t of ['Tu vas bien ?', "Est-ce que tu as mangé ?", 'Il va à sa fête', 'Où es-tu ?', 'As-tu fini ?', 'Il te le fait', 'Tu les as vus ?', 'Ta mamie a sa voiture', 'Que fais-tu a priori', "Elle t'a dit quoi ?", 'On a fait un gâteau', 'Je te fais un bisou', 'Papa et toi', 'Tu me dis', "C'est ta maman", 'Il a lu ta lettre', 'Je sais que tu peux', 'Viens-tu dimanche ?', 'Peut-être que oui', 'Tu te mets là']) assert.equal(sansFautes(t), t)
})
test('mots déguisés et mots découpés sur plusieurs messages', () => {
  for (const t of ['m e r d e', 'm3rde', 'M E R D E', 'c0n', 'c o n', 'd3bil3']) assert.equal(masquer(t, BANNIS), '***', t)
  for (const t of ['a b c d e f', 'J ai 3 ans', 'il y a 5 chats', 'la mer de Bretagne', '1 2 3 4 5']) assert.equal(masquer(t, BANNIS), t)
  assert.equal(trouver('a d r e s s e', ALERTES).length, 1)
  const r = (l, liste, n) => { const x = recoller(l, l.length - 1, liste, n); return x && [x.mot, x.de, x.a] }
  assert.deepEqual(r(['m', 'e', 'r', 'd', 'e'], BANNIS), ['merde', 0, 4]); assert.deepEqual(r(['ad', 'dresse'], ALERTES), ['adresse', 0, 1]); assert.deepEqual(r(['salut', 'donne ton ad', 'resse'], ALERTES), ['adresse', 1, 2]); assert.deepEqual(r(['tout', 'seul'], ALERTES), ['tout seul', 0, 1]); assert.deepEqual(r(['mer', 'de'], BANNIS), ['merde', 0, 1])
  assert.deepEqual(r(['06 12', '34 56 78'], ALERTES, true), ['un numéro', 0, 1]); assert.deepEqual(r(['mamie@', 'gmail.com'], ALERTES, true)?.[0], 'une adresse e-mail')
  for (const l of [['On va à la mer', 'de Bretagne'], ['bonjour', 'ça va'], ['parc', 'on mange'], ['J', "ai", 'faim'], ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'], ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']]) assert.equal(r(l, [...BANNIS, ...ALERTES], true), null, l.join('|'))
})
test('nouveaux mots bannis, sans confondre « baisse » et « baise »', () => {
  for (const t of ['zizi', 'Zizis', 'baise', 'baiser', 'sexe', 'vulve', 'pénis', 'PENIS', 'z i z i', 's3xe']) assert.equal(masquer(t, BANNIS), '***', t)
  for (const t of ['baisse le son', 'il faut baisser la tête', 'la température a baissé', 'un bisou', 'le sixième', 'plusieurs bises', 'pénible']) assert.equal(masquer(t, BANNIS), t)
})
test('« envoie » et « envoyer » sont des mots d\'alerte', () => {
  for (const t of ['Envoie-moi une photo', 'tu peux envoyer ça ?', 'envoies']) assert.equal(trouver(t, ALERTES).length, 1, t)
  assert.equal(trouver('mon cousin est en voyage', ALERTES).length, 0)
})
