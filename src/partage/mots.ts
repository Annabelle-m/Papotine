// Mots bannis (masqués) et mots d'alerte (signalés) : listes de départ et recherche dans un texte.
export const BANNIS = ['idiot', 'débile', 'crétin', 'imbécile', 'abruti', 'merde', 'putain', 'pute', 'connard', 'con', 'conne', 'salaud', 'salope', 'bordel', 'ta gueule', 'enculé', 'batard', 'nique', 'fdp', 'ntm', 'zizi', 'baise', 'baiser', 'sexe', 'vulve', 'pénis']
/** Ajoutés après la mise en ligne : mis aussi, une seule fois, dans les listes des enfants déjà inscrits. */
export const NOUVEAUX_BANNIS = ['zizi', 'baise', 'baiser', 'sexe', 'vulve', 'pénis']
export const NOUVELLES_ALERTES = ['envoie', 'envoyer']
export const ALERTES = ['adresse', 'secret', 'mot de passe', 'numéro de téléphone', 'rendez-vous', 'ne le dis pas', 'ne dis rien', 'dis pas à tes parents', 'viens chez moi', 'tout seul', 'toute seule', 'frapper', 'tape', 'tuer', 'mourir', 'harceler', 'je te déteste', 'peur', 'envoie', 'envoyer']

export type Trouve = { mot: string; de: number; a: number }

/** Met à plat accents et majuscules, sans changer la longueur du texte. */
export const plat = (s: string) => s.split('').map((c) => (c.toLowerCase().normalize('NFD')[0] ?? c)).join('').replace(/’/g, "'")

// « idiot » trouve aussi « Idiots », « idiiiot » et « i.d.i.o.t »
const regles = new Map<string, RegExp>()
function regle(mot: string): RegExp {
  let r = regles.get(mot)
  if (!r) {
    const corps = plat(mot).trim().replace(/([a-z0-9])\1*|[^a-z0-9]+/g, (m, l) => (l ? l + (m.length > 1 ? '{2,}' : '+') + '[._*-]{0,2}' : "[\\s'.-]*"))
    r = new RegExp(`(?<![a-z0-9])${corps}${plat(mot).trim().length > 4 ? '(?:e|s|es|x)?' : 's?'}(?![a-z0-9])`, 'g')
    if (regles.size > 2000) regles.clear()
    regles.set(mot, r)
  }
  return r
}

/** Le filtre accepte les lettres doublées (« idiiiot ») : ces mots-là sont de vrais mots, pas des déguisements. */
const INNOCENTS = new Set(['baisse', 'baisses', 'baisser', 'baissee', 'baissees'])
/** « m3rde » se lit « merde » : dans un mot, ces signes remplacent une lettre. La longueur ne change pas. */
const SIGNES: Record<string, string> = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's' }
const dechiffrer = (p: string) => p.replace(/[a-z0-9@$]*[a-z][a-z0-9@$]*/g, (m) => m.replace(/[013457@$]/g, (c) => SIGNES[c]))
const LETTRES = /(?<![a-z0-9@$])[a-z0-9@$](?:\s+[a-z0-9@$]){2,}(?![a-z0-9@$])/g

export function trouver(texte: string, liste: string[]): Trouve[] {
  const p = plat(texte), q = dechiffrer(p), out: Trouve[] = [], noter = (mot: string, de: number, a: number) => { if (!INNOCENTS.has(p.slice(de, a)) && !out.some((x) => x.mot === mot && x.de === de)) out.push({ mot, de, a }) }
  // « m e r d e » : une suite de lettres seules est relue sans ses espaces
  const suites = [...p.matchAll(LETTRES)].map((m) => { const pos = [...m[0].matchAll(/\S/g)].map((x) => m.index + x.index); return { t: dechiffrer(pos.map((k) => p[k]).join('')), pos } })
  for (const mot of liste) {
    if (!/[a-z0-9]/.test(plat(mot))) continue
    for (const x of q === p ? [p] : [p, q]) for (const m of x.matchAll(regle(mot))) noter(mot, m.index, m.index + m[0].length)
    const net = plat(mot).replace(/[^a-z0-9]/g, '')
    for (const s of suites) { const k = net.length > 3 ? s.t.indexOf(net) : s.t === net ? 0 : -1; if (k >= 0) noter(mot, s.pos[k], s.pos[k + net.length - 1] + 1) }
  }
  return out.sort((x, y) => x.de - y.de)
}

export type Recolle = { mot: string; de: number; a: number; debut: number; fin: number }
/**
 * Un mot découpé sur plusieurs messages (« ad » puis « dresse »). `k` est le message qui vient de changer.
 * On n'accepte que des morceaux entiers, sauf à un seul bout : « On va à la mer » puis « de Bretagne » ne donne rien.
 */
export function recoller(textes: string[], k: number, liste: string[], numeros = false): Recolle | null {
  for (let i = k; i >= 0; i--) for (let j = k; j < textes.length; j++) {
    if (i === j) continue
    const l = textes.slice(i, j + 1); if (l.slice(1, -1).join('').length > 40) break
    for (const sep of ['', ' ']) {
      const t = l.join(sep), dernier = t.length - l[l.length - 1].length
      const bon = (de: number, a: number) => de < l[0].length && a > dernier && (!/[\p{L}\d]/u.test(t.slice(0, de)) || !/[\p{L}\d]/u.test(t.slice(a)))
      const rendre = (mot: string, de: number, a: number): Recolle => ({ mot, de: i, a: j, debut: de, fin: a - dernier })
      for (const x of trouver(t, liste)) if (bon(x.de, x.a)) return rendre(x.mot, x.de, x.a)
      if (!numeros) continue
      // Un numéro de téléphone français, pour ne pas confondre avec un enfant qui compte
      for (const m of t.matchAll(/\+?\d(?:[\s.\-/()]*\d){9,11}(?!\d)/g)) { const n = m[0].replace(/\D/g, ''); if (/^(?:33|0)[1-9]\d{8}$/.test(n) && n !== '0123456789' && bon(m.index, m.index + m[0].length)) return rendre('un numéro', m.index, m.index + m[0].length) }
      if (!sep && !/\s/.test(t.trim())) { const c = coordonnees(t).filter((x) => x !== 'un numéro' && !l.some((y) => coordonnees(y).includes(x))); if (c.length) return rendre(c[0], 0, t.length) }
    }
  }
  return null
}

export function masquer(texte: string, bannis: string[]): string {
  let r = '', p = 0
  for (const t of trouver(texte, bannis)) { if (t.de < p) continue; r += texte.slice(p, t.de) + '***'; p = t.a }
  return r + texte.slice(p)
}

/** Coordonnées qu'un enfant ne devrait ni donner ni recevoir : toujours signalées. */
export function coordonnees(texte: string): string[] {
  const out: string[] = []
  if (/(?:\d[\s.\-/()]*){8,}/.test(texte)) out.push('un numéro')
  if (/[^\s@]+@[^\s@]+\.[a-z]{2,}/i.test(texte)) out.push('une adresse e-mail')
  if (/https?:\/\/|www\.|\b[a-z0-9-]+\.(?:com|fr|net|org|io|gg|me|tv|app|be|ch|ca)\b/i.test(texte)) out.push('un lien')
  return out
}

/** Recopie d'une liste envoyée par un parent : nettoyée, sans doublon, bornée. */
export function nettoyerListe(mots: unknown): string[] {
  if (!Array.isArray(mots)) return []
  const vus = new Set<string>(), out: string[] = []
  for (const m of mots.slice(0, 500)) {
    if (typeof m !== 'string') continue
    const t = m.trim().slice(0, 60), c = plat(t)
    if (/[a-z0-9]/.test(c) && !vus.has(c)) { vus.add(c); out.push(t) }
  }
  return out
}
