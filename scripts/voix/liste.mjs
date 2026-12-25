// Étape 1 : à partir d'une liste de mots (un par ligne), écrit les mots et toutes les syllabes à enregistrer.
import { readFileSync, writeFileSync } from 'node:fs'
import Lecture from '../../src/partage/lecture.js'
import { MOTS_CP } from '../../src/partage/dictionnaire.ts'
import { BANNIS } from '../../src/partage/mots.ts'

const A = { a: 'a', é: 'e', è: 'ɛ', i: 'i', o: 'o', O: 'ɔ', u: 'y', ou: 'u', eu: 'ø', EU: 'œ', e: 'ø', an: 'ɑ̃', on: 'ɔ̃', in: 'ɛ̃', un: 'œ̃', oi: 'wa', oin: 'wɛ̃', ui: 'yi' }
const C = { ch: 'ʃ', j: 'ʒ', gn: 'ɲ', y: 'j', w: 'w', r: 'ʁ', ks: 'ks', gz: 'ɡz', dz: 'dz', g: 'ɡ' }
/** « ch.o » devient « ʃˈo », que la voix prononce exactement. */
export const api = (ph) => ph.split('.').map((p) => (A[p] ? A[p].replace(/^([wy](?=.))?/, (_, d) => (d ?? '') + 'ˈ') : (C[p] ?? p))).join('')

const bannis = new Set(BANNIS), cp = new Set(MOTS_CP.map((m) => m.toLowerCase()))
const freq = readFileSync(process.argv[2], 'utf8').split('\n').filter((m) => m && !bannis.has(m))
const mots = new Set([...cp, ...freq]), voyelle = /^(h?[aeiouyàâéèêëîïôöûüœ])/
const aspire = /^(haut|hauteur|héros|hibou|homard|honte|huit|hamster|hamac|hache|haine|hanche|haricot|hasard|hérisson|hockey|hollande|hors|hublot|hurler|onze|oui|yaourt|yeux)/
;[...cp, ...freq.slice(0, 1800)].filter((m) => voyelle.test(m) && !aspire.test(m) && !m.includes("'") && m.length > 2).forEach((m) => (cp.has(m) ? ["l'", "d'", "j'", "n'", "s'", "m'", "t'", "qu'", "c'"] : ["l'", "d'", "j'", "n'", "s'", "qu'"]).forEach((e) => mots.add(e + m)))
const syl = new Set()
for (const m of mots) for (const pluriel of [false, true]) for (const s of Lecture.mot(m, { pluriel })) if (s.ph) syl.add(s.ph)
const att = ['', 'b', 'k', 'd', 'f', 'g', 'j', 'l', 'm', 'n', 'p', 'r', 's', 't', 'v', 'z', 'ch', 'gn', 'y', 'b.l', 'b.r', 'k.l', 'k.r', 'd.r', 'f.l', 'f.r', 'g.l', 'g.r', 'p.l', 'p.r', 't.r', 'v.r']
for (const a of att) for (const v of Object.keys(A)) if (v !== 'O' && v !== 'EU') syl.add(a ? a + '.' + v : v)
for (const a of att.slice(1, 19)) for (const v of ['a', 'è', 'i', 'O', 'u', 'ou', 'EU', 'oi']) for (const f of ['r', 'l', 's', 't', 'k', 'n', 'm', 'p', 'j', 'ch', 'd', 'b', 'v', 'f', 'g', 'gn', 'y']) syl.add([a, v, f].join('.'))
const ok = [...syl].filter((s) => s.split('.').some((p) => A[p]))
writeFileSync(process.argv[3], JSON.stringify({ mots: [...mots], base: [...cp, ...freq.slice(0, 500)], syllabes: Object.fromEntries(ok.map((s) => [s, api(s)])) }))
console.log(mots.size, 'mots,', ok.length, 'syllabes')
