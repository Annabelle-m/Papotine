import { HEURE, MIN, entier, introuvable, json, maintenant, id, refuser, texte } from '../outils.ts'
import { codeLisible, egalTexte, empreinte, hacher, temoin, verifier, verifierForce } from '../securite.ts'
import { type Coeur, type Demande, type Route } from '../coeur.ts'
import { IMAGES, NB_IMAGES, NB_VISAGES } from '../../partage/images.ts'
import { pointValide } from '../push.ts'

const email = (d: Demande) => { const e = texte(d.corps, 'email', 200, "L'adresse e-mail").toLowerCase(); return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : refuser(400, "Cette adresse e-mail n'est pas valable.") }
export const lireImages = (v: unknown): string => Array.isArray(v) && v.length === NB_IMAGES && v.every((x) => Number.isInteger(x) && x >= 0 && x < IMAGES.length) ? v.join('-') : refuser(400, `Il faut choisir ${NB_IMAGES} images.`)
const normSecours = (s: unknown) => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '')
const mettreEnForme = (s: string) => s.match(/.{1,5}/g)!.join('-')

export async function confirmerMdp(c: Coeur, d: Demande) {
  c.tenter('mdp:' + d.moi.id, 6, 5 * MIN)
  const l = c.r.un<{ mdp: string }>('SELECT mdp FROM identifiants WHERE personne_id = ?', d.moi.id)
  if (!(await verifier(c.env.POIVRE, String(d.corps.mdp ?? ''), l?.mdp))) refuser(403, "Ce n'est pas le bon mot de passe.")
  c.reussir('mdp:' + d.moi.id)
}
const invitationValable = async (c: Coeur, j: unknown) => (typeof j === 'string' && j.length < 100 ? c.r.un<{ jeton: string; enfant_id: string; type: string; par: string }>('SELECT * FROM invitations WHERE jeton = ? AND expire > ?', await empreinte(j), maintenant()) : undefined)

/** Un essai pour ouvrir la messagerie : 5 erreurs, puis il faut attendre, et les parents sont prévenus. */
async function essayer(c: Coeur, d: Demande, cle: string, seuil: number, attente: number, valeur: string, garde: string, quoi: string) {
  const nb = c.tenter(cle, seuil, attente)
  if (await verifier(c.env.POIVRE, valeur, garde)) return c.reussir(cle)
  if (nb === seuil) {
    c.r.creerAlerte(d.moi.id, 'acces', `${nb} essais ratés avec ${quoi} pour ouvrir la messagerie.`)
    const p = c.r.responsables(d.moi.id); c.rafraichir(p); c.notifier(p, { titre: 'Essais ratés', texte: `Quelqu'un s'est trompé ${nb} fois pour ouvrir la messagerie de ${d.moi.prenom}.`, vers: '#alertes', genre: 'alerte' })
  }
  refuser(403, "Ce n'est pas le bon secret.")
}

export const compte: Route[] = [
  ['GET', '/api/moi', 'visiteur', (c, d) => {
    if (!d.session) return { role: 'visiteur', installe: !!c.r.un('SELECT 1 FROM identifiants') }
    const ouvert = d.session.ouvert_jusqua > maintenant()
    if (d.session.genre === 'adulte') return { role: 'adulte', ouvert, prenom: d.moi.prenom, avatar: d.moi.avatar }
    return { role: 'enfant', ouvert: ouvert && d.moi.etat === 'actif' && !c.r.enPause(d.moi.id), reste: Math.max(0, c.r.enPause(d.moi.id) - maintenant()), pause: d.moi.etat === 'pause', prenom: c.r.pseudo(d.moi), avatar: d.moi.avatar }
  }],

  // Pas d'inscription libre : il faut le code d'installation (premier compte) ou l'invitation d'un parent
  ['POST', '/api/inscription', 'visiteur', async (c, d) => {
    c.tenter('ins:' + d.ip, 15, 10 * MIN)
    const prenom = texte(d.corps, 'prenom', 24, 'Le prénom'), mail = email(d), mdp = verifierForce(d.corps.mdp)
    if (d.corps.invitation) { if (!(await invitationValable(c, d.corps.invitation))) refuser(403, "Cette invitation n'est plus valable. Demande un nouveau lien.") }
    else if (c.r.un('SELECT 1 FROM identifiants')) refuser(403, "Pour créer un compte, il faut le lien d'invitation d'un parent.")
    else if (!(await egalTexte(String(d.corps.installation ?? '').trim(), c.env.CODE_INSTALLATION))) refuser(403, "Ce n'est pas le bon code d'installation.")
    const secours = codeLisible(20), h1 = await hacher(c.env.POIVRE, mdp), h2 = await hacher(c.env.POIVRE, secours), pid = id()
    if (!d.corps.invitation && c.r.un('SELECT 1 FROM identifiants')) refuser(403, 'Un compte vient déjà d\'être créé.')
    if (c.r.un('SELECT 1 FROM identifiants WHERE email = ?', mail)) refuser(409, 'Un compte existe déjà avec cette adresse. Connecte-toi.')
    c.ensemble(() => {
      c.r.faire("INSERT INTO personnes (id, genre, prenom, avatar, cree) VALUES (?, 'adulte', ?, ?, ?)", pid, prenom, entier(d.corps.avatar, 0, NB_VISAGES - 1, 0), maintenant())
      c.r.faire('INSERT INTO identifiants (personne_id, email, mdp, secours) VALUES (?, ?, ?, ?)', pid, mail, h1, h2)
    })
    c.reussir('ins:' + d.ip)
    return c.ouvrirSession(d, 'adulte', pid, { secours: mettreEnForme(secours) })
  }],
  ['POST', '/api/connexion', 'visiteur', async (c, d) => {
    const mail = email(d), k = [`cx:${mail}:${d.ip}`, `ce:${mail}`, `ci:${d.ip}`]
    c.tenter(k[2], 40, 5 * MIN); c.tenter(k[1], 40, 5 * MIN); c.tenter(k[0], 6, MIN)
    const l = c.r.un<{ personne_id: string; mdp: string }>('SELECT personne_id, mdp FROM identifiants WHERE email = ?', mail)
    if (!(await verifier(c.env.POIVRE, String(d.corps.mdp ?? '').slice(0, 200), l?.mdp))) refuser(403, 'Adresse ou mot de passe incorrect.')
    c.reussir(...k)
    return c.ouvrirSession(d, 'adulte', l!.personne_id, { ok: true })
  }],
  ['POST', '/api/secours', 'visiteur', async (c, d) => {
    const mail = email(d), mdp = verifierForce(d.corps.nouveau), k = [`sc:${mail}`, `sci:${d.ip}`]
    c.tenter(k[1], 10, 30 * MIN); c.tenter(k[0], 5, 15 * MIN)
    const l = c.r.un<{ personne_id: string; secours: string }>('SELECT personne_id, secours FROM identifiants WHERE email = ?', mail)
    if (!(await verifier(c.env.POIVRE, normSecours(d.corps.secours), l?.secours))) refuser(403, 'Adresse ou code de secours incorrect.')
    const secours = codeLisible(20), h1 = await hacher(c.env.POIVRE, mdp), h2 = await hacher(c.env.POIVRE, secours)
    c.r.faire('UPDATE identifiants SET mdp = ?, secours = ? WHERE personne_id = ?', h1, h2, l!.personne_id)
    c.fermerSessions("personne_id = ? AND genre = 'adulte'", l!.personne_id)
    c.reussir(...k, `ce:${mail}`)
    return c.ouvrirSession({ ...d, session: undefined as never }, 'adulte', l!.personne_id, { secours: mettreEnForme(secours) })
  }],
  // « Me déconnecter » et l'inactivité verrouillent : l'appareil garde ses notifications, qui ne citent jamais un message
  ['POST', '/api/compte/fermer', 'compte', (c, d) => c.verrouiller(d.session)],
  ['POST', '/api/compte/ouvrir', 'compte', async (c, d) => { await confirmerMdp(c, d); c.deverrouiller(d.session) }],
  // Envoyé quand quelqu'un touche l'écran : recevoir un message ne compte pas comme une activité
  ['POST', '/api/actif', 'connecte', (c, d) => c.deverrouiller(d.session)],
  // Oublier le compte sur cet appareil : là, plus de notifications
  ['POST', '/api/deconnexion', 'compte', (c, d) => { c.fermerSessions('jeton = ?', d.session.jeton); return json({ ok: true }, 200, { 'set-cookie': temoin('', 0) }) }],
  ['POST', '/api/deconnexion-partout', 'adulte', (c, d) => { c.fermerSessions("personne_id = ? AND genre = 'adulte' AND jeton <> ?", d.moi.id, d.session.jeton) }],
  ['PATCH', '/api/profil', 'adulte', (c, d) => { c.r.faire('UPDATE personnes SET prenom = ?, avatar = ? WHERE id = ?', texte(d.corps, 'prenom', 24, 'Le prénom'), entier(d.corps.avatar, 0, NB_VISAGES - 1, d.moi.avatar), d.moi.id) }],
  ['POST', '/api/profil/corriger', 'adulte', (c, d) => { c.r.faire('UPDATE identifiants SET corriger = ? WHERE personne_id = ?', d.corps.valeur === true ? 1 : 0, d.moi.id); c.rafraichir([d.moi.id]) }],
  ['POST', '/api/mot-de-passe', 'adulte', async (c, d) => {
    const n = verifierForce(d.corps.nouveau); await confirmerMdp(c, d)
    const h = await hacher(c.env.POIVRE, n)
    c.r.faire('UPDATE identifiants SET mdp = ? WHERE personne_id = ?', h, d.moi.id)
    c.fermerSessions("personne_id = ? AND genre = 'adulte' AND jeton <> ?", d.moi.id, d.session.jeton)
  }],
  ['POST', '/api/supprimer-compte', 'adulte', async (c, d) => {
    await confirmerMdp(c, d)
    c.fermerSessions('personne_id = ?', d.moi.id)
    c.ensemble(() => {
      for (const e of c.r.mesEnfants(d.moi.id)) {
        const autres = c.r.responsables(e.id).filter((x) => x !== d.moi.id)
        if (!autres.length) { c.fermerSessions('personne_id = ?', e.id); c.r.effacerPersonne(e.id) }
        else if (!c.r.un("SELECT 1 FROM responsables WHERE enfant_id = ? AND principal = 1 AND adulte_id <> ?", e.id, d.moi.id)) c.r.faire('UPDATE responsables SET principal = 1 WHERE enfant_id = ? AND adulte_id = ?', e.id, autres[0])
      }
      c.r.effacerPersonne(d.moi.id)
    })
    return json({ ok: true }, 200, { 'set-cookie': temoin('', 0) })
  }],

  /* ---------- L'appareil de l'enfant ---------- */
  ['POST', '/api/appareil/associer', 'visiteur', async (c, d) => {
    const k = 'as:' + d.ip; c.tenter(k, 8, 10 * MIN)
    const code = await empreinte(normSecours(d.corps.code))
    const a = c.r.un<{ enfant_id: string }>('SELECT enfant_id FROM associations WHERE code = ? AND expire > ?', code, maintenant())
    if (!a) return refuser(403, "Ce code n'est pas bon, ou il a expiré.")
    c.r.faire('DELETE FROM associations WHERE code = ?', code) // il ne sert qu'une fois
    c.reussir(k)
    const p = c.r.responsables(a.enfant_id); c.rafraichir(p); c.notifier(p, { titre: 'Nouvel appareil', texte: `Un appareil vient d'être associé à ${c.r.personne(a.enfant_id)!.prenom}.`, vers: '#famille', genre: 'alerte' })
    return c.ouvrirSession(d, 'appareil', a.enfant_id, { ok: true })
  }],
  ['POST', '/api/appareil/ouvrir', 'appareil', async (c, d) => {
    if (d.moi.etat !== 'actif') refuser(423, 'Ton compte est en pause. Parles-en avec tes parents.')
    if (c.r.enPause(d.moi.id)) refuser(423, "C'est la pause. Reviens un peu plus tard.")
    const e = c.r.un<{ images: string; code_parent: string }>('SELECT images, code_parent FROM enfants WHERE personne_id = ?', d.moi.id)!
    if (d.corps.code !== undefined) await essayer(c, d, 'cp:' + d.moi.id, 5, 5 * MIN, String(d.corps.code).slice(0, 40), e.code_parent, 'le code parent')
    else await essayer(c, d, 'im:' + d.moi.id, 5, MIN, lireImages(d.corps.images), e.images, 'les images')
    if (d.corps.code !== undefined) c.reussir('im:' + d.moi.id)
    c.deverrouiller(d.session)
  }],
  ['POST', '/api/appareil/fermer', 'appareil', (c, d) => c.verrouiller(d.session)],
  // Le pseudo ne s'affiche que sur l'écran de l'enfant : les autres voient toujours le prénom choisi par ses parents
  ['POST', '/api/enfant/pseudo', 'enfant', (c, d) => {
    const t = texte(d.corps, 'pseudo', 24, 'Ton pseudo')
    c.r.faire('UPDATE enfants SET pseudo = ? WHERE personne_id = ?', t === d.moi.prenom ? '' : t, d.moi.id); c.rafraichir([d.moi.id])
  }],
  ['POST', '/api/enfant/images', 'enfant', async (c, d) => {
    const a = lireImages(d.corps.images)
    if (a !== lireImages(d.corps.encore)) refuser(400, "Ce n'est pas pareil. Recommence !")
    const h = await hacher(c.env.POIVRE, a, 2)
    c.r.faire('UPDATE enfants SET images = ? WHERE personne_id = ?', h, d.moi.id)
  }],

  /* ---------- Notifications push ---------- */
  ['GET', '/api/push', 'connecte', (c) => ({ cle: c.env.VAPID_PUBLIC ?? null })],
  ['POST', '/api/push', 'connecte', (c, d) => {
    const a = d.corps as { point?: unknown; p256dh?: unknown; auth?: unknown }
    if (!pointValide(a.point) || typeof a.p256dh !== 'string' || typeof a.auth !== 'string' || !/^[\w-]{80,100}$/.test(a.p256dh) || !/^[\w-]{16,32}$/.test(a.auth)) return refuser(400, 'Abonnement refusé.')
    c.r.faire('DELETE FROM abonnements WHERE sid = ? OR point = ?', d.session.sid, a.point)
    c.r.faire('INSERT INTO abonnements (point, sid, personne_id, p256dh, auth) VALUES (?, ?, ?, ?, ?)', a.point, d.session.sid, d.moi.id, a.p256dh, a.auth)
  }],
  ['DELETE', '/api/push', 'connecte', (c, d) => { c.r.faire('DELETE FROM abonnements WHERE sid = ?', d.session.sid) }],

  /* ---------- Invitations ---------- */
  ['POST', '/api/invitation/voir', 'visiteur', async (c, d) => {
    c.debit('iv:' + d.ip, 20)
    const i = await invitationValable(c, d.corps.jeton)
    if (!i) return refuser(404, "Cette invitation n'est plus valable. Demande un nouveau lien.")
    return { type: i.type, enfant: c.r.personne(i.enfant_id)!.prenom, par: c.r.personne(i.par)!.prenom }
  }],
  ['POST', '/api/invitation/accepter', 'adulte', async (c, d) => {
    const i = await invitationValable(c, d.corps.jeton)
    if (!i || !c.r.estResponsable(i.par, i.enfant_id)) return refuser(404, "Cette invitation n'est plus valable. Demande un nouveau lien.")
    if (c.r.estResponsable(d.moi.id, i.enfant_id)) refuser(400, 'Tu es déjà parent de cet enfant. Envoie ce lien à la personne que tu invites.')
    c.ensemble(() => {
      if (i.type === 'parent') c.r.faire("INSERT OR REPLACE INTO responsables (enfant_id, adulte_id, principal, etat) VALUES (?, ?, 0, 'attente')", i.enfant_id, d.moi.id)
      else {
        const qui = i.type === 'enfant' ? String(d.corps.enfant ?? '') : d.moi.id
        if (i.type === 'enfant') { if (!c.r.estResponsable(d.moi.id, qui)) introuvable(); c.r.faire("INSERT OR REPLACE INTO contacts (enfant_id, autre_id, etat) VALUES (?, ?, 'ok')", qui, i.enfant_id) }
        // Un contact bloqué ne redevient pas « en attente » grâce à un vieux lien
        c.r.faire("INSERT OR IGNORE INTO contacts (enfant_id, autre_id, etat) VALUES (?, ?, 'attente')", i.enfant_id, qui)
      }
      c.r.faire('DELETE FROM invitations WHERE jeton = ?', i.jeton)
    })
    const p = c.r.responsables(i.enfant_id); c.rafraichir([...p, d.moi.id])
    c.notifier(p, { titre: 'Invitation acceptée', texte: `${d.moi.prenom} attend ta confirmation pour ${c.r.personne(i.enfant_id)!.prenom}.`, vers: '#alertes', genre: 'alerte' })
  }]
]
export const VALIDITE_INVITATION = 48 * HEURE
