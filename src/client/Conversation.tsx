import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { appel, heure, jour, lire, nomConv, poster, preparerFichier, quoi, type Conv, type Etat, type EtatAdulte, type Msg } from './api.ts'
import { Icone, Visage } from './dessins.tsx'
import { SupprimerConv, VisageConv } from './Discussions.tsx'
import type { Commun } from './Espace.tsx'
import { connu, corrigerIA, corrigerLocal, motsDe, relireAdulte, remplacer, type Idee } from './ecriture.ts'
import { Champ, Feuille, Formulaire, Loupe, TexteSyl, annoncer, erreur } from './ui.tsx'
import { arreterVoix, direMot, direPhrase, preparerVoix } from './voix.ts'

const Piece = ({ m, charge }: { m: Msg; charge?: () => void }) => !m.media ? null : m.etat === 'refuse' ? <p className="att">{m.media.genre === 'video' ? 'Vidéo' : 'Photo'} non envoyée : {m.refusPar || 'un parent'} a dit non.</p>
  : m.media.genre === 'video' ? <video src={`/api/medias/${m.media.id}`} controls playsInline preload="metadata" onLoadedMetadata={charge} /> : <img src={`/api/medias/${m.media.id}`} alt="Photo envoyée" onLoad={charge} />

/** L'enfant écoute sa phrase avant de l'envoyer. Un deuxième appui arrête la lecture. */
export function Ecouter({ t, cle, change }: { t: string; cle: string; change?: (joue: boolean) => void }) {
  const [joue, setJoue] = useState(false), vivant = useRef(true)
  useEffect(() => { change?.(joue) }, [joue])
  useEffect(() => { if (joue) arreterVoix() }, [t]) // la phrase a changé pendant la lecture
  useEffect(() => { vivant.current = true; return () => { vivant.current = false; arreterVoix() } }, [])
  const go = async () => { if (joue) { arreterVoix(); setJoue(false); return } setJoue(true); try { await direPhrase(t, cle) } catch (e) { erreur(e) } if (vivant.current) setJoue(false) }
  // onMouseDown : le clavier de la tablette reste ouvert
  return <button type="button" className={`btn ecoute${joue ? ' joue' : ''}`} onMouseDown={(e) => e.preventDefault()} onClick={go}><Icone n={joue ? 'x' : 'son'} />{joue ? 'Arrêter' : 'Écouter'}</button>
}

/** Surligne les mots qui ont changé. */
function Differences({ avant, apres }: { avant: string; apres: string }) {
  const deja = new Set(avant.split(/\s+/))
  return <>{apres.split(/(\s+)/).map((m, i) => m.trim() && !deja.has(m) ? <mark key={i}>{m}</mark> : m)}</>
}

export function Decision({ m, fini, etat }: { m: Msg; fini: () => void; etat: Etat }) {
  const [occupe, setOccupe] = useState(false)
  const go = async (oui: boolean) => { setOccupe(true); try { await poster(`/messages/${m.id}/decision`, { oui }) } catch (e) { erreur(e) } fini(); setOccupe(false) }
  return <div className="rg"><button className="btn non" disabled={occupe} onClick={() => go(false)}>Refuser</button><button className="btn ok" disabled={occupe} onClick={() => go(true)}>{m.pour.length ? `Montrer à ${m.pour.map((x) => quoi(etat, x).prenom).join(' et ')}` : "Autoriser l'envoi"}</button></div>
}

export function Conversation({ etat, conv, mesAides, ...c }: { etat: Etat; conv: Conv; mesAides?: () => void } & Commun) {
  const enfant = etat.moi.genre === 'enfant', aides = 'aides' in etat ? etat.aides : null, prenoms = Object.values(etat.personnes).map((p) => p.prenom)
  const [ms, setMs] = useState<Msg[]>([]), [plus, setPlus] = useState(false), [pret, setPret] = useState(false), [mot, setMot] = useState(''), [gerer, setGerer] = useState(false)
  const [apercu, setApercu] = useState<Awaited<ReturnType<typeof preparerFichier>> | null>(null), [relire, setRelire] = useState<{ avant: string; apres: string } | null>(null)
  const [txt, setTxt] = useState(''), [idees, setIdees] = useState<Idee[]>([]), [occupe, setOccupe] = useState(false)
  const [choix, setChoix] = useState<Msg | null>(null), [sur, setSur] = useState(false), [modif, setModif] = useState<Msg | null>(null), [ecoute, setEcoute] = useState('')
  const premier = useRef(Infinity)
  const non = useRef(new Set<string>()), fil = useRef<HTMLDivElement>(null), zone = useRef<HTMLTextAreaElement>(null), fichier = useRef<HTMLInputElement>(null), bas = useRef(true), luJusqua = useRef(0)
  const versLeBas = useCallback(() => { const f = fil.current; if (f && bas.current) f.scrollTop = f.scrollHeight }, [])

  const charger = useCallback(async () => {
    // On relit aussi les anciens messages déjà affichés : l'un d'eux a pu être modifié ou supprimé
    try {
      let r = await lire<{ plus: boolean; messages: Msg[] }>(`/conversations/${conv.id}/messages`), l = r.messages
      while (r.plus && l[0].id > premier.current) { r = await lire(`/conversations/${conv.id}/messages?avant=${l[0].id}`); l = [...r.messages, ...l] }
      premier.current = l[0]?.id ?? Infinity; setMs(l); setPlus(r.plus); setPret(true)
    } catch (e) { erreur(e) }
  }, [conv.id])
  useEffect(() => { charger() }, [c.signal, charger])
  useEffect(() => { if (enfant) preparerVoix() }, [])
  const anciens = async () => { const f = fil.current!, h = f.scrollHeight; try { const r = await lire<{ plus: boolean; messages: Msg[] }>(`/conversations/${conv.id}/messages?avant=${ms[0].id}`); bas.current = false; premier.current = r.messages[0]?.id ?? premier.current; setMs((v) => [...r.messages.filter((m) => !v.some((x) => x.id === m.id)), ...v]); setPlus(r.plus); requestAnimationFrame(() => (f.scrollTop = f.scrollHeight - h)) } catch (e) { erreur(e) } }
  const ecrivent = c.ecrivent.filter((x) => x.conv === conv.id).map((x) => x.qui)
  useLayoutEffect(versLeBas, [ms, txt, idees, mot, ecrivent.length])
  useEffect(() => { // marquer comme lu, seulement si l'écran est vraiment regardé
    const marquer = () => { const d = ms.at(-1)?.id ?? 0; if (!document.hidden && conv.dedans && (d > luJusqua.current || conv.nonLus > 0)) { luJusqua.current = d; appel('POST', `/conversations/${conv.id}/lu`, { id: d }).catch(() => {}) } }
    marquer(); document.addEventListener('visibilitychange', marquer); return () => document.removeEventListener('visibilitychange', marquer)
  }, [ms, conv.dedans, conv.nonLus])

  useEffect(() => { const t = conv.attendre - Date.now(); if (t <= 0) return; const i = setTimeout(c.rafraichir, t + 500); return () => clearTimeout(i) }, [conv.attendre])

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

  const envoyer = async (t: string) => { bas.current = !modif; setOccupe(true); setRelire(null); try { const r = await (modif ? appel<Msg>('PATCH', `/messages/${modif.id}`, { texte: t }) : poster<Msg>(`/conversations/${conv.id}/messages`, { texte: t })); if (r.etat === 'attente') annoncer('Demande envoyée à tes parents.'); setModif(null); setTxt(''); setIdees([]); setMot(''); non.current.clear(); await charger() } catch (e) { erreur(e) } finally { setOccupe(false) } }
  /** Un adulte écrit là où un enfant va lire : on relit d'abord. Si l'IA ne répond pas, le message part tel quel. */
  const vuParIA = useRef('')
  const aRelire = 'enfants' in etat && etat.ia && etat.moi.corriger && conv.membres.some((m) => quoi(etat, m).genre === 'enfant')
  const relecture = async (t: string) => { if (!aRelire || vuParIA.current === t) return null; try { const r = await relireAdulte(t); vuParIA.current = t; return r } catch { annoncer("La correction n'a pas répondu : message non relu."); return null } }
  const soumettre = async (e?: FormEvent) => {
    e?.preventDefault(); const t = txt.trim(); if (!t || occupe) return
    if (aRelire) { setOccupe(true); const r = await relecture(t); setOccupe(false); if (r) { vuParIA.current = ''; setRelire({ avant: t, apres: r }); return } }
    if (aides?.corriger) { setOccupe(true); let r; try { r = aides.ia ? await corrigerIA(t) : corrigerLocal(t, prenoms) } catch { r = corrigerLocal(t, prenoms) } setOccupe(false); if (r.phrase !== t) { setRelire({ avant: t, apres: r.phrase }); return } }
    envoyer(t)
  }
  const modifier = (m: Msg) => { setChoix(null); setModif(m); setTxt(m.texte); setIdees([]); requestAnimationFrame(() => zone.current?.focus()) }
  const annulerModif = () => { setModif(null); setTxt(''); setIdees([]) }
  const supprimer = async (m: Msg) => { await appel('DELETE', `/messages/${m.id}`); if (modif?.id === m.id) annulerModif(); setChoix(null); bas.current = false; await charger() }
  const choisirFichier = async (f?: File) => { if (!f) return; try { setApercu(await preparerFichier(f)) } catch (e) { erreur(e) } }
  const fermerApercu = () => { if (apercu) URL.revokeObjectURL(apercu.url); setApercu(null) }
  const envoyerFichier = async () => {
    const l = txt.trim(), r0 = l ? await relecture(l) : null; if (r0) { setTxt(r0); vuParIA.current = r0; throw new Error(`J'ai corrigé ta légende : « ${r0} » Appuie encore pour envoyer.`) }
    const f = new FormData(); f.set('fichier', apercu!.blob, 'media'); f.set('texte', txt.trim()); bas.current = true; const r = await appel<Msg>('POST', `/conversations/${conv.id}/media`, f); fermerApercu(); setTxt(''); setIdees([]); await charger(); if (r.etat === 'attente') annoncer('Demande envoyée à tes parents.'); else if (r.attendParent) annoncer("Elle s'affichera quand un parent aura dit oui.") }

  useLayoutEffect(() => { const z = zone.current; if (z) { z.style.height = '46px'; z.style.height = Math.min(120, Math.max(46, z.scrollHeight)) + 'px' } }, [txt])
  const mesEnfants = 'enfants' in etat ? etat.enfants.map((x) => x.id) : []
  const surveilles = conv.membres.filter((m) => m !== etat.moi.id && quoi(etat, m).genre === 'enfant' && !mesEnfants.includes(m))
  const mienne = conv.membres.some((m) => mesEnfants.includes(m)) // mon enfant est là : je peux retirer n'importe quel message
  let j = ''
  return (
    <>
      <header className="hd"><button className="ic retour" onClick={() => c.aller({})} aria-label="Retour"><Icone n="dos" /><span>Retour</span></button><VisageConv e={etat} c={conv} taille="p" /><h2>{nomConv(etat, conv)}<small>{conv.type === 'groupe' ? conv.membres.map((m) => (m === etat.moi.id ? 'moi' : quoi(etat, m).prenom)).join(', ') : conv.dedans ? '' : 'Tu lis en tant que parent'}</small></h2>
        {enfant ? <button className="ic aides" onClick={mesAides} aria-label="Mes aides pour lire et écrire"><Icone n="abc" /></button> : <button className="ic" onClick={() => setGerer(true)} aria-label="Gérer la discussion"><Icone n="pts" /></button>}</header>
      <div className={`fd${aides?.lire ? ' lire' : ''}`} ref={fil} onScroll={(e) => { const f = e.currentTarget; bas.current = f.scrollHeight - f.scrollTop - f.clientHeight < 90 }}>
        {plus ? <button className="bas" onClick={anciens}>Voir les messages d'avant</button> : <p className="inf">{enfant ? 'Tes parents peuvent lire cette discussion, même les messages supprimés.' : 'Les parents lisent les messages de leurs enfants, même modifiés ou supprimés.'}</p>}
        {ms.map((m, n) => {
          const moi = m.auteur === etat.moi.id, d = jour(m.cree), neuf = d !== j; j = d; const suite = ms[n + 1]?.auteur === m.auteur && jour(ms[n + 1].cree) === d // le visage est sous le dernier message d'une série
          return <Fragment key={m.id}>{neuf && <p className="inf">{d}</p>}<div className={`rangee${moi ? ' moi' : ''}`}>{suite ? <span className="av" /> : <Visage n={quoi(etat, m.auteur).avatar} />}<div className={`ms${moi ? ' moi' : ''}${m.supprime ? ' sup' : ''}`}>
            {!moi && (conv.type === 'groupe' || !conv.dedans || !conv.membres.includes(m.auteur)) && <div className="qui">{quoi(etat, m.auteur).prenom}</div>}
            {!!m.supprime && <p className="att">{m.texte || m.media ? `Supprimé ${jour(m.supprime).toLowerCase()} à ${heure(m.supprime)}, visible seulement par les parents` : 'Message supprimé'}</p>}
            <Piece m={m} charge={versLeBas} />
            {m.etat === 'refuse' && !m.media && !m.supprime && <p className="att">Message non envoyé : {m.refusPar || 'un parent'} a dit non</p>}
            {m.etat === 'attente' && !m.supprime && <p className="att">{moi ? 'En attente du oui de tes parents' : 'En attente de ton accord'}</p>}{(m.attendParent || m.pour.length > 0) && <p className="att">{m.pour.length ? `${m.pour.map((x) => quoi(etat, x).prenom).join(' et ')} ne voit pas encore ce message` : "Un parent doit d'abord dire oui"}</p>}{m.nonMontre && <p className="att">Non remis : {m.refusPar || 'un parent'} a dit non</p>}{m.recolle && <p className="att">Mot découpé : {m.recolle}</p>}{m.aDecider && <Decision etat={etat} m={m} fini={() => { charger(); c.rafraichir() }} />}
            {m.texte && <div className="tx">{aides?.lire ? <TexteSyl t={m.texte} choisir={setMot} cle={'m' + m.id} /> : m.texte}</div>}
            {m.versions.length > 0 && <details className="hist"><summary>Avant modification</summary>{m.versions.map((v) => <p key={v.cree}>{v.texte}<small>{jour(v.cree)}, {heure(v.cree)}</small></p>)}</details>}
            <div className="pied">{aides?.lire && m.texte && <button className="ic" aria-label="Écouter le message" onClick={() => direPhrase(m.texte.replace(/\*/g, ' '), 'm' + m.id).catch(erreur)}><Icone n="son" /></button>}{m.nonRemis && 'non remis à ton enfant, '}{m.modifie && (!m.supprime || m.texte) && 'modifié, '}{heure(m.cree)}{(moi || mienne) && !m.supprime && <button className="ic pts" aria-label={moi ? 'Modifier ou supprimer ce message' : 'Supprimer ce message'} onClick={() => { setSur(false); setChoix(m) }}><Icone n="pts" /></button>}</div>
          </div></div></Fragment>
        })}
        {ecrivent.map((q) => <div key={q} className="rangee"><Visage n={quoi(etat, q).avatar} /><div className="ms ecrit" role="status" aria-label={`${quoi(etat, q).prenom} est en train d'écrire`}>{(conv.type === 'groupe' || !conv.dedans || !conv.membres.includes(q)) && <div className="qui">{quoi(etat, q).prenom}</div>}<span className="points"><i /><i /><i /></span></div></div>)}
        {pret && !ms.length && <p className="inf">Dis bonjour !</p>}
      </div>
      {mot && <Loupe key={mot} mot={mot} fermer={() => setMot('')} />}
      {conv.attendre > Date.now() && conv.peutEcrire && !modif ? <div className="stop">Attends une réponse pour écrire encore, ou reviens à {heure(conv.attendre + 59_999)}.</div> : !conv.peutEcrire ? <div className="stop">Cette discussion est en pause.{enfant && ' Parles-en avec tes parents.'}</div> : <>
        {aides && txt.trim() && <div className="aide"><Ecouter t={txt} cle="txt" change={(j) => setEcoute(j ? 'txt' : '')} />{(aides.ecrire || ecoute === 'txt') && <div className="lec"><TexteSyl t={txt} cle="txt" /></div>}
          {idees.slice(0, 2).map((i) => <div key={i.de} className="idee"><span>Tu veux dire</span><button type="button" className="prop" onClick={() => { setTxt(remplacer(txt, i)); zone.current?.focus(); direMot(i.par).catch(() => {}) }}>{i.par}</button><button type="button" className="ic" aria-label={`Écouter ${i.par}`} onClick={() => direMot(i.par).catch(erreur)}><Icone n="son" /></button><button type="button" className="ic" aria-label="Non, garder mon mot" onClick={() => { non.current.add(i.de); setIdees(idees.filter((x) => x !== i)) }}><Icone n="x" /></button></div>)}</div>}
        {modif && <div className="modif"><b>Tu modifies ton message</b><button type="button" className="ic" aria-label="Ne pas modifier" onClick={annulerModif}><Icone n="x" /></button></div>}
        <form className="cp" onSubmit={soumettre}><button hidden={!!modif} type="button" className="ic" aria-label="Envoyer une photo ou une vidéo" onClick={() => fichier.current?.click()}><Icone n="img" /></button><input ref={fichier} type="file" accept="image/*,video/mp4,video/quicktime" hidden onChange={(e) => { choisirFichier(e.target.files?.[0]); e.target.value = '' }} />
          <textarea ref={zone} rows={1} value={txt} maxLength={1000} placeholder="Écris ton message" aria-label="Ton message" spellCheck={!enfant} autoCorrect={enfant ? 'off' : 'on'} onChange={(e) => { setTxt(e.target.value); setMot(''); if (e.target.value.trim()) c.jEcris(conv.id) }} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && matchMedia('(pointer:fine)').matches) { e.preventDefault(); soumettre() } }} />
          <button className="go" aria-label="Envoyer" disabled={occupe || !txt.trim()}><Icone n="go" /></button></form></>}

      {apercu && <Feuille titre={apercu.genre === 'video' ? 'Envoyer cette vidéo ?' : 'Envoyer cette photo ?'} fermer={fermerApercu}>{apercu.genre === 'video' ? <video className="media-ap" src={apercu.url} controls playsInline /> : <img className="media-ap" src={apercu.url} alt="Aperçu" />}<p className="note">{conv.entreParents ? 'Elle part tout de suite.' : enfant ? 'Tes parents vont recevoir une demande. Elle partira quand ils diront oui.' : surveilles.length ? `${surveilles.map((x) => quoi(etat, x).prenom).join(' et ')} la verra quand un parent aura dit oui. La position GPS est retirée.` : 'Elle part tout de suite, sans sa position GPS.'}</p><Formulaire bouton={enfant && !conv.entreParents ? 'Demander à mes parents' : 'Envoyer'} envoyer={envoyerFichier} /></Feuille>}
      {relire && !enfant && <Feuille titre="Une petite correction" fermer={() => setRelire(null)}><p className="note">Tu as écrit</p><p>{relire.avant}</p><p className="note">Sans faute</p><p className="sansfaute"><Differences avant={relire.avant} apres={relire.apres} /></p><button className="btn ok pl" onClick={() => envoyer(relire.apres)}>Envoyer la version corrigée</button><button className="btn pl" onClick={() => envoyer(relire.avant)}>Envoyer mon message tel quel</button></Feuille>}
      {relire && enfant && <Feuille titre="On relit ensemble ?" fermer={() => setRelire(null)}><p className="note">Tu as écrit</p><p className="lec avant">{ecoute === 'avant' ? <TexteSyl t={relire.avant} cle="avant" /> : relire.avant}</p><Ecouter t={relire.avant} cle="avant" change={(j) => setEcoute(j ? 'avant' : '')} /><p className="note">Avec la bonne orthographe</p><p className="lec corr"><TexteSyl t={relire.apres} change={new Set(motsDe(relire.avant))} cle="apres" /></p><Ecouter t={relire.apres} cle="apres" /><button className="btn ok pl" onClick={() => envoyer(relire.apres)}>Envoyer avec les corrections</button><button className="btn pl" onClick={() => envoyer(relire.avant)}>Garder mes mots</button></Feuille>}
      {choix && (sur ? <Feuille titre="Supprimer ce message ?" fermer={() => setChoix(null)}><p>{enfant ? "Il sera effacé pour tout le monde. Tes parents pourront encore le lire." : conv.membres.some((x) => quoi(etat, x).genre === 'enfant') ? "Il disparaîtra pour tout le monde. Seuls les parents des enfants de la discussion pourront encore le lire." : 'Il disparaîtra pour tout le monde.'}</p><Formulaire danger bouton="Supprimer" envoyer={() => supprimer(choix)} /></Feuille>
        : <Feuille titre={choix.auteur === etat.moi.id ? 'Ton message' : `Message de ${quoi(etat, choix.auteur).prenom}`} fermer={() => setChoix(null)}>{choix.texte && <p className="lec avant">{choix.texte}</p>}{choix.auteur === etat.moi.id && choix.texte && choix.etat === 'ok' && conv.peutEcrire && <button className="btn pl" onClick={() => modifier(choix)}>Modifier</button>}<button className="btn non pl" onClick={() => setSur(true)}>Supprimer</button></Feuille>)}
      {gerer && <Gerer etat={etat as EtatAdulte} conv={conv} fermer={() => setGerer(false)} {...c} />}
    </>
  )
}

function Gerer({ etat, conv, fermer, ...c }: { etat: EtatAdulte; conv: Conv; fermer: () => void } & Commun) {
  const [m, setM] = useState(conv.membres), [sur, setSur] = useState(false), gens = [...new Set([etat.moi.id, ...conv.membres, ...etat.joignables])]
  if (sur) return <SupprimerConv e={etat} conv={conv} fermer={fermer} fini={async () => { c.aller({}); await c.rafraichir() }} />
  return (
    <Feuille titre="Gérer la discussion" fermer={fermer}>
      {conv.type === 'groupe' && conv.membres.some((x) => etat.enfants.some((y) => y.id === x)) && <Formulaire bouton="Enregistrer" envoyer={async (f) => { await appel('PATCH', `/conversations/${conv.id}`, { nom: f.get('nom'), membres: m }); await c.rafraichir(); fermer() }}><Champ nom="nom" titre="Nom du groupe" defaultValue={conv.nom} maxLength={40} /><div>{gens.map((i) => <label key={i} className="li nu"><Visage n={quoi(etat, i).avatar} taille="p" /><div><b>{i === etat.moi.id ? 'Moi' : quoi(etat, i).prenom}</b></div><input type="checkbox" className="cx" checked={m.includes(i)} onChange={(e) => setM(e.target.checked ? [...m, i] : m.filter((x) => x !== i))} /></label>)}</div></Formulaire>}
      <button className="btn non pl" onClick={() => setSur(true)}>Supprimer la discussion</button>
    </Feuille>
  )
}
