// La voix de l'appareil lit les syllabes : rien n'est envoyé sur internet.
let voix: SpeechSynthesisVoice | null = null, tour = 0
const choisir = () => { const v = window.speechSynthesis?.getVoices() ?? []; voix = v.find((x) => /fr[-_]FR/i.test(x.lang) && /am[ée]lie|audrey|google|premium|enhanced/i.test(x.name)) ?? v.find((x) => /^fr[-_]FR/i.test(x.lang)) ?? v.find((x) => /^fr/i.test(x.lang)) ?? null }
choisir(); window.speechSynthesis?.addEventListener?.('voiceschanged', choisir)

/** Lit un texte. Renvoie false si une autre lecture a pris sa place. */
export function dire(t: string, vitesse = 0.8): Promise<boolean> {
  const n = ++tour, s = window.speechSynthesis
  return new Promise((ok, ko) => {
    if (!s) return ko(new Error("La voix n'est pas disponible sur cet appareil."))
    s.cancel(); choisir()
    const u = new SpeechSynthesisUtterance(t); u.lang = 'fr-FR'; if (voix) u.voice = voix; u.rate = vitesse
    const g = setTimeout(() => { s.cancel(); ko(new Error('La voix ne répond pas sur cet appareil.')) }, 2500)
    u.onstart = () => clearTimeout(g)
    u.onend = () => { clearTimeout(g); ok(n === tour) }
    u.onerror = (e) => { clearTimeout(g); if (/interrupted|canceled/.test(e.error)) ok(false); else ko(new Error('La voix ne répond pas sur cet appareil.')) }
    s.speak(u)
  })
}
