import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { appel, heure, jour, lire, nomConv, poster, preparerFichier, quoi, type Conv, type Etat, type EtatAdulte, type Msg } from './api.ts'
import { Icone, Visage } from './dessins.tsx'
import { VisageConv } from './Discussions.tsx'
import type { Commun } from './Espace.tsx'
import { connu, corrigerIA, corrigerLocal, motsDe, remplacer, type Idee } from './ecriture.ts'
import { Champ, Feuille, Formulaire, Loupe, TexteSyl, annoncer, erreur } from './ui.tsx'
import { direMot, direPhrase, preparerVoix } from './voix.ts'

const Piece = ({ m, charge }: { m: Msg; charge?: () => void }) => !m.media ? null : m.etat === 'refuse' ? <p className="att">{m.media.genre === 'video' ? 'Vidéo' : 'Photo'} non envoyée : un parent a dit non.</p>
  : m.media.genre === 'video' ? <video src={`/api/medias/${m.media.id}`} controls playsInline preload="metadata" onLoadedMetadata={charge} /> : <img src={`/api/medias/${m.media.id}`} alt="Photo envoyée" onLoad={charge} />

export function Decision({ m, fini }: { m: Msg; fini: () => void }) {
  const [occupe, setOccupe] = useState(false)
  const go = async (oui: boolean) => { setOccupe(true); try { await poster(`/messages/${m.id}/decision`, { oui }) } catch (e) { erreur(e) } fini(); setOccupe(false) }
  return <div className="rg"><button className="btn non" disabled={occupe} onClick={() => go(false)}>Refuser</button><button className="btn ok" disabled={occupe} onClick={() => go(true)}>Autoriser l'envoi</button></div>
}

export function Conversation({ etat, conv, mesAides, ...c }: { etat: Etat; conv: Conv; mesAides?: () => void } & Commun) {
  const enfant = etat.moi.genre === 'enfant', aides = 'aides' in etat ? etat.aides : null, prenoms = Object.values(etat.personnes).map((p) => p.prenom)
  const [ms, setMs] = useState<Msg[]>([]), [plus, setPlus] = useState(false), [pret, setPret] = useState(false), [mot, setMot] = useState(''), [gerer, setGerer] = useState(false)
  const [apercu, setApercu] = useState<Awaited<ReturnType<typeof preparerFichier>> | null>(null), [relire, setRelire] = useState<{ avant: string; apres: string } | null>(null)
  const [txt, setTxt] = useState(''), [idees, setIdees] = useState<Idee[]>([]), [occupe, setOccupe] = useState(false)
  const non = useRef(new Set<string>()), fil = useRef<HTMLDivElement>(null), zone = useRef<HTMLTextAreaElement>(null), fichier = useRef<HTMLInputElement>(null), bas = useRef(true), luJusqua = useRef(0)
  const versLeBas = useCallback(() => { const f = fil.current; if (f && bas.current) f.scrollTop = f.scrollHeight }, [])

  const charger = useCallback(async () => {
    try { const r = await lire<{ plus: boolean; messages: Msg[] }>(`/conversations/${conv.id}/messages`); setMs((v) => { const d = r.messages[0]?.id ?? 0, vieux = r.plus ? v.filter((m) => m.id < d) : []; if (!vieux.length) setPlus(r.plus); return [...vieux, ...r.messages] }); setPret(true) } catch (e) { erreur(e) }
  }, [conv.id])
  useEffect(() => { charger() }, [c.signal, charger])
  useEffect(() => { if (enfant) preparerVoix() }, [])
  const anciens = async () => { const f = fil.current!, h = f.scrollHeight; try { const r = await lire<{ plus: boolean; messages: Msg[] }>(`/conversations/${conv.id}/messages?avant=${ms[0].id}`); bas.current = false; setMs((v) => [...r.messages, ...v]); setPlus(r.plus); requestAnimationFrame(() => (f.scrollTop = f.scrollHeight - h)) } catch (e) { erreur(e) } }
  useLayoutEffect(versLeBas, [ms, txt, idees, mot])
  useEffect(() => { // marquer comme lu, seulement si l'écran est vraiment regardé
    const marquer = () => { const d = ms.at(-1)?.id ?? 0; if (!document.hidden && conv.dedans && d > luJusqua.current) { luJusqua.current = d; appel('POST', `/conversations/${conv.id}/lu`, { id: d }).catch(() => {}) } }
    marquer(); document.addEventListener('visibilitychange', marquer); return () => document.removeEventListener('visibilitychange', marquer)
  }, [ms, conv.dedans])

  /* Idées de mots pendant que l'enfant écrit */
  const ajouter = (l: Idee[], devant = false) => setIdees((v) => { const n = l.filter((i) => !non.current.has(i.de) && motsDe(zone.current?.value ?? '').includes(i.de)); return devant ? [...n, ...v.filter((x) => !n.some((y) => y.de === x.de))] : [...v, ...n.filter((x) => !v.some((y) => y.de === x.de))] })
  useEffect(() => {
    if (!aides) return
    setIdees((v) => v.filter((i) => motsDe(txt).includes(i.de)))
    if (!aides.proposer || !txt.trim()) return
    const finis = motsDe(txt); if (/\p{L}$/u.test(txt)) finis.pop() // on laisse finir le mot en cours
    const a = setTimeout(() => ajouter(corrigerLocal(finis.join(' '), prenoms).mots), 300)
    const b = setTimeout(() => { if (motsDe(txt).some((m) => !connu(m, prenoms) && !non.current.has(m))) (aides.ia ? corrigerIA(txt.trim()) : Promise.resolve(corrigerLocal(txt, prenoms))).then((r) => zone.current?.value === txt && ajouter(r.mots, true)).catch(() => {}) }, 1500)
    return () => { clearTimeout(a); clearTimeout(b) }
  }, [txt, aides?.proposer, aides?.ia])

  const envoyer = async (t: string) => { bas.current = true; setOccupe(true); setRelire(null); try { await poster(`/conversations/${conv.id}/messages`, { texte: t }); setTxt(''); setIdees([]); setMot(''); non.current.clear(); await charger() } catch (e) { erreur(e) } finally { setOccupe(false) } }
  const soumettre = async (e?: FormEvent) => {
    e?.preventDefault(); const t = txt.trim(); if (!t || occupe) return
    if (aides?.corriger) { setOccupe(true); let r; try { r = aides.ia ? await corrigerIA(t) : corrigerLocal(t, prenoms) } catch { r = corrigerLocal(t, prenoms) } setOccupe(false); if (r.phrase !== t) { setRelire({ avant: t, apres: r.phrase }); return } }
    envoyer(t)
  }
  const choisirFichier = async (f?: File) => { if (!f) return; try { setApercu(await preparerFichier(f)) } catch (e) { erreur(e) } }
  const fermerApercu = () => { if (apercu) URL.revokeObjectURL(apercu.url); setApercu(null) }
  const envoyerFichier = async () => { const f = new FormData(); f.set('fichier', apercu!.blob, 'media'); f.set('texte', txt.trim()); bas.current = true; const r = await appel<Msg>('POST', `/conversations/${conv.id}/media`, f); fermerApercu(); setTxt(''); setIdees([]); await charger(); if (r.etat === 'attente') annoncer('Demande envoyée à tes parents.') }

  useLayoutEffect(() => { const z = zone.current; if (z) { z.style.height = '46px'; z.style.height = Math.min(120, Math.max(46, z.scrollHeight)) + 'px' } }, [txt])
  const mesEnfants = 'enfants' in etat ? etat.enfants.map((x) => x.id) : [], gerable = conv.membres.some((m) => mesEnfants.includes(m))
  let j = ''
  return (
    <>
      <header className="hd"><button className="ic retour" onClick={() => c.aller({})} aria-label="Retour"><Icone n="dos" /></button><VisageConv e={etat} c={conv} taille="p" /><h2>{nomConv(etat, conv)}<small>{conv.type === 'groupe' ? conv.membres.map((m) => (m === etat.moi.id ? 'moi' : quoi(etat, m).prenom)).join(', ') : conv.dedans ? '' : 'Tu lis en tant que parent'}</small></h2>
        {enfant ? <button className="ic aides" onClick={mesAides} aria-label="Mes aides pour lire et écrire"><Icone n="abc" /></button> : gerable && <button className="ic" onClick={() => setGerer(true)} aria-label="Gérer la discussion"><Icone n="pts" /></button>}</header>
      <div className={`fd${aides?.lire ? ' lire' : ''}`} ref={fil} onScroll={(e) => { const f = e.currentTarget; bas.current = f.scrollHeight - f.scrollTop - f.clientHeight < 90 }}>
        {plus ? <button className="bas" onClick={anciens}>Voir les messages d'avant</button> : <p className="inf">{enfant ? 'Tes parents peuvent lire cette discussion.' : 'Les messages des enfants sont visibles par leurs parents.'}</p>}
        {ms.map((m) => {
          const moi = m.auteur === etat.moi.id, d = jour(m.cree), neuf = d !== j; j = d
          return <Fragment key={m.id}>{neuf && <p className="inf">{d}</p>}<div className={`ms${moi ? ' moi' : ''}`}>
            {!moi && (conv.type === 'groupe' || !conv.dedans || !conv.membres.includes(m.auteur)) && <div className="qui">{quoi(etat, m.auteur).prenom}</div>}
            <Piece m={m} charge={versLeBas} />
            {m.etat === 'attente' && <p className="att">{moi ? 'En attente du oui de tes parents' : 'En attente de ton accord'}</p>}{m.aDecider && <Decision m={m} fini={() => { charger(); c.rafraichir() }} />}
            {m.texte && <div className="tx">{aides?.lire ? <TexteSyl t={m.texte} choisir={setMot} /> : m.texte}</div>}
            <div className="pied">{aides?.lire && m.texte && <button className="ic" aria-label="Écouter le message" onClick={() => direPhrase(m.texte.replace(/\*+/g, ' ')).catch(erreur)}><Icone n="son" /></button>}{m.nonRemis && 'non remis à ton enfant, '}{heure(m.cree)}</div>
          </div></Fragment>
        })}
        {pret && !ms.length && <p className="inf">Dis bonjour !</p>}
      </div>
      {mot && <Loupe key={mot} mot={mot} fermer={() => setMot('')} />}
      {!conv.peutEcrire ? <div className="stop">Cette discussion est en pause.{enfant && ' Parles-en avec tes parents.'}</div> : <>
        {aides && txt.trim() && (aides.ecrire || idees.length > 0) && <div className="aide">{aides.ecrire && <div className="lec"><TexteSyl t={txt} /></div>}
          {idees.slice(0, 2).map((i) => <div key={i.de} className="idee"><span>Tu veux dire</span><button type="button" className="prop" onClick={() => { setTxt(remplacer(txt, i)); zone.current?.focus(); direMot(i.par).catch(() => {}) }}>{i.par}</button><button type="button" className="ic" aria-label={`Écouter ${i.par}`} onClick={() => direMot(i.par).catch(erreur)}><Icone n="son" /></button><button type="button" className="ic" aria-label="Non, garder mon mot" onClick={() => { non.current.add(i.de); setIdees(idees.filter((x) => x !== i)) }}><Icone n="x" /></button></div>)}</div>}
        <form className="cp" onSubmit={soumettre}><button type="button" className="ic" aria-label="Envoyer une photo ou une vidéo" onClick={() => fichier.current?.click()}><Icone n="img" /></button><input ref={fichier} type="file" accept="image/*,video/mp4,video/quicktime" hidden onChange={(e) => { choisirFichier(e.target.files?.[0]); e.target.value = '' }} />
          <textarea ref={zone} rows={1} value={txt} maxLength={1000} placeholder="Écris ton message" aria-label="Ton message" spellCheck={!enfant} autoCorrect={enfant ? 'off' : 'on'} onChange={(e) => { setTxt(e.target.value); setMot('') }} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && matchMedia('(pointer:fine)').matches) { e.preventDefault(); soumettre() } }} />
          <button className="go" aria-label="Envoyer" disabled={occupe || !txt.trim()}><Icone n="go" /></button></form></>}

      {apercu && <Feuille titre={apercu.genre === 'video' ? 'Envoyer cette vidéo ?' : 'Envoyer cette photo ?'} fermer={fermerApercu}>{apercu.genre === 'video' ? <video className="media-ap" src={apercu.url} controls playsInline /> : <img className="media-ap" src={apercu.url} alt="Aperçu" />}<p className="note">{enfant ? 'Tes parents vont recevoir une demande. Elle partira quand ils diront oui.' : 'Elle part tout de suite, sans sa position GPS.'}</p><Formulaire bouton={enfant ? 'Demander à mes parents' : 'Envoyer'} envoyer={envoyerFichier} /></Feuille>}
      {relire && <Feuille titre="On relit ensemble ?" fermer={() => setRelire(null)}><p className="note">Tu as écrit</p><p className="lec avant">{relire.avant}</p><p className="note">Avec la bonne orthographe</p><p className="lec corr"><TexteSyl t={relire.apres} change={new Set(motsDe(relire.avant))} /></p><button className="btn ok pl" onClick={() => envoyer(relire.apres)}>Envoyer avec les corrections</button><button className="btn pl" onClick={() => envoyer(relire.avant)}>Garder mes mots</button></Feuille>}
      {gerer && <Gerer etat={etat as EtatAdulte} conv={conv} fermer={() => setGerer(false)} {...c} />}
    </>
  )
}

function Gerer({ etat, conv, fermer, ...c }: { etat: EtatAdulte; conv: Conv; fermer: () => void } & Commun) {
  const [m, setM] = useState(conv.membres), [sur, setSur] = useState(false), gens = [...new Set([etat.moi.id, ...conv.membres, ...etat.joignables])]
  if (sur) return <Feuille titre="Supprimer la discussion ?" fermer={fermer}><p>Tous ses messages, photos et vidéos seront effacés pour tout le monde.</p><Formulaire danger bouton="Tout supprimer" envoyer={async () => { await appel('DELETE', `/conversations/${conv.id}`); c.aller({}); await c.rafraichir() }} /></Feuille>
  return (
    <Feuille titre="Gérer la discussion" fermer={fermer}>
      {conv.type === 'groupe' && <Formulaire bouton="Enregistrer" envoyer={async (f) => { await appel('PATCH', `/conversations/${conv.id}`, { nom: f.get('nom'), membres: m }); await c.rafraichir(); fermer() }}><Champ nom="nom" titre="Nom du groupe" defaultValue={conv.nom} maxLength={40} /><div>{gens.map((i) => <label key={i} className="li nu"><Visage n={quoi(etat, i).avatar} taille="p" /><div><b>{i === etat.moi.id ? 'Moi' : quoi(etat, i).prenom}</b></div><input type="checkbox" className="cx" checked={m.includes(i)} onChange={(e) => setM(e.target.checked ? [...m, i] : m.filter((x) => x !== i))} /></label>)}</div></Formulaire>}
      <button className="btn non pl" onClick={() => setSur(true)}>Supprimer la discussion</button>
    </Feuille>
  )
}
