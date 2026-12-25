// Clair ou sombre : le choix reste sur cet appareil. Sans choix, on suit le réglage de l'appareil.
import { useState } from 'react'
const CLE = 'papotine.theme'
type Theme = 'light' | 'dark'
const choisi = (): Theme | null => { try { const t = localStorage.getItem(CLE); return t === 'light' || t === 'dark' ? t : null } catch { return null } }
export function appliquerTheme(t = choisi()) { if (t) document.documentElement.dataset.theme = t }
export function useSombre(): [boolean, (v: boolean) => void] {
  const [sombre, setSombre] = useState(() => (choisi() ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark')
  return [sombre, (v) => { const t = v ? 'dark' : 'light'; try { localStorage.setItem(CLE, t) } catch { /* navigation privée */ } appliquerTheme(t); setSombre(v) }]
}
