// Dessins de l'interface : icônes au trait et visages.
import type { ReactNode } from 'react'

const TRAITS: Record<string, ReactNode> = {
  chat: <><path d="M4 5h16v11H11l-5 4v-4H4z"/></>,
  bell: <><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/></>,
  fam: <><circle cx="8" cy="8" r="3.5"/><circle cx="17" cy="11" r="2.5"/><path d="M2 20c0-4 2.500-6 6-6s6 2 6 6zM15 16c4-1 7 1 7 4h-5"/></>,
  mots: <><path d="M12 3l8 3v5c0 5-3 8-8 10-5-2-8-5-8-10V6zM9 12l2 2 4-4"/></>,
  moi: <><circle cx="12" cy="8" r="4"/><path d="M4 21c0-5 3-8 8-8s8 3 8 8z"/></>,
  dos: <><path d="M15 5l-7 7 7 7"/></>,
  x: <><path d="M6 6l12 12M18 6L6 18"/></>,
  img: <><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.500" cy="10" r="1.500"/><path d="M4 18l5-4 3 2 4-5 5 5"/></>,
  go: <><path d="M4 12L20 4l-5 16-3-7z"/></>,
  son: <><path d="M4 9v6h4l5 4V5L8 9zM16.500 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11"/></>,
  abc: <><path d="M4 15L8 5l4 10M5.500 12h5M15 5v10h2.500a2.500 2.500 0 0 0 0-5H15h2a2.500 2.500 0 0 0 0-5zM3 20h7M14 20h7"/></>,
  pts: <><path d="M12 5v.1M12 12v.1M12 19v.1" strokeWidth="3.500"/></>,
  oeil: <><path d="M2 12c3-5 6-7 10-7s7 2 10 7c-3 5-6 7-10 7s-7-2-10-7z"/><circle cx="12" cy="12" r="3"/></>,
  oeilx: <><path d="M2 12c3-5 6-7 10-7s7 2 10 7c-3 5-6 7-10 7s-7-2-10-7z"/><circle cx="12" cy="12" r="3"/><path d="M4 20L20 4"/></>,
  cad: <><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></>,
}
export const Icone = ({ n }: { n: string }) => <svg className="i" viewBox="0 0 24 24" aria-hidden="true">{TRAITS[n]}</svg>

const PEAU = ['#f6cba5', '#e8b088', '#a86b44', '#f9d8bb'], CHEV = ['#5b3420', '#e2a63a', '#1f1b2e', '#c9ccd6', '#b04a22', '#7b4a2b', '#2c2340', '#e9d08c'], FOND = ['#ff9f7a', '#8ed0ff', '#ffd95a', '#b6a5f5', '#8edcb5', '#ff9fc0', '#6fb6e8', '#ffc08a'];
const FORMES: ReactNode[] = [
  <><path d="M18 44c-5-26 5-34 32-34s37 8 32 34c-4-12-10-16-14-18-12 6-28 6-36 2-6 4-11 8-14 16z"/></>,
  <><path d="M14 82C8 30 22 9 50 9s42 21 36 73H72c6-24 4-38-2-50-12 8-28 8-38 0-8 12-8 28-4 50z"/></>,
  <><circle cx="50" cy="10" r="11"/><path d="M19 46c-3-24 9-32 31-32s34 8 31 32c-6-14-14-18-31-18s-25 4-31 18z"/></>,
  <><circle cx="24" cy="32" r="12"/><circle cx="38" cy="20" r="13"/><circle cx="56" cy="17" r="13"/><circle cx="73" cy="27" r="13"/><circle cx="80" cy="41" r="8"/><circle cx="20" cy="44" r="8"/></>,
]
const COIFFURE = [1, 0, 3, 2, 1, 0, 3, 1]
export const NB_VISAGES = 8

function Tete({ n }: { n: number }) {
  const c = CHEV[n], long = COIFFURE[n] === 1, peau = PEAU[(n * 3) % 4]
  return (
    <>
      <circle cx="50" cy="50" r="50" fill={FOND[n]} />
      {long && <g fill={c}>{FORMES[1]}</g>}
      <path d="M22 100c2-16 12-20 28-20s26 4 28 20z" fill="#27306f" />
      <path d="M42 70h16v14q-8 6-16 0z" fill={peau} />
      <ellipse cx="50" cy="50" rx="27" ry="29" fill={peau} />
      <g fill={c}>{long ? <path d="M22 46C20 24 32 16 50 16s30 8 28 30C70 34 62 28 54 26 44 32 30 34 22 46z" /> : FORMES[COIFFURE[n]]}</g>
      <circle cx="40" cy="51" r="3.6" fill="#1b2250" /><circle cx="60" cy="51" r="3.6" fill="#1b2250" />
      <path d="M40 62q10 9 20 0" fill="none" stroke="#1b2250" strokeWidth="3" strokeLinecap="round" />
      <g fill="#f0705a" opacity=".45"><circle cx="32" cy="59" r="4.5" /><circle cx="68" cy="59" r="4.5" /></g>
    </>
  )
}
const borne = (n = 0) => ((n | 0) + NB_VISAGES) % NB_VISAGES
export const Visage = ({ n, taille = '' }: { n?: number; taille?: '' | 'p' | 'g' }) => <svg className={`av ${taille}`} viewBox="0 0 100 100" aria-hidden="true"><Tete n={borne(n)} /></svg>
export const Visages = ({ a, b, taille = '' }: { a?: number; b?: number; taille?: '' | 'p' }) => (
  <svg className={`av ${taille}`} viewBox="0 0 100 100" aria-hidden="true"><g transform="scale(.64)"><Tete n={borne(a)} /></g><g transform="translate(36 36) scale(.64)"><Tete n={borne(b)} /></g></svg>
)
