// Papotine se met à jour toute seule : plus besoin de supprimer l'icône (ce qui fait perdre l'association de l'appareil).
const FICHIER = /\/assets\/index-[\w-]+\.js/, CLE = 'papotine.maj'
const actuel = () => [...document.scripts].map((s) => FICHIER.exec(s.src)?.[0]).find(Boolean)
let neuf: string | undefined, vu = 0, touche = Date.now()

/** On ne coupe jamais quelqu'un qui écrit, qui choisit une photo ou qui écoute. */
const occupe = () => !!document.querySelector('.sh, .sy.joue, .ecoute.joue') || [...document.querySelectorAll('textarea')].some((c) => c.value) || [...document.querySelectorAll<HTMLInputElement>('input:not([type=checkbox]):not([type=radio]):not([type=file])')].some((c) => c.value !== c.defaultValue)
function appliquer() {
  if (!neuf || occupe()) return
  try { if (sessionStorage.getItem(CLE) === neuf) return; sessionStorage.setItem(CLE, neuf) } catch { return } // jamais deux fois pour la même version
  location.reload()
}
async function verifier() {
  if (document.hidden || !actuel()) return
  if (!neuf && Date.now() - vu > 60_000) {
    vu = Date.now()
    try { const f = FICHIER.exec(await (await fetch('/', { cache: 'no-store' })).text())?.[0]; if (f && f !== actuel()) neuf = f } catch { /* pas de réseau : la prochaine fois */ }
  }
}
/** Au retour dans l'appli : tout de suite. Appli ouverte : après une minute sans toucher l'écran. */
export function surveillerMaj() {
  for (const g of ['pointerdown', 'keydown']) addEventListener(g, () => { touche = Date.now() }, { passive: true })
  document.addEventListener('visibilitychange', () => { verifier().then(() => { if (!document.hidden) appliquer() }) })
  setInterval(() => { verifier().then(() => { if (Date.now() - touche > 60_000) appliquer() }) }, 60_000)
}
