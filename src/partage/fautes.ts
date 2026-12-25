// Les fautes d'adulte les plus fréquentes, corrigées sans IA : un filet de sécurité si elle en rate une ou ne répond pas.
// Seulement des règles sûres : dans le doute, on ne touche pas.
const PRONOMS = "(?:(?:ne|me|te|se|le|la|les|lui|y|en) |(?:n|m|t|s|l|j)['’])*"
const verbes = (sujet: string, l: Record<string, string>): [RegExp, (v: string) => string][] => [[new RegExp(`(?<![\\p{L}-])(${sujet}${PRONOMS})(${Object.keys(l).join('|')})(?![\\p{L}'’-])`, 'giu'), (v) => l[v.toLowerCase()]]]
const TU = verbes('tu ', { va: 'vas', a: 'as', est: 'es', fait: 'fais', peut: 'peux', veut: 'veux', sait: 'sais', doit: 'dois', voit: 'vois', vient: 'viens', prend: 'prends', met: 'mets', dit: 'dis', lit: 'lis', écrit: 'écris', dort: 'dors', part: 'pars', mange: 'manges', aime: 'aimes', joue: 'joues', regarde: 'regardes', rentre: 'rentres', arrive: 'arrives', pense: 'penses', parle: 'parles', travaille: 'travailles', trouve: 'trouves', dessine: 'dessines', manque: 'manques', ira: 'iras', aura: 'auras', sera: 'seras', fera: 'feras', viendra: 'viendras', pourra: 'pourras' })
const JE = verbes('je ', { suit: 'suis', peut: 'peux', veut: 'veux', fait: 'fais', doit: 'dois', sait: 'sais', voit: 'vois', vient: 'viens', prend: 'prends', met: 'mets', dit: 'dis', part: 'pars', vait: 'vais', manges: 'mange', aimes: 'aime', penses: 'pense' })
const IL = verbes('(?:il|elle|on) ', { vas: 'va', as: 'a', es: 'est', fais: 'fait', peux: 'peut', veux: 'veut', viens: 'vient', dois: 'doit', sais: 'sait', prends: 'prend', mets: 'met', dis: 'dit', pars: 'part', manges: 'mange', aimes: 'aime' })
const mot = (l: Record<string, string>): [RegExp, string][] => Object.entries(l).map(([a, b]) => [new RegExp(`(?<![\\p{L}'’-])${a}${a.includes('(?=') ? '' : '(?![\\p{L}-])'}`, 'giu'), b])
const MOTS = mot({
  "sa (?=va|fait|marche|y est|te |me |s['’]est|a l['’]air)": 'ça ', '(?<=comment |que |si )sa(?= *[?!.]|$)': 'ça', cava: 'ça va', 'ca(?= va| fait| y est| marche|$| *[?!.])': 'ça',
  "ta (?=mangé|fait|vu|dormi|fini|joué|lu|écrit|dit|reçu|aimé|été)": 'tu as ', "j['’](?:est|ait|es)(?= )": "j'ai", "c (?=bon|bien|pas|quoi|toi|moi|super|cool|vrai)": "c'est ",
  jtm: "je t'aime", bjr: 'bonjour', slt: 'salut', cc: 'coucou', bcp: 'beaucoup', pk: 'pourquoi', pq: 'pourquoi', stp: "s'il te plaît", dsl: 'désolé', tkt: "ne t'inquiète pas", mdr: 'ha ha', auj: "aujourd'hui",
  tres: 'très', apres: 'après', ecole: 'école', deja: 'déjà', meme: 'même', voila: 'voilà', bientot: 'bientôt', etre: 'être', 'peut être(?= que|$|[.!?])': 'peut-être', cherie: 'chérie', cheri: 'chéri', gateau: 'gâteau', gateaux: 'gâteaux', fete: 'fête', noel: 'Noël', "aujourd hui": "aujourd'hui", parceque: 'parce que', malgrés: 'malgré', "à (?:toute|tout) a l['’]heure": "à tout à l'heure",
  '(?<=^|[.!?,] *)a (?=demain|bientôt|ce soir|tout à l|samedi|dimanche|lundi|mardi|mercredi|jeudi|vendredi)': 'à ', "a tout a l['’]heure": "à tout à l'heure", 'vous (?:avait|avé)': 'vous avez', 'nous somme': 'nous sommes', 'gros bisou(?=$|[.!])': 'gros bisous'
})
const casse = (a: string, b: string) => (/^\p{Lu}/u.test(a) && !/^\p{Lu}\p{Lu}/u.test(a) ? b[0].toUpperCase() + b.slice(1) : b)
export function sansFautes(t: string): string {
  for (const [r, b] of MOTS) t = t.replace(r, (a) => casse(a, b))
  for (const [r, f] of [...TU, ...JE, ...IL]) t = t.replace(r, (_, s: string, v: string) => s + casse(v, f(v)))
  return t
}
