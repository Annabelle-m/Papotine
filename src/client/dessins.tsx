// Dessins de l'interface : icônes au trait et visages.
import type { ReactNode } from 'react'
import { NB_VISAGES } from '../partage/images.ts'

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

function Ancien({ n }: { n: number }) {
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
/* Les autres visages : peau, cheveux, fond, habit, coiffure, détails */
type Tenue = [peau: number, cheveux: string, fond: string, habit: string, coiffe: keyof typeof COIFFES, plus?: string]
const PEAUX = ['#f9d8bb', '#f6cba5', '#e8b088', '#c98d5f', '#a86b44', '#7a4a2e']
/** [derrière la tête, devant la tête] */
const COIFFES = {
  court: [null, <path d="M22 47C19 25 31 13 50 13s31 12 28 34c-3-8-6-12-10-14-12 4-26 4-36 0-4 2-7 6-10 14z" />],
  raie: [null, <path d="M22 48C18 24 32 13 52 13c18 0 29 12 26 35-3-9-7-13-12-16-10 1-22-2-29-7-4 8-9 12-15 23z" />],
  pics: [null, <path d="M22 45l-3-15 9 4 1-14 10 8 6-14 8 12 10-10 2 14 11-4-3 10 7 9c-6-6-14-9-30-9s-22 3-28 9z" />],
  boucles: [null, <><circle cx="25" cy="35" r="11" /><circle cx="37" cy="22" r="12" /><circle cx="53" cy="18" r="12" /><circle cx="68" cy="25" r="12" /><circle cx="77" cy="38" r="10" /></>],
  afro: [<circle cx="50" cy="38" r="36" />, <path d="M23 45c2-15 12-21 27-21s25 6 27 21c4-20-8-31-27-31S19 25 23 45z" />],
  long: [<path d="M15 86C9 32 22 10 50 10s41 22 35 76z" />, <path d="M22 48C20 26 32 15 50 15s30 11 28 33c-8-10-14-16-20-22-8 10-22 14-36 22z" />],
  carre: [<path d="M17 68C13 28 26 11 50 11s37 17 33 57c-8 4-14 2-18-2H35c-4 4-10 6-18 2z" />, <path d="M22 45c0-20 12-30 28-30s28 10 28 30c-4-4-6-6-8-7H30c-2 1-4 3-8 7z" />],
  couettes: [<><ellipse cx="13" cy="54" rx="10" ry="18" /><ellipse cx="87" cy="54" rx="10" ry="18" /></>, <path d="M21 46C19 24 32 13 50 13s31 11 29 33c-6-10-14-17-29-21-15 4-23 11-29 21z" />],
  tresses: [<><path d="M16 44h12v14l-3 8 3 8-3 8 2 8H14l2-8-3-8 3-8z" /><path d="M72 44h12v14l-3 8 3 8-3 8 2 8H70l2-8-3-8 3-8z" /></>, <path d="M21 47C19 24 32 13 50 13s31 11 29 34c-5-13-15-21-29-22-14 1-24 9-29 22z" />],
  chignon: [<circle cx="50" cy="11" r="11" />, <path d="M21 47C18 25 31 15 50 15s32 10 29 32c-6-13-15-18-29-18s-23 5-29 18z" />],
  chauve: [null, <><path d="M21 52c-3-8-1-14 3-17 0 6 0 11-1 17zM79 52c3-8 1-14-3-17 0 6 0 11 1 17z" /></>],
  voile: [<path d="M10 100C8 32 22 9 50 9s42 23 40 91z" />, <path fillRule="evenodd" d="M50 11c24 0 34 18 33 42-1 22-14 36-33 36S18 75 17 53C16 29 26 11 50 11zm0 14c-16 0-24 11-24 26s9 27 24 27 24-12 24-27-8-26-24-26z" />],
  casquette: [null, <><path d="M21 42C20 22 33 13 50 13s30 9 29 29z" /><path d="M20 40h52c10 0 18 3 20 8-20-3-50-3-72 0z" opacity=".75" /></>]
} satisfies Record<string, [ReactNode, ReactNode]>
const TENUES: Tenue[] = [
  [0, '#b04a22', '#8edcb5', '#e2483d', 'couettes', 'taches'], [4, '#1f1b2e', '#ffd95a', '#7a4fd0', 'tresses'], [1, '#e2a63a', '#b6a5f5', '#12784a', 'long', 'lunettes'], [5, '#1f1b2e', '#ff9fc0', '#ff8a3d', 'afro', 'boucles'],
  [2, '#5b3420', '#6fb6e8', '#27306f', 'court', 'barbe'], [0, '#c9ccd6', '#ffc08a', '#4a5488', 'raie', 'lunettes moustache'], [1, '#c9ccd6', '#8ed0ff', '#b04a7a', 'boucles', 'lunettes'], [3, '#2f7f86', '#ffd9a8', '#2f7f86', 'voile'],
  [4, '#1f1b2e', '#8edcb5', '#e2483d', 'court', 'barbe lunettes'], [0, '#e9d08c', '#ff9f7a', '#1769e0', 'pics', 'taches'], [1, '#7b4a2b', '#ffd95a', '#e2483d', 'chauve', 'barbe'], [2, '#1f1b2e', '#ff9fc0', '#27306f', 'carre'],
  [3, '#2c2340', '#b6a5f5', '#ffb300', 'pics'], [1, '#e2483d', '#8ed0ff', '#27306f', 'casquette', 'taches'], [5, '#1f1b2e', '#6fb6e8', '#12784a', 'chignon', 'boucles'], [0, '#7b4a2b', '#ffc08a', '#7a4fd0', 'carre', 'lunettes noeud']
]
const Yeux = ({ y = 51, c = '#1b2250' }: { y?: number; c?: string }) => <><circle cx="40" cy={y} r="3.6" fill={c} /><circle cx="60" cy={y} r="3.6" fill={c} /></>
const Joues = () => <g fill="#f0705a" opacity=".45"><circle cx="32" cy="59" r="4.5" /><circle cx="68" cy="59" r="4.5" /></g>
const Sourire = ({ c = '#1b2250' }: { c?: string }) => <path d="M40 62q10 9 20 0" fill="none" stroke={c} strokeWidth="3" strokeLinecap="round" />
function Personne({ t: [p, c, fond, habit, coiffe, plus = ''] }: { t: Tenue }) {
  const [derriere, devant] = COIFFES[coiffe], peau = PEAUX[p], a = (x: string) => plus.split(' ').includes(x)
  return <><circle cx="50" cy="50" r="50" fill={fond} /><g fill={c}>{derriere}</g><path d="M22 100c2-16 12-20 28-20s26 4 28 20z" fill={habit} /><path d="M42 70h16v14q-8 6-16 0z" fill={peau} /><ellipse cx="50" cy="50" rx="27" ry="29" fill={peau} />
    {a('barbe') && <path d="M24 56c2 18 12 25 26 25s24-7 26-25c-5 4-8 3-12 0-8-3-20-3-28 0-4 3-7 4-12 0z" fill={c === '#c9ccd6' ? c : coiffe === 'chauve' ? '#7b4a2b' : c} />}
    <g fill={c}>{devant}</g><Yeux /><Joues />{a('barbe') ? <path d="M41 64q9 8 18 0" fill="#fff" stroke="#fff" strokeWidth="2" strokeLinejoin="round" /> : <Sourire />}
    {a('moustache') && <path d="M36 62c4-6 11-6 14-2 3-4 10-4 14 2-5 2-10 2-14-1-4 3-9 3-14 1z" fill={c} />}
    {a('taches') && <g fill="#b0603a" opacity=".6"><circle cx="35" cy="56" r="1.2" /><circle cx="31" cy="58" r="1.2" /><circle cx="35" cy="60" r="1.2" /><circle cx="65" cy="56" r="1.2" /><circle cx="69" cy="58" r="1.2" /><circle cx="65" cy="60" r="1.2" /></g>}
    {a('lunettes') && <g fill="#ffffff40" stroke="#1b2250" strokeWidth="2.4"><circle cx="39" cy="51" r="9" /><circle cx="61" cy="51" r="9" /><path d="M48 50q2-2 4 0M30 49l-6-2M70 49l6-2" fill="none" /></g>}
    {a('boucles') && <g fill="#ffcf33"><circle cx="23" cy="63" r="3.4" /><circle cx="77" cy="63" r="3.4" /></g>}
    {a('noeud') && <path d="M70 20l-12-7v14zM70 20l12-7v14z" fill="#e2483d" />}</>
}
/* Des animaux, pour ceux qui préfèrent */
const Museau = ({ c, nez = '#1b2250' }: { c: string; nez?: string }) => <><ellipse cx="50" cy="65" rx="15" ry="11" fill={c} /><path d="M45 59h10l-5 6z" fill={nez} stroke={nez} strokeWidth="2" strokeLinejoin="round" /><path d="M50 65v3q-5 5-9 1M50 68q5 5 9 1" fill="none" stroke="#1b2250" strokeWidth="2.4" strokeLinecap="round" /></>
const ANIMAUX: [fond: string, dessin: ReactNode][] = [
  ['#ffd95a', <><path d="M20 46l2-32 20 14zM80 46l-2-32-20 14z" fill="#f29a3f" /><path d="M26 36l1-13 9 7zM74 36l-1-13-9 7z" fill="#ffc9b0" /><circle cx="50" cy="55" r="33" fill="#f29a3f" /><path d="M50 22v12M40 24l2 9M60 24l-2 9" stroke="#c96f1c" strokeWidth="4" strokeLinecap="round" /><Yeux /><Museau c="#fff1dc" nez="#e2483d" /><path d="M14 60l16 3M14 70l16-2M86 60l-16 3M86 70l-16-2" stroke="#1b2250" strokeWidth="1.8" strokeLinecap="round" /></>],
  ['#8ed0ff', <><path d="M22 28c-14 4-14 34-4 40 8 2 12-20 12-34zM78 28c14 4 14 34 4 40-8 2-12-20-12-34z" fill="#7b4a2b" /><circle cx="50" cy="52" r="32" fill="#c98d5f" /><ellipse cx="61" cy="49" rx="12" ry="14" fill="#7b4a2b" /><Yeux c="#1b1130" /><Museau c="#f9e4cf" /></>],
  ['#ff9fc0', <><ellipse cx="36" cy="22" rx="9" ry="24" fill="#f4f1f7" /><ellipse cx="64" cy="22" rx="9" ry="24" fill="#f4f1f7" /><ellipse cx="36" cy="24" rx="4" ry="16" fill="#ffb7cd" /><ellipse cx="64" cy="24" rx="4" ry="16" fill="#ffb7cd" /><circle cx="50" cy="60" r="30" fill="#f4f1f7" /><Yeux y={55} /><path d="M46 64h8l-4 5z" fill="#ff7fa5" /><path d="M46 72h8v8h-8z" fill="#fff" stroke="#c9ccd6" strokeWidth="1.5" /><Joues /></>],
  ['#8edcb5', <><circle cx="22" cy="26" r="13" fill="#1f1b2e" /><circle cx="78" cy="26" r="13" fill="#1f1b2e" /><circle cx="50" cy="54" r="34" fill="#fff" /><ellipse cx="38" cy="50" rx="10" ry="12" fill="#1f1b2e" transform="rotate(20 38 50)" /><ellipse cx="62" cy="50" rx="10" ry="12" fill="#1f1b2e" transform="rotate(-20 62 50)" /><Yeux c="#fff" /><Museau c="#fff" /></>],
  ['#b6a5f5', <><path d="M16 50l2-38 26 20zM84 50l-2-38-26 20z" fill="#e0642a" /><path d="M24 34l1-12 10 8zM76 34l-1-12-10 8z" fill="#1f1b2e" /><path d="M14 44c10-16 62-16 72 0-4 24-20 42-36 44C34 86 18 68 14 44z" fill="#e0642a" /><path d="M14 46c14 2 26 10 36 22 10-12 22-20 36-22-4 24-20 40-36 42-16-2-32-18-36-42z" fill="#fff" /><Yeux y={52} /><path d="M44 78h12l-6 8z" fill="#1f1b2e" /></>],
  ['#ffc08a', <><circle cx="24" cy="28" r="12" fill="#8a5a36" /><circle cx="76" cy="28" r="12" fill="#8a5a36" /><circle cx="24" cy="28" r="6" fill="#d9a87a" /><circle cx="76" cy="28" r="6" fill="#d9a87a" /><circle cx="50" cy="55" r="34" fill="#8a5a36" /><Yeux /><Museau c="#e8c49c" /></>],
  ['#ff9f7a', <><circle cx="50" cy="52" r="43" fill="#c9701f" /><circle cx="50" cy="54" r="30" fill="#ffc64d" /><circle cx="26" cy="32" r="7" fill="#ffc64d" /><circle cx="74" cy="32" r="7" fill="#ffc64d" /><Yeux /><Museau c="#fff1dc" /></>],
  ['#6fb6e8', <><circle cx="31" cy="26" r="13" fill="#5cb85a" /><circle cx="69" cy="26" r="13" fill="#5cb85a" /><ellipse cx="50" cy="57" rx="37" ry="31" fill="#5cb85a" /><circle cx="31" cy="25" r="8" fill="#fff" /><circle cx="69" cy="25" r="8" fill="#fff" /><circle cx="32" cy="26" r="4" fill="#1b2250" /><circle cx="68" cy="26" r="4" fill="#1b2250" /><path d="M28 60q22 20 44 0" fill="none" stroke="#1b2250" strokeWidth="3.4" strokeLinecap="round" /><g fill="#f0705a" opacity=".5"><circle cx="24" cy="54" r="5" /><circle cx="76" cy="54" r="5" /></g></>],
  ['#ffd9f0', <><path d="M50 2l7 26H43z" fill="#ffcf33" /><path d="M24 36l0-18 14 12zM76 36l0-18-14 12z" fill="#fff" /><path d="M20 90C6 60 12 30 40 24c-12 14-10 40-8 66z" fill="#a56be8" /><path d="M30 30c10-8 30-8 40 0 8 12 6 34 0 50-6 12-34 12-40 0-6-16-8-38 0-50z" fill="#fff" /><path d="M34 26c8-6 14-4 18 4-6 2-12 2-18-4z" fill="#ff7fa5" /><Yeux y={50} /><ellipse cx="50" cy="75" rx="15" ry="10" fill="#ffd3e0" /><circle cx="45" cy="74" r="1.8" fill="#1b2250" /><circle cx="55" cy="74" r="1.8" fill="#1b2250" /><path d="M44 80q6 4 12 0" fill="none" stroke="#1b2250" strokeWidth="2.2" strokeLinecap="round" /></>],
  ['#d6ebf6', <><ellipse cx="50" cy="56" rx="35" ry="39" fill="#27306f" /><path d="M50 40c6-14 28-10 26 12-1 20-12 38-26 38S25 72 24 52c-2-22 20-26 26-12z" fill="#fff" /><Yeux y={50} /><path d="M42 58h16l-8 10z" fill="#ff9a2e" /><Joues /></>],
  ['#8edcb5', <><path d="M18 40l2-26 22 14zM82 40l-2-26-22 14z" fill="#7a5638" /><ellipse cx="50" cy="55" rx="35" ry="37" fill="#9a6f4a" /><circle cx="36" cy="46" r="14" fill="#fff" /><circle cx="64" cy="46" r="14" fill="#fff" /><circle cx="37" cy="47" r="6" fill="#1b2250" /><circle cx="63" cy="47" r="6" fill="#1b2250" /><path d="M44 57h12l-6 10z" fill="#ff9a2e" /><path d="M36 76q5 5 9 0 5 5 10 0 5 5 9 0" fill="none" stroke="#e8c49c" strokeWidth="3" strokeLinecap="round" /></>],
  ['#ffd95a', <><path d="M30 26l6-14 8 11 6-13 6 13 8-11 6 14z" fill="#12784a" /><ellipse cx="50" cy="55" rx="35" ry="32" fill="#46b978" /><ellipse cx="50" cy="69" rx="25" ry="15" fill="#8fe0b0" /><Yeux y={48} /><circle cx="44" cy="64" r="1.8" fill="#12784a" /><circle cx="56" cy="64" r="1.8" fill="#12784a" /><path d="M36 71q14 10 28 0" fill="none" stroke="#1b2250" strokeWidth="3" strokeLinecap="round" /><path d="M42 74l3 5 3-4zM52 75l3 4 3-5z" fill="#fff" /></>]
]
function Tete({ n }: { n: number }) {
  if (n < 8) return <Ancien n={n} />
  if (n < 24) return <Personne t={TENUES[n - 8]} />
  const [fond, dessin] = ANIMAUX[n - 24]; return <><circle cx="50" cy="50" r="50" fill={fond} />{dessin}</>
}
const borne = (n = 0) => ((n | 0) + NB_VISAGES) % NB_VISAGES
export const Visage = ({ n, taille = '' }: { n?: number; taille?: '' | 'p' | 'g' }) => <svg className={`av ${taille}`} viewBox="0 0 100 100" aria-hidden="true"><Tete n={borne(n)} /></svg>
export const Visages = ({ a, b, taille = '' }: { a?: number; b?: number; taille?: '' | 'p' }) => (
  <svg className={`av ${taille}`} viewBox="0 0 100 100" aria-hidden="true"><g transform="scale(.64)"><Tete n={borne(a)} /></g><g transform="translate(36 36) scale(.64)"><Tete n={borne(b)} /></g></svg>
)
