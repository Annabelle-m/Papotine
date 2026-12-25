import { useCallback, useEffect, useState } from 'react'
import { lire, quandSessionPerdue, type Moi } from './api.ts'
import { Espace } from './Espace.tsx'
import { pastille } from './notifications.ts'
import { Accueil, Verrou } from './Seuil.tsx'
import { Annonce } from './ui.tsx'

/** Le serveur dit qui est là ; l'écran suit. */
export function App() {
  const [moi, setMoi] = useState<Moi | null>(null), [panne, setPanne] = useState('')
  const recharger = useCallback(async () => { try { setMoi(await lire<Moi>('/moi')); setPanne('') } catch (e) { setPanne((e as Error).message) } }, [])
  useEffect(() => { quandSessionPerdue(recharger); recharger() }, [])
  useEffect(() => { if (moi?.role === 'visiteur') pastille(0) }, [moi?.role])
  return (
    <>
      {!moi ? <div className="seuil"><div className="carte centre"><h1>Papotine</h1><p>{panne || 'Ouverture…'}</p>{panne && <button className="btn ok" onClick={recharger}>Réessayer</button>}</div></div>
        : moi.role === 'visiteur' ? <Accueil installe={moi.installe} entrer={recharger} />
        : moi.role === 'enfant' && !moi.ouvert ? <Verrou moi={moi} entrer={recharger} />
        : <Espace key={moi.role} role={moi.role} recharger={recharger} />}
      <Annonce />
    </>
  )
}
