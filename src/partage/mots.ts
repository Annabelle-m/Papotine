// Mots bannis (masqués) et mots d'alerte (signalés) : listes de départ et recherche dans un texte.
export const BANNIS = ['idiot', 'débile', 'crétin', 'imbécile', 'abruti', 'merde', 'putain', 'pute', 'connard', 'con', 'conne', 'salaud', 'salope', 'bordel', 'ta gueule', 'enculé', 'batard', 'nique', 'fdp', 'ntm']
export const ALERTES = ['adresse', 'secret', 'mot de passe', 'numéro de téléphone', 'rendez-vous', 'ne le dis pas', 'ne dis rien', 'dis pas à tes parents', 'viens chez moi', 'tout seul', 'toute seule', 'frapper', 'tape', 'tuer', 'mourir', 'harceler', 'je te déteste', 'peur']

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

export function trouver(texte: string, liste: string[]): Trouve[] {
  const p = plat(texte), out: Trouve[] = []
  for (const mot of liste) if (/[a-z0-9]/.test(plat(mot))) for (const m of p.matchAll(regle(mot))) out.push({ mot, de: m.index, a: m.index + m[0].length })
  return out.sort((x, y) => x.de - y.de)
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
