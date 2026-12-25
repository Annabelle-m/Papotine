import { DurableObject } from 'cloudflare:workers'
import { HEURE, JOUR, MIN, Refus, id, introuvable, jourParis, json, maintenant, prochainMatin, refuser, type Corps, type Env } from './outils.ts'
import { INACTIVITE } from '../partage/session.ts'
import { empreinte, jeton, lireTemoin, temoin } from './securite.ts'
import { pousser, type Abonnement, type Notif } from './push.ts'
import { Regles, type Personne } from './regles.ts'
import { ACCORDS, DECISIONS, HISTORIQUE, SCHEMA } from './schema.ts'
import { NOUVEAUX_BANNIS, NOUVELLES_ALERTES } from '../partage/mots.ts'
import { compte } from './routes/compte.ts'
import { famille, peutEcrire } from './routes/famille.ts'
import { discussions } from './routes/discussions.ts'

export type Session = { jeton: string; sid: string; genre: 'adulte' | 'appareil'; personne_id: string; vu: number; expire: number; ouvert_jusqua: number }
export type Demande = { req: Request; corps: Corps; p: Record<string, string>; ip: string; url: URL; session: Session; moi: Personne }
/**
 * Qui a le droit d'appeler chaque adresse :
 *  visiteur  tout le monde        adulte   un compte adulte connecté et déverrouillé
 *  compte    un compte adulte, même verrouillé
 *  appareil  l'appareil de l'enfant, même verrouillé
 *  enfant    l'appareil de l'enfant, déverrouillé
 *  connecte  un adulte ou un enfant, déverrouillé
 */
export type Acces = 'visiteur' | 'adulte' | 'compte' | 'appareil' | 'enfant' | 'connecte'
export type Route = [methode: string, chemin: string, acces: Acces, f: (c: Coeur, d: Demande) => unknown]

const ROUTES: Route[] = [...compte, ...famille, ...discussions]
const TABLE = ROUTES.map(([m, chemin, acces, f]) => ({ m, acces, f, noms: [...chemin.matchAll(/:(\w+)/g)].map((x) => x[1]), re: new RegExp('^' + chemin.replace(/:\w+/g, '([\\w-]{1,64})') + '$') }))

// Verrouillée, la session reste : les notifications continuent, mais plus rien ne se lit sans mot de passe ou images
const DUREE_ADULTE = 180 * JOUR, DUREE_APPAREIL = 180 * JOUR

export class Coeur extends DurableObject<Env> {
  r: Regles
  private debits = new Map<string, number[]>()
  private attentes = new Map<string, Set<(vu: boolean) => void>>()
  declare env: Env

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    this.r = new Regles(ctx.storage.sql)
    ctx.blockConcurrencyWhile(async () => {
      if (!this.r.un("SELECT 1 FROM sqlite_master WHERE name = 'personnes'")) ctx.storage.transactionSync(() => SCHEMA.forEach((s) => ctx.storage.sql.exec(s)))
      if (!this.r.un("SELECT 1 FROM sqlite_master WHERE name = 'versions'")) ctx.storage.transactionSync(() => HISTORIQUE.forEach((s) => ctx.storage.sql.exec(s)))
      if (!this.r.un("SELECT 1 FROM sqlite_master WHERE name = 'accords'")) ctx.storage.transactionSync(() => ACCORDS.forEach((s) => ctx.storage.sql.exec(s)))
      if (!this.r.un("SELECT 1 FROM sqlite_master WHERE name = 'decisions'")) ctx.storage.transactionSync(() => { DECISIONS.forEach((s) => ctx.storage.sql.exec(s)); this.r.completerListes('bannis', NOUVEAUX_BANNIS); this.r.completerListes('alertes', NOUVELLES_ALERTES) })
      if ((await ctx.storage.getAlarm()) === null) await ctx.storage.setAlarm(maintenant() + JOUR)
    })
  }
  ensemble<T>(f: () => T): T { return this.ctx.storage.transactionSync(f) }

  /* ---------- Aiguillage : ce qui n'est pas dans la table est refusé ---------- */
  async fetch(req: Request): Promise<Response> {
    try {
      const url = new URL(req.url)
      const t = TABLE.map((x) => ({ x, m: x.m === req.method ? x.re.exec(url.pathname) : null })).find((y) => y.m)
      if (!t) return introuvable()
      const session = await this.session(req), acces = t.x.acces
      const ouvert = !!session && session.ouvert_jusqua > maintenant(), appareil = session?.genre === 'appareil'
      const ok = acces === 'visiteur' || (session && (acces === 'compte' ? !appareil : acces === 'appareil' ? appareil : ouvert && (acces === 'connecte' || (acces === 'enfant') === appareil)))
      if (!ok) refuser(appareil || (session && !ouvert) ? 423 : 401, appareil || (session && !ouvert) ? "L'appli est verrouillée." : "Il faut d'abord se connecter.")
      const moi = session ? this.r.personne(session.personne_id)! : (undefined as unknown as Personne)
      if (moi?.etat === 'pause' && (acces === 'enfant' || acces === 'connecte')) refuser(423, 'Ton compte est en pause.')
      if (moi?.genre === 'enfant' && (acces === 'enfant' || acces === 'connecte') && this.compter(moi.id)) refuser(423, "C'est la pause.")
      let corps: Corps = {}
      if (req.method !== 'GET' && !/^multipart\/form-data/.test(req.headers.get('content-type') ?? '')) {
        if (Number(req.headers.get('content-length') ?? 0) > 64_000) refuser(413, 'Trop long.')
        const brut = await req.text()
        if (brut.length > 64_000) refuser(413, 'Trop long.')
        if (brut) { try { corps = JSON.parse(brut) } catch { refuser(400, 'Demande illisible.') } }
        if (!corps || typeof corps !== 'object' || Array.isArray(corps)) refuser(400, 'Demande illisible.')
      }
      const p = Object.fromEntries(t.x.noms.map((n, i) => [n, t.m![i + 1]]))
      const r = await t.x.f(this, { req, corps, p, url, ip: req.headers.get('x-ip') ?? 'local', session: session as Session, moi })
      return r instanceof Response ? r : json(r ?? { ok: true })
    } catch (e) {
      if (e instanceof Refus) return json({ erreur: e.message }, e.statut)
      if (String(e).includes('SQLITE_FULL')) return json({ erreur: "L'espace est plein : supprime d'anciennes discussions." }, 507)
      console.error('erreur interne', (e as Error)?.name) // jamais le contenu : il pourrait citer un message
      return json({ erreur: "Quelque chose n'a pas marché." }, 500)
    }
  }

  /* ---------- Sessions ---------- */
  async session(req: Request): Promise<Session | undefined> {
    const t = lireTemoin(req)
    if (!t || t.length > 100) return
    const s = this.r.un<Session>('SELECT * FROM sessions WHERE jeton = ? AND expire > ?', await empreinte(t), maintenant())
    if (s && s.vu < maintenant() - HEURE) this.r.faire('UPDATE sessions SET vu = ?, expire = ? WHERE jeton = ?', maintenant(), maintenant() + (s.genre === 'adulte' ? DUREE_ADULTE : DUREE_APPAREIL), s.jeton)
    return s
  }
  async ouvrirSession(d: Demande, genre: 'adulte' | 'appareil', personne: string, corps: unknown): Promise<Response> {
    const t = jeton(), e = await empreinte(t)
    if (d.session) this.fermerSessions('jeton = ?', d.session.jeton) // jamais deux rôles sur le même appareil
    const ua = d.req.headers.get('user-agent') ?? ''
    const libelle = /iPad/.test(ua) ? 'iPad' : /iPhone/.test(ua) ? 'iPhone' : /Android/.test(ua) ? (/Mobile/.test(ua) ? 'Téléphone Android' : 'Tablette Android') : /Mac/.test(ua) ? 'Mac ou iPad' : /Windows/.test(ua) ? 'Ordinateur Windows' : 'Appareil'
    const duree = genre === 'adulte' ? DUREE_ADULTE : DUREE_APPAREIL
    this.r.faire('INSERT INTO sessions (jeton, sid, genre, personne_id, libelle, vu, expire, ouvert_jusqua) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', e, id(), genre, personne, libelle, maintenant(), maintenant() + duree, genre === 'adulte' ? maintenant() + INACTIVITE : 0)
    return json(corps, 200, { 'set-cookie': temoin(t, duree / 1000 + 30 * 86400) })
  }
  deverrouiller(s: Session) { this.r.faire('UPDATE sessions SET ouvert_jusqua = ? WHERE jeton = ?', maintenant() + INACTIVITE, s.jeton) }
  verrouiller(s: Session) { this.r.faire('UPDATE sessions SET ouvert_jusqua = 0 WHERE jeton = ?', s.jeton); this.fermerDirect(s.sid) }
  fermerSessions(ou: string, ...p: (string | number)[]) {
    for (const s of this.r.tous<{ sid: string }>(`SELECT sid FROM sessions WHERE ${ou}`, ...p)) for (const w of this.ctx.getWebSockets('s:' + s.sid)) w.close(4001, 'session fermée')
    this.r.faire(`DELETE FROM sessions WHERE ${ou}`, ...p)
  }

  /* ---------- Freins contre les essais en série ----------
     On compte l'essai AVANT de vérifier : cent demandes en même temps comptent donc pour cent. */
  tenter(cle: string, seuil: number, attente: number): number {
    const t = maintenant(), l = this.r.un<{ nb: number; attendre: number; maj: number }>('SELECT nb, attendre, maj FROM tentatives WHERE cle = ?', cle)
    if (l && l.attendre > t) refuser(429, `Trop d'essais. Réessaie dans ${l.attendre - t > MIN ? Math.ceil((l.attendre - t) / MIN) + ' minutes' : Math.ceil((l.attendre - t) / 1000) + ' secondes'}.`)
    const nb = l && l.maj > t - JOUR ? l.nb + 1 : 1
    const attendre = nb >= seuil ? t + Math.min(attente * 2 ** (nb - seuil), 6 * HEURE) : 0
    this.r.faire('INSERT OR REPLACE INTO tentatives (cle, nb, attendre, maj) VALUES (?, ?, ?, ?)', cle, nb, attendre, t)
    return nb
  }
  reussir(...cles: string[]) { cles.forEach((c) => this.r.faire('DELETE FROM tentatives WHERE cle = ?', c)) }
  debit(cle: string, max: number, fenetre = MIN) {
    const t = maintenant(), l = (this.debits.get(cle) ?? []).filter((x) => x > t - fenetre)
    if (l.length >= max) refuser(429, 'Doucement ! Attends un petit moment.')
    l.push(t); if (this.debits.size > 5000) this.debits.clear(); this.debits.set(cle, l)
  }

  /* ---------- Temps réel et notifications ----------
     Le direct ne transporte aucun contenu : juste « il y a du nouveau » ou « untel écrit ». La page redemande ensuite,
     et passe donc toujours par les mêmes contrôles. */
  direct(d: Demande): Response {
    if (d.req.headers.get('upgrade') !== 'websocket') return refuser(400, 'Connexion directe attendue.')
    if (this.ctx.getWebSockets('s:' + d.session.sid).length > 5) this.ctx.getWebSockets('s:' + d.session.sid).slice(0, -4).forEach((w) => w.close(4000, 'trop de pages'))
    const { 0: client, 1: serveur } = new WebSocketPair()
    this.ctx.acceptWebSocket(serveur, [d.moi.id, 's:' + d.session.sid])
    return new Response(null, { status: 101, webSocket: client })
  }
  webSocketMessage(w: WebSocket, m: string | ArrayBuffer) {
    if (m === 'ping') { w.send('pong'); const [qui] = this.ctx.getTags(w); if (this.r.personne(qui)?.genre === 'enfant') this.compter(qui) }
    if (m === 'la') for (const t of this.ctx.getTags(w)) this.attentes.get(t)?.forEach((f) => f(true))
    const e = typeof m === 'string' && /^ecrit:([\w-]{36})$/.exec(m)
    if (e) try { this.ecrit(w, e[1]) } catch { /* pas le droit, ou trop souvent : on ne dit rien */ }
  }
  /** Les trois petits points : mêmes droits que pour envoyer un message, et rien pour ceux qui ne le recevraient pas. */
  private ecrit(w: WebSocket, id: string) {
    const [qui, s] = this.ctx.getTags(w), moi = this.r.personne(qui)
    if (moi?.etat !== 'actif' || !this.r.un('SELECT 1 FROM sessions WHERE sid = ? AND ouvert_jusqua > ?', s.slice(2), maintenant())) return
    this.debit('ecrit:' + qui, 40)
    if (!peutEcrire(this, moi, this.r.exigerConv(qui, id))) return
    const membres = this.r.membres(id), exclus = this.r.exclusDe(qui, id)
    for (const p of new Set([...membres, ...membres.flatMap((x) => this.r.responsables(x))])) if (p !== qui && !exclus.includes(p)) for (const x of this.ctx.getWebSockets(p)) try { x.send(JSON.stringify({ t: 'ecrit', conv: id, qui })) } catch { /* parti */ }
  }
  webSocketClose(w: WebSocket) { try { w.close() } catch { /* déjà fermé */ } }
  fermerDirect(sid: string) { for (const w of this.ctx.getWebSockets('s:' + sid)) w.close(4001, 'verrouillé') }
  rafraichir(qui: Iterable<string>, conv = '') { for (const p of new Set(qui)) for (const w of this.ctx.getWebSockets(p)) try { w.send(JSON.stringify({ t: 'nouveau', conv })) } catch { /* parti */ } }
  notifier(qui: Iterable<string>, n: Notif) {
    for (const p of new Set(qui)) {
      if (this.r.enPause(p)) continue // temps d'écran fini : l'appareil ne sonne pas pendant la pause
      for (const a of this.r.tous<Abonnement & { sid: string }>('SELECT point, p256dh, auth, sid FROM abonnements WHERE personne_id = ?', p))
        this.ctx.waitUntil((async () => {
          if (await this.regarde(a.sid)) return // l'appli est ouverte sous ses yeux, sur CET appareil
          if (!(await pousser(this.env, a, { ...n, nb: this.r.totalNonLus(p) }))) this.r.faire('DELETE FROM abonnements WHERE point = ?', a.point)
        })())
    }
  }
  /** Une connexion ouverte ne prouve rien (téléphone en veille, réseau coupé) : on demande à l'appareil s'il est là, et sans réponse on envoie la notification. */
  private regarde(sid: string): Promise<boolean> {
    const cle = 's:' + sid, l = this.ctx.getWebSockets(cle)
    if (!l.length) return Promise.resolve(false)
    return new Promise((fini) => {
      const s = this.attentes.get(cle) ?? new Set(); this.attentes.set(cle, s)
      const f = (vu: boolean) => { clearTimeout(t); s.delete(f); if (!s.size) this.attentes.delete(cle); fini(vu) }
      const t = setTimeout(() => f(false), 2500); s.add(f)
      for (const w of l) try { w.send('{"t":"la"}') } catch { /* parti */ }
    })
  }

  /** Temps d'écran de l'enfant, compté ici tant que l'appli est ouverte sous ses yeux (un signe de vie toutes les 25 s).
      Rend l'heure de reprise si c'est fini. Le compte repart après la pause, le lendemain, ou après une absence aussi longue que la pause. */
  compter(enfant: string): number {
    const l = this.r.ecran(enfant), t = maintenant()
    if (!l?.limite) return 0
    if (l.jusqua > t) return l.jusqua
    const ecart = t - l.dernier, neuf = l.jusqua > 0 || jourParis(t) !== jourParis(l.dernier) || (l.pause > 0 && ecart >= l.pause * MIN)
    const utilise = neuf ? 0 : l.utilise + (ecart <= 45_000 ? ecart : 0), reste = l.limite * MIN - utilise, fini = reste <= 0
    const jusqua = !fini ? 0 : l.pause ? Math.ceil((t + l.pause * MIN) / MIN) * MIN : prochainMatin(t), bientot = !fini && reste <= 5 * MIN && (neuf || !l.averti)
    this.r.faire('UPDATE ecran SET utilise = ?, dernier = ?, jusqua = ?, averti = ? WHERE enfant_id = ?', utilise, t, jusqua, bientot || (!neuf && l.averti) ? 1 : 0, enfant)
    if (bientot) for (const w of this.ctx.getWebSockets(enfant)) try { w.send(JSON.stringify({ t: 'temps', minutes: Math.ceil(reste / MIN) })) } catch { /* parti */ }
    if (fini) {
      this.r.faire('UPDATE sessions SET ouvert_jusqua = 0 WHERE personne_id = ?', enfant)
      for (const w of this.ctx.getWebSockets(enfant)) w.close(4001, 'pause')
      this.rafraichir(this.r.responsables(enfant))
    }
    return jusqua
  }

  /** Chaque jour : on jette ce qui a expiré. */
  async alarm() {
    const t = maintenant()
    this.fermerSessions('expire < ?', t)
    this.r.faire('DELETE FROM invitations WHERE expire < ?', t)
    this.r.faire('DELETE FROM associations WHERE expire < ?', t)
    this.r.faire('DELETE FROM tentatives WHERE maj < ?', t - 2 * JOUR)
    this.r.faire('DELETE FROM alertes WHERE cree < ?', t - 365 * JOUR)
    await this.ctx.storage.setAlarm(t + JOUR)
  }
}
