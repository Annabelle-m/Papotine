import { NB_VISAGES } from '../../partage/images.ts'
import { JOUR, MIN, entier, id, introuvable, jourParis, maintenant, refuser, texte } from '../outils.ts'
import { codeLisible, empreinte, hacher, jeton } from '../securite.ts'
import { VALIDITE_INVITATION, confirmerMdp, lireImages } from './compte.ts'
import type { Coeur, Demande, Route } from '../coeur.ts'
import { nettoyerListe } from '../../partage/mots.ts'
import type { Conv, Message, Personne } from '../regles.ts'

export const AIDES = ['lire', 'ecrire', 'proposer', 'corriger'] as const
type Aides = Record<(typeof AIDES)[number] | 'ia', boolean>
const DEPART: Aides = { lire: true, ecrire: true, proposer: true, corriger: false, ia: false }
export const aidesDe = (c: Coeur, enfant: string): Aides => ({ ...DEPART, ...JSON.parse(c.r.un<{ aides: string }>('SELECT aides FROM enfants WHERE personne_id = ?', enfant)?.aides ?? '{}') })
const codeParent = (v: unknown) => { const t = String(v ?? '').trim(); return t.length >= 6 && t.length <= 40 ? t : refuser(400, 'Le code parent doit avoir au moins 6 caractères.') }

/** Vérifie que l'enfant de l'adresse est bien un enfant du parent connecté. */
const monEnfant = (c: Coeur, d: Demande): Personne => { c.r.exigerResponsable(d.moi.id, d.p.id); return c.r.personne(d.p.id)! }
const estPrincipal = (c: Coeur, d: Demande) => { if (!c.r.un("SELECT 1 FROM responsables WHERE enfant_id = ? AND adulte_id = ? AND principal = 1 AND etat = 'ok'", d.p.id, d.moi.id)) refuser(403, "Seul le parent qui a créé le compte de l'enfant peut faire ça.") }
/** Un contact retiré quitte aussi les groupes de l'enfant. Si le groupe réunit d'autres familles, c'est l'enfant qui en sort.
    `effacer` : on supprime en plus leur discussion à deux, et les groupes où il ne reste que l'enfant et ses parents. */
function separer(c: Coeur, parent: string, enfant: string, autre: string, effacer: boolean): string[] {
  const { r } = c, touches = new Set<string>()
  for (const { id, type } of r.tous<{ id: string; type: string }>('SELECT c.id, c.type FROM conversations c JOIN membres a ON a.conv_id = c.id AND a.personne_id = ? JOIN membres b ON b.conv_id = c.id AND b.personne_id = ?', enfant, autre)) {
    const m = r.membres(id); m.forEach((x) => touches.add(x))
    if (type === 'prive') { if (effacer) r.effacerConv(id); continue }
    const autreFamille = m.some((x) => x !== autre && r.personne(x)?.genre === 'enfant' && !r.estResponsable(parent, x))
    r.faire('DELETE FROM membres WHERE conv_id = ? AND personne_id = ?', id, autreFamille ? enfant : autre)
    const reste = r.membres(id)
    if (reste.length < 2 || (effacer && !autreFamille && reste.every((x) => x === enfant || r.estResponsable(x, enfant)))) r.effacerConv(id)
  }
  return [...touches]
}
/** Tous ceux que ce changement concerne redemandent leurs données. */
const toucher = (c: Coeur, enfant: string, ...autres: string[]) => c.rafraichir([enfant, ...c.r.responsables(enfant), ...autres, ...autres.flatMap((a) => c.r.responsables(a))])

export const vueMessage = (c: Coeur, m: Message, moi: Personne) => {
  const historique = !!(m.supprime || m.modifie) && c.r.historique(moi.id, m), cache = !!m.supprime && !historique
  const attend = m.etat === 'ok' && !m.supprime ? c.r.attendAccord(m.id) : [], pour = attend.filter((e) => c.r.estResponsable(moi.id, e))
  return {
    id: m.id, conv: m.conv_id, auteur: m.auteur, texte: cache ? '' : m.masque, etat: m.etat, cree: m.cree, modifie: !!m.modifie, supprime: m.supprime, versions: historique && m.modifie ? c.r.versions(m.id) : [],
    media: !m.media_id || cache ? null : m.etat !== 'refuse' ? { id: m.media_id, genre: c.r.un<{ genre: string }>('SELECT genre FROM medias WHERE id = ?', m.media_id)?.genre ?? 'photo' } : { id: '', genre: 'photo' },
    nonRemis: moi.genre === 'adulte' && (JSON.parse(m.exclus) as string[]).some((x) => c.r.estResponsable(moi.id, x)),
    nonMontre: m.etat === 'ok' && !m.supprime && (moi.id === m.auteur || c.r.historique(moi.id, m)) && !!c.r.un("SELECT 1 FROM accords WHERE message_id = ? AND etat = 'non'", m.id),
    refusPar: !m.supprime && (moi.id === m.auteur || c.r.historique(moi.id, m)) ? c.r.refusePar(m.id) : '',
    // pour : mes enfants qui attendent mon accord ; attendParent : dit à l'auteur que sa photo n'est pas encore visible
    pour, attendParent: moi.id === m.auteur && attend.length > 0,
    recolle: m.lien === m.id && (pour.length > 0 || c.r.estResponsable(moi.id, m.auteur)) ? c.r.detailMorceaux(m) : '',
    aDecider: !(m.lien && m.lien !== m.id) && (pour.length > 0 || (m.etat === 'attente' && !m.supprime && moi.id !== m.auteur && c.r.estResponsable(moi.id, m.auteur)))
  }
}

function etat(c: Coeur, d: Demande) {
  const { r } = c, moi = d.moi, adulte = moi.genre === 'adulte', enfants = adulte ? r.mesEnfants(moi.id) : []
  const connus = new Set<string>([moi.id, ...enfants.map((e) => e.id)])
  const ids = new Set(r.tous<{ id: string }>('SELECT conv_id id FROM membres WHERE personne_id = ?', moi.id).map((x) => x.id))
  for (const e of enfants) for (const x of r.tous<{ id: string }>('SELECT conv_id id FROM membres WHERE personne_id = ?', e.id)) ids.add(x.id)
  const conversations = [...ids].filter((i) => r.voit(moi.id, i)).map((i) => {
    const conv = r.un<Conv>('SELECT id, type, nom, cree FROM conversations WHERE id = ?', i)!, membres = r.membres(i), dedans = membres.includes(moi.id)
    membres.forEach((m) => connus.add(m))
    const dernier = r.messages(moi.id, i, Number.MAX_SAFE_INTEGER, 1)[0]
    if (dernier) connus.add(dernier.auteur)
    const lu = r.un<{ lu: number }>('SELECT lu FROM membres WHERE conv_id = ? AND personne_id = ?', i, moi.id)?.lu ?? 0
    const nonLus = dedans ? r.nonLus(moi.id, i, lu) : 0
    return { ...conv, membres, dedans, entreParents: !adulte && r.entreParents(moi.id, i), nonLus, dernier: dernier ? vueMessage(c, dernier, moi) : null, peutEcrire: peutEcrire(c, moi, conv, membres), attendre: r.attendreReponse(moi.id, i) }
  }).filter((x) => x.dernier || !r.un('SELECT 1 FROM membres WHERE conv_id = ? AND personne_id = ? AND cachee = 1', x.id, moi.id)) // supprimée de mon compte, jusqu'au prochain message
  const joignables = r.joignables(moi.id); joignables.forEach((j) => connus.add(j))
  const base = { conversations, joignables }
  const annuaire = () => Object.fromEntries([...connus].map((i) => r.personne(i)).filter((p) => !!p).map((p) => [p.id, { prenom: p.prenom, avatar: p.avatar, genre: p.genre }]))
  if (!adulte) return { ...base, moi: { id: moi.id, prenom: moi.prenom, pseudo: r.pseudo(moi), avatar: moi.avatar, genre: 'enfant' }, aides: aidesDe(c, moi.id), personnes: annuaire() }

  const courriel = (i: string) => r.un<{ email: string }>('SELECT email FROM identifiants WHERE personne_id = ?', i)?.email
  const fiches = enfants.map((e) => ({
    id: e.id, prenom: e.prenom, avatar: e.avatar, etat: e.etat, aides: aidesDe(c, e.id),
    principal: !!r.un('SELECT 1 FROM responsables WHERE enfant_id = ? AND adulte_id = ? AND principal = 1', e.id, moi.id),
    contacts: r.tous<{ autre_id: string; etat: string }>('SELECT autre_id, etat FROM contacts WHERE enfant_id = ?', e.id).map((k) => { const p = r.personne(k.autre_id)!; return { id: p.id, prenom: p.prenom, avatar: p.avatar, genre: p.genre, etat: k.etat, email: courriel(p.id), parents: p.genre === 'enfant' ? r.responsables(p.id).map((x) => r.personne(x)!.prenom).join(', ') : undefined, accordAutre: p.genre === 'adulte' || !!r.un("SELECT 1 FROM contacts WHERE enfant_id = ? AND autre_id = ? AND etat = 'ok'", p.id, e.id) } }),
    parents: r.tous<{ adulte_id: string; principal: number; etat: string }>('SELECT adulte_id, principal, etat FROM responsables WHERE enfant_id = ?', e.id).map((k) => { const p = r.personne(k.adulte_id)!; return { id: p.id, prenom: p.prenom, avatar: p.avatar, etat: k.etat, principal: !!k.principal, email: courriel(p.id) } }),
    suite: r.suite(e.id),
    ecran: (() => { const l = r.ecran(e.id); return { limite: l?.limite ?? 0, pause: l?.pause ?? 60, utilise: l && !(l.jusqua && l.jusqua <= maintenant()) && jourParis(l.dernier) === jourParis(maintenant()) ? Math.max(0, Math.floor(l.utilise / MIN)) : 0, jusqua: r.enPause(e.id) } })(),
    appareils: r.tous<{ sid: string; libelle: string; vu: number }>("SELECT sid, libelle, vu FROM sessions WHERE personne_id = ? AND genre = 'appareil' ORDER BY vu DESC", e.id),
    mots: { bannis: r.liste(e.id, 'bannis'), alertes: r.liste(e.id, 'alertes') }
  }))
  const aVoir = enfants.flatMap((e) => r.tous<Message>("SELECT * FROM messages WHERE supprime IS NULL AND (lien IS NULL OR lien = id) AND ((etat = 'attente' AND auteur = ?1) OR (etat = 'ok' AND id IN (SELECT message_id FROM accords WHERE enfant_id = ?1 AND etat = 'attente')))", e.id))
  const demandes = [...new Map(aVoir.map((m) => [m.id, m])).values()].sort((a, b) => a.id - b.id).map((m) => vueMessage(c, m, moi))
  const alertes = enfants.flatMap((e) => r.tous<{ id: string; genre: string; auteur: string | null; conv_id: string | null; texte: string; mots: string; cree: number; lu: number }>("SELECT * FROM alertes a WHERE enfant_id = ?1 AND NOT EXISTS (SELECT 1 FROM decisions d WHERE d.message_id = a.message_id) AND NOT EXISTS (SELECT 1 FROM accords k WHERE k.message_id = a.message_id) AND NOT EXISTS (SELECT 1 FROM messages m WHERE m.id = a.message_id AND m.etat = 'attente') ORDER BY cree DESC LIMIT 50", e.id).map((a) => { if (a.auteur) connus.add(a.auteur); return { ...a, enfant: e.id, conv: a.conv_id && r.voit(moi.id, a.conv_id) ? a.conv_id : null, mots: JSON.parse(a.mots) as string[], lu: !!a.lu } })).sort((a, b) => b.cree - a.cree)
  // Ce que les parents ont affiché ou refusé, du plus récent au plus ancien
  const historique = enfants.flatMap((e) => r.tous<{ id: number; message_id: number; adulte_id: string; prenom: string; oui: number; quoi: string; texte: string | null; cree: number }>('SELECT id, message_id, adulte_id, prenom, oui, quoi, texte, cree FROM decisions WHERE enfant_id = ? ORDER BY id DESC LIMIT 50', e.id).flatMap((x) => {
    const m = r.un<Message>('SELECT * FROM messages WHERE id = ?', x.message_id); if (!m || !r.voit(moi.id, m.conv_id)) return []
    connus.add(m.auteur); const v = vueMessage(c, m, moi)
    return [{ id: x.id, enfant: e.id, auteur: m.auteur, conv: m.conv_id, texte: x.texte ?? m.texte, media: v.media?.id ? v.media : null, quoi: x.quoi, oui: !!x.oui, par: r.personne(x.adulte_id)?.prenom ?? x.prenom, parMoi: x.adulte_id === moi.id, cree: x.cree }]
  })).sort((a, b) => b.id - a.id).slice(0, 50)
  return { ...base, historique, moi: { id: moi.id, prenom: moi.prenom, avatar: moi.avatar, genre: 'adulte', email: courriel(moi.id), corriger: !!r.un('SELECT 1 FROM identifiants WHERE personne_id = ? AND corriger = 1', moi.id) }, enfants: fiches, demandes, alertes, ia: !!c.env.AI, personnes: annuaire() }
}
export function peutEcrire(c: Coeur, moi: Personne, conv: Conv, membres = c.r.membres(conv.id)): boolean {
  if (!membres.includes(moi.id)) return true // déjà vérifié : c'est le parent d'un enfant de la discussion
  return membres.some((m) => m !== moi.id && c.r.permis(moi.id, m))
}

export const famille: Route[] = [
  ['GET', '/api/etat', 'connecte', etat],

  ['POST', '/api/enfants', 'adulte', async (c, d) => {
    const prenom = texte(d.corps, 'prenom', 24, 'Le prénom'), h1 = await hacher(c.env.POIVRE, lireImages(d.corps.images), 2), h2 = await hacher(c.env.POIVRE, codeParent(d.corps.code)), e = id()
    if (c.r.mesEnfants(d.moi.id).length >= 10) refuser(400, 'Tu as déjà 10 comptes enfant.')
    c.ensemble(() => {
      c.r.faire("INSERT INTO personnes (id, genre, prenom, avatar, cree) VALUES (?, 'enfant', ?, ?, ?)", e, prenom, entier(d.corps.avatar, 0, NB_VISAGES - 1, 1), maintenant())
      c.r.faire('INSERT INTO enfants (personne_id, images, code_parent, aides) VALUES (?, ?, ?, ?)', e, h1, h2, JSON.stringify(DEPART))
      c.r.faire("INSERT INTO responsables (enfant_id, adulte_id, principal, etat) VALUES (?, ?, 1, 'ok')", e, d.moi.id)
      c.r.listesDeDepart(e)
    })
    c.rafraichir([d.moi.id])
    return { id: e }
  }],
  ['PATCH', '/api/enfants/:id', 'adulte', (c, d) => {
    const e = monEnfant(c, d), b = d.corps
    if (b.prenom !== undefined) c.r.faire('UPDATE personnes SET prenom = ?, avatar = ? WHERE id = ?', texte(b, 'prenom', 24, 'Le prénom'), entier(b.avatar, 0, NB_VISAGES - 1, e.avatar), e.id)
    if (b.suite !== undefined) { if (![0, 3, 5, 10, 20].includes(Number(b.suite))) refuser(400, 'Choix inconnu.'); c.r.faire('UPDATE enfants SET suite = ? WHERE personne_id = ?', Number(b.suite), e.id); c.rafraichir(c.r.tous<{ p: string }>('SELECT DISTINCT personne_id p FROM membres WHERE conv_id IN (SELECT conv_id FROM membres WHERE personne_id = ?)', e.id).map((x) => x.p)) }
    if (b.etat === 'actif' || b.etat === 'pause') { c.r.faire('UPDATE personnes SET etat = ? WHERE id = ?', b.etat, e.id); if (b.etat === 'pause') c.r.faire('UPDATE sessions SET ouvert_jusqua = 0 WHERE personne_id = ?', e.id) }
    if (b.aide === 'ia' || AIDES.includes(b.aide as never)) c.r.faire('UPDATE enfants SET aides = ? WHERE personne_id = ?', JSON.stringify({ ...aidesDe(c, e.id), [b.aide as string]: b.valeur === true }), e.id)
    toucher(c, e.id, ...c.r.joignables(e.id))
  }],
  ['POST', '/api/enfants/:id/code', 'adulte', async (c, d) => {
    const e = monEnfant(c, d), n = codeParent(d.corps.code); await confirmerMdp(c, d)
    const h = await hacher(c.env.POIVRE, n)
    c.r.faire('UPDATE enfants SET code_parent = ? WHERE personne_id = ?', h, e.id); c.reussir('cp:' + e.id)
  }],
  ['POST', '/api/enfants/:id/images', 'adulte', async (c, d) => {
    const e = monEnfant(c, d), h = await hacher(c.env.POIVRE, lireImages(d.corps.images), 2)
    c.r.faire('UPDATE enfants SET images = ? WHERE personne_id = ?', h, e.id); c.reussir('im:' + e.id)
  }],
  ['POST', '/api/enfants/:id/supprimer', 'adulte', async (c, d) => {
    const e = monEnfant(c, d); estPrincipal(c, d); await confirmerMdp(c, d)
    const autour = [...c.r.joignables(e.id), ...c.r.responsables(e.id)]
    c.fermerSessions('personne_id = ?', e.id); c.ensemble(() => c.r.effacerPersonne(e.id)); c.rafraichir(autour)
  }],

  /* Appareils */
  ['POST', '/api/enfants/:id/appareil', 'adulte', async (c, d) => {
    const e = monEnfant(c, d), code = codeLisible(8), h = await empreinte(code)
    c.r.faire('DELETE FROM associations WHERE enfant_id = ?', e.id)
    c.r.faire('INSERT INTO associations (code, enfant_id, expire) VALUES (?, ?, ?)', h, e.id, maintenant() + 10 * MIN)
    return { code: code.slice(0, 4) + '-' + code.slice(4) }
  }],
  ['POST', '/api/enfants/:id/appareil/ici', 'adulte', (c, d) => c.ouvrirSession(d, 'appareil', monEnfant(c, d).id, { ok: true })],
  ['DELETE', '/api/enfants/:id/appareils/:sid', 'adulte', (c, d) => { const e = monEnfant(c, d); c.fermerSessions("sid = ? AND personne_id = ? AND genre = 'appareil'", d.p.sid, e.id); toucher(c, e.id) }],

  /* Temps d'écran : le parent choisit la durée, puis la pause */
  ['PUT', '/api/enfants/:id/ecran', 'adulte', (c, d) => {
    const e = monEnfant(c, d), limite = Number(d.corps.limite), pause = Number(d.corps.pause)
    if (![0, 15, 30, 45, 60, 90, 120].includes(limite) || ![0, 30, 60, 120, 180].includes(pause)) refuser(400, 'Choix inconnu.')
    c.r.faire('INSERT INTO ecran (enfant_id, limite, pause) VALUES (?1, ?2, ?3) ON CONFLICT (enfant_id) DO UPDATE SET limite = ?2, pause = ?3, averti = 0, jusqua = CASE WHEN ?2 = 0 THEN 0 ELSE jusqua END', e.id, limite, pause); toucher(c, e.id)
  }],
  // Un quart d'heure de plus : arrête la pause s'il y en a une
  ['POST', '/api/enfants/:id/ecran/plus', 'adulte', (c, d) => {
    const e = monEnfant(c, d), l = c.r.ecran(e.id)
    if (!l?.limite) return refuser(400, "Il n'y a pas de limite.")
    const base = l.jusqua > maintenant() ? l.limite * MIN : l.utilise
    c.r.faire('UPDATE ecran SET utilise = ?, jusqua = 0, averti = 0, dernier = ? WHERE enfant_id = ?', base - 15 * MIN, maintenant(), e.id); toucher(c, e.id)
  }],

  /* Contacts : un enfant n'a aucune route pour en ajouter ou en accepter */
  ['POST', '/api/enfants/:id/invitations', 'adulte', async (c, d) => {
    const e = monEnfant(c, d), type = d.corps.type
    if (type !== 'proche' && type !== 'parent' && type !== 'enfant') return refuser(400, "Choisis qui tu veux inviter.")
    if (type === 'parent') estPrincipal(c, d)
    if (c.r.un<{ n: number }>('SELECT COUNT(*) n FROM invitations WHERE enfant_id = ? AND expire > ?', e.id, maintenant())!.n >= 20) refuser(429, 'Trop d\'invitations en cours.')
    const j = jeton()
    c.r.faire('INSERT INTO invitations (jeton, enfant_id, type, par, expire) VALUES (?, ?, ?, ?, ?)', await empreinte(j), e.id, type, d.moi.id, maintenant() + VALIDITE_INVITATION)
    return { lien: `${d.url.origin}/#invitation=${j}`, jours: VALIDITE_INVITATION / JOUR }
  }],
  ['POST', '/api/enfants/:id/contacts/:autre', 'adulte', (c, d) => {
    const e = monEnfant(c, d), x = d.p.autre, n = d.corps.etat, existe = !!c.r.un('SELECT 1 FROM contacts WHERE enfant_id = ? AND autre_id = ?', e.id, x)
    const fratrie = x !== e.id && c.r.estResponsable(d.moi.id, x) && c.r.personne(x)?.genre === 'enfant'
    if (!existe && !fratrie) introuvable() // impossible d'ajouter quelqu'un qui n'a pas accepté une invitation
    let touches: string[] = []
    c.ensemble(() => {
      if (n === 'ok' || n === 'bloque') {
        c.r.faire('INSERT OR REPLACE INTO contacts (enfant_id, autre_id, etat) VALUES (?, ?, ?)', e.id, x, n)
        if (fratrie && n === 'ok') c.r.faire("INSERT OR REPLACE INTO contacts (enfant_id, autre_id, etat) VALUES (?, ?, 'ok')", x, e.id)
      } else if (n === 'retire') { c.r.faire('DELETE FROM contacts WHERE enfant_id = ? AND autre_id = ?', e.id, x); touches = separer(c, d.moi.id, e.id, x, d.corps.effacer === true) }
      else refuser(400, 'Choix inconnu.')
    })
    toucher(c, e.id, x, ...touches)
  }],
  ['POST', '/api/enfants/:id/parents/:adulte', 'adulte', (c, d) => {
    // Proche ou parent : tout parent de l'enfant peut en décider, jamais un proche ni un enfant. Le parent principal, lui, ne change pas.
    const e = monEnfant(c, d); if (d.corps.etat !== 'parent' && d.corps.etat !== 'proche') estPrincipal(c, d)
    if (d.p.adulte === d.moi.id) refuser(400, 'Tu ne peux pas te retirer toi-même.')
    const x = d.p.adulte, prenom = e.prenom
    // Changer le statut d'un adulte déjà accepté : proche -> parent, ou parent -> proche
    if (d.corps.etat === 'parent') {
      if (c.r.personne(x)?.genre !== 'adulte' || !c.r.un("SELECT 1 FROM contacts WHERE enfant_id = ? AND autre_id = ? AND etat = 'ok'", e.id, x)) introuvable()
      c.ensemble(() => { c.r.faire("INSERT OR REPLACE INTO responsables (enfant_id, adulte_id, principal, etat) VALUES (?, ?, 0, 'ok')", e.id, x); c.r.faire('DELETE FROM contacts WHERE enfant_id = ? AND autre_id = ?', e.id, x) })
      c.notifier([x], { titre: 'Nouveau statut', texte: `Tu es maintenant parent sur le compte de ${prenom}.`, vers: '#famille', genre: 'alerte' })
    } else if (d.corps.etat === 'proche') {
      if (!c.r.estResponsable(x, e.id) || c.r.un('SELECT 1 FROM responsables WHERE enfant_id = ? AND adulte_id = ? AND principal = 1', e.id, x)) introuvable()
      c.ensemble(() => { c.r.faire('DELETE FROM responsables WHERE enfant_id = ? AND adulte_id = ?', e.id, x); c.r.faire("INSERT OR REPLACE INTO contacts (enfant_id, autre_id, etat) VALUES (?, ?, 'ok')", e.id, x) })
    } else if (d.corps.etat === 'ok') c.r.faire("UPDATE responsables SET etat = 'ok' WHERE enfant_id = ? AND adulte_id = ?", e.id, x)
    else c.r.faire('DELETE FROM responsables WHERE enfant_id = ? AND adulte_id = ? AND principal = 0', e.id, d.p.adulte)
    toucher(c, e.id, d.p.adulte)
  }],

  ['PUT', '/api/enfants/:id/mots', 'adulte', (c, d) => {
    const e = monEnfant(c, d), l = d.corps.liste
    if (l !== 'bannis' && l !== 'alertes') return refuser(400, 'Liste inconnue.')
    c.ensemble(() => c.r.changerListe(e.id, l, nettoyerListe(d.corps.mots))); toucher(c, e.id)
  }],
  ['POST', '/api/alertes/:id/vu', 'adulte', (c, d) => {
    const a = c.r.un<{ enfant_id: string }>('SELECT enfant_id FROM alertes WHERE id = ?', d.p.id)
    if (!a) introuvable()
    c.r.exigerResponsable(d.moi.id, a!.enfant_id); c.r.faire('UPDATE alertes SET lu = 1 WHERE id = ?', d.p.id); c.rafraichir(c.r.responsables(a!.enfant_id))
  }],

  /* L'enfant règle lui-même ses aides, sauf l'IA qui reste un choix des parents */
  ['POST', '/api/enfant/aides', 'enfant', (c, d) => {
    if (!AIDES.includes(d.corps.aide as never)) refuser(400, 'Aide inconnue.')
    c.r.faire('UPDATE enfants SET aides = ? WHERE personne_id = ?', JSON.stringify({ ...aidesDe(c, d.moi.id), [d.corps.aide as string]: d.corps.valeur === true }), d.moi.id); toucher(c, d.moi.id)
  }]
]
