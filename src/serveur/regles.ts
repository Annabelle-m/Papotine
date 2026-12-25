import { HEURE, MIN, id, introuvable, maintenant, refuser } from './outils.ts'
import { BANNIS, ALERTES, coordonnees, masquer, recoller, trouver } from '../partage/mots.ts'

export type Personne = { id: string; genre: 'adulte' | 'enfant'; prenom: string; avatar: number; etat: 'actif' | 'pause' }
export type Conv = { id: string; type: 'prive' | 'groupe'; nom: string; cree: number }
export type Message = { id: number; conv_id: string; auteur: string; texte: string; masque: string; media_id: string | null; etat: 'ok' | 'attente' | 'refuse'; exclus: string; cree: number; modifie: number | null; supprime: number | null; lien: number | null; recolle: string | null }
export type Ecran = { limite: number; pause: number; utilise: number; dernier: number; jusqua: number; averti: number }
type Valeur = string | number | null | ArrayBuffer

/** Toutes les règles « qui a le droit de quoi » sont ici, et nulle part ailleurs. */
export class Regles {
  constructor(private sql: SqlStorage) {}
  tous<T>(q: string, ...p: Valeur[]): T[] { return this.sql.exec(q, ...p).toArray() as T[] }
  un<T>(q: string, ...p: Valeur[]): T | undefined { return this.tous<T>(q, ...p)[0] }
  faire(q: string, ...p: Valeur[]): number { return this.sql.exec(q, ...p).rowsWritten }

  personne(pid: string) { return this.un<Personne>('SELECT id, genre, prenom, avatar, etat FROM personnes WHERE id = ?', pid) }

  pseudo(e: Personne) { return this.un<{ pseudo: string }>('SELECT pseudo FROM enfants WHERE personne_id = ?', e.id)?.pseudo || e.prenom }

  /* ---------- Parents ---------- */
  estResponsable(adulte: string, enfant: string) { return !!this.un("SELECT 1 FROM responsables WHERE enfant_id = ? AND adulte_id = ? AND etat = 'ok'", enfant, adulte) }
  exigerResponsable(adulte: string, enfant: string) { if (!this.estResponsable(adulte, enfant)) introuvable() }
  responsables(enfant: string) { return this.tous<{ adulte_id: string }>("SELECT adulte_id FROM responsables WHERE enfant_id = ? AND etat = 'ok'", enfant).map((r) => r.adulte_id) }
  mesEnfants(adulte: string) { return this.tous<Personne>("SELECT p.id, p.genre, p.prenom, p.avatar, p.etat FROM responsables r JOIN personnes p ON p.id = r.enfant_id WHERE r.adulte_id = ? AND r.etat = 'ok' ORDER BY p.cree", adulte) }

  /* ---------- Qui peut parler à qui ---------- */
  private accepte(enfant: string, autre: string) { return this.estResponsable(autre, enfant) || !!this.un("SELECT 1 FROM contacts WHERE enfant_id = ? AND autre_id = ? AND etat = 'ok'", enfant, autre) }
  permis(a: string, b: string): boolean {
    if (a === b) return true
    const x = this.personne(a), y = this.personne(b)
    if (!x || !y || x.etat !== 'actif' || y.etat !== 'actif') return false
    if (x.genre === 'enfant' && !this.accepte(a, b)) return false
    if (y.genre === 'enfant' && !this.accepte(b, a)) return false
    if (x.genre === 'enfant' || y.genre === 'enfant') return true
    // Deux adultes : seulement s'ils entourent le même enfant
    return this.entourage(a).some((e) => this.accepte(e, b))
  }
  private entourage(adulte: string) { return this.tous<{ e: string }>("SELECT enfant_id e FROM responsables WHERE adulte_id = ?1 AND etat = 'ok' UNION SELECT enfant_id FROM contacts WHERE autre_id = ?1 AND etat = 'ok'", adulte).map((r) => r.e) }
  joignables(moi: string): string[] {
    const c = new Set<string>()
    for (const e of [moi, ...this.entourage(moi)]) {
      c.add(e)
      for (const r of this.tous<{ x: string }>("SELECT adulte_id x FROM responsables WHERE enfant_id = ?1 AND etat = 'ok' UNION SELECT autre_id FROM contacts WHERE enfant_id = ?1 AND etat = 'ok'", e)) c.add(r.x)
    }
    c.delete(moi)
    return [...c].filter((x) => this.permis(moi, x))
  }

  /* ---------- Conversations ---------- */
  membres(conv: string) { return this.tous<{ personne_id: string }>('SELECT personne_id FROM membres WHERE conv_id = ? ORDER BY rowid', conv).map((m) => m.personne_id) }
  /** Un parent lit les conversations de son enfant ; les autres, seulement les leurs, tant que le contact est permis. */
  voit(moi: string, conv: string): boolean {
    const m = this.membres(conv)
    if (m.some((x) => x !== moi && this.estResponsable(moi, x))) return true
    return m.includes(moi) && m.some((x) => x !== moi && this.permis(moi, x))
  }
  exigerConv(moi: string, conv: string): Conv {
    const c = this.un<Conv>('SELECT id, type, nom, cree FROM conversations WHERE id = ?', conv)
    if (!c || !this.voit(moi, conv)) return introuvable()
    return c
  }
  groupePossible(m: string[]) {
    if (new Set(m).size !== m.length || m.length < 2 || m.length > 20) refuser(400, 'Choisis entre 1 et 19 personnes.')
    for (const a of m) for (const b of m) if (a < b && !this.permis(a, b)) refuser(403, "Tout le monde n'a pas le droit de se parler dans ce groupe. Un parent doit d'abord accepter ces contacts.")
  }

  /* ---------- Messages ---------- */
  visible(msg: Message, moi: string): boolean {
    if (this.un('SELECT 1 FROM membres WHERE conv_id = ? AND personne_id = ? AND efface >= ?', msg.conv_id, moi, msg.id)) return false
    if (msg.auteur === moi) return true
    if (msg.etat !== 'ok') return this.estResponsable(moi, msg.auteur)
    if ((JSON.parse(msg.exclus) as string[]).includes(moi)) return false
    return !this.un('SELECT 1 FROM accords WHERE message_id = ? AND enfant_id = ?', msg.id, moi)
  }
  /** Mot d'alerte, numéro, adresse ou lien : l'enfant ne lit ce message qu'après son parent. */
  private aRetenir(enfant: string, texte: string) { return !!texte && (trouver(texte, this.liste(enfant, 'alertes')).length > 0 || coordonnees(texte).length > 0) }
  /** Un enfant écrit un mot d'alerte : son parent décide avant l'envoi. Inutile s'il n'écrit qu'à ses parents. */
  envoiARetenir(enfant: string, conv: string, texte: string) { return this.personne(enfant)?.genre === 'enfant' && this.aRetenir(enfant, texte) && !this.entreParents(enfant, conv) }
  /** Avec ses parents tout est permis : aucune validation, ni pour les messages ni pour les photos. */
  entreParents(enfant: string, conv: string) { return this.membres(conv).every((x) => x === enfant || this.estResponsable(x, enfant)) }
  /* Mots découpés sur plusieurs messages : on relit chaque message collé aux précédents du même auteur (30 minutes, 20 messages). */
  private chercherMorceaux(msg: Message, liste: string[], numeros: boolean): { mot: string; l: Message[]; debut: number; fin: number } | null {
    if (!msg.texte || msg.lien) return null
    const q = "SELECT * FROM messages WHERE conv_id = ? AND auteur = ? AND supprime IS NULL AND etat = 'ok' AND lien IS NULL AND texte <> '' AND cree > ?", t = maintenant() - 30 * MIN
    const l = [...this.tous<Message>(q + ' AND id < ? ORDER BY id DESC LIMIT 19', msg.conv_id, msg.auteur, t, msg.id).reverse(), msg, ...this.tous<Message>(q + ' AND id > ? ORDER BY id LIMIT 10', msg.conv_id, msg.auteur, t, msg.id)]
    const x = recoller(l.map((m) => m.texte), l.indexOf(msg), liste, numeros)
    return x && { mot: x.mot, l: l.slice(x.de, x.a + 1), debut: x.debut, fin: x.fin }
  }
  /** Mot banni recollé : tous ses morceaux sont masqués, même ceux déjà partis. Rend les parents à prévenir. */
  masquerMorceaux(msg: Message): string[] {
    const enfants = this.enfantsDe(msg.conv_id), x = this.chercherMorceaux(msg, [...new Set(enfants.flatMap((e) => this.liste(e, 'bannis')))], false)
    if (!x) return []
    x.l.forEach((m, i) => { const avant = i ? '' : m.texte.slice(0, x.debut), apres = i === x.l.length - 1 ? m.texte.slice(x.fin) : ''; this.faire('UPDATE messages SET masque = ? WHERE id = ?', this.masque(m.conv_id, avant) + '***' + this.masque(m.conv_id, apres), m.id) })
    const exclus = JSON.parse(msg.exclus) as string[], pour = enfants.filter((e) => !exclus.includes(e) && !this.estResponsable(msg.auteur, e) && this.liste(e, 'bannis').includes(x.mot))
    pour.forEach((e) => this.creerAlerte(e, 'banni', `${x.l.map((m) => m.texte).join(' + ')} = ${x.mot}`, [x.mot], msg.auteur, msg.conv_id, false, msg.id))
    return [...new Set(pour.flatMap((e) => this.responsables(e)))]
  }
  /** Mot d'alerte recollé : les morceaux sont liés, ils seront montrés ou refusés ensemble. */
  lierMorceaux(msg: Message, enfant: string): Message[] {
    const x = this.chercherMorceaux(msg, this.liste(enfant, 'alertes'), true)
    if (!x) return []
    x.l.forEach((m) => this.faire('UPDATE messages SET lien = ? WHERE id = ?', msg.id, m.id)); this.faire('UPDATE messages SET recolle = ? WHERE id = ?', x.mot, msg.id)
    return x.l
  }
  morceaux(msg: Message): Message[] { return msg.lien ? this.tous<Message>('SELECT * FROM messages WHERE lien = ? ORDER BY id', msg.lien) : [msg] }
  detailMorceaux(msg: Message): string { return msg.recolle ? `${this.morceaux(msg).map((m) => m.texte).join(' + ')} = ${msg.recolle}` : '' }
  delier(lien: number) { this.faire('UPDATE messages SET lien = NULL, recolle = NULL WHERE lien = ?', lien) }
  /** Un morceau est supprimé : le mot n'existe plus, les autres morceaux sont rendus. */
  libererMorceaux(msg: Message) {
    if (!msg.lien) return
    for (const m of this.morceaux(msg)) if (m.id !== msg.id) { this.faire("DELETE FROM accords WHERE message_id = ? AND etat = 'attente'", m.id); this.faire("UPDATE messages SET etat = 'ok' WHERE id = ? AND etat = 'attente'", m.id) }
    this.delier(msg.lien)
  }

  /** Trop de messages à la suite sans réponse : l'heure à laquelle on pourra réécrire, ou 0. Entre l'enfant et ses parents, pas de limite. */
  attendreReponse(auteur: string, conv: string): number {
    const l = this.enfantsDe(conv).filter((e) => (e === auteur ? !this.entreParents(e, conv) : !this.estResponsable(auteur, e))).map((e) => this.suite(e)).filter((n) => n > 0)
    if (!l.length) return 0
    const max = Math.min(...l), d = this.tous<{ auteur: string; cree: number }>('SELECT auteur, cree FROM messages WHERE conv_id = ? ORDER BY id DESC LIMIT ?', conv, max), fin = Math.min(...d.map((m) => m.cree)) + HEURE
    return d.length === max && d.every((m) => m.auteur === auteur) && fin > maintenant() ? fin : 0
  }
  suite(enfant: string) { return this.un<{ suite: number }>('SELECT suite FROM enfants WHERE personne_id = ?', enfant)?.suite ?? 0 }

  /** Une photo, ou un message avec un mot d'alerte : chaque enfant qui le reçoit attend son parent, sauf si c'est ce parent qui l'envoie ou qui vient de l'autoriser. */
  demanderAccords(msg: Message, photo: boolean, dejaVuePar?: string): string[] {
    const exclus = JSON.parse(msg.exclus) as string[]
    const l = this.enfantsDe(msg.conv_id).filter((e) => e !== msg.auteur && !exclus.includes(e) && !this.estResponsable(msg.auteur, e) && !(dejaVuePar && this.estResponsable(dejaVuePar, e)) )
    return l.filter((e) => {
      const m = photo || this.aRetenir(e, msg.texte) ? [msg] : this.lierMorceaux(msg, e)
      m.forEach((x) => this.faire('INSERT OR REPLACE INTO accords (message_id, enfant_id) VALUES (?, ?)', x.id, e))
      return m.length > 0
    })
  }
  /** On garde qui a décidé, pour l'historique des parents et pour le dire à l'auteur. */
  noterDecision(msg: number, enfant: string, adulte: Personne, oui: boolean, quoi: string, texte: string | null = null) { this.faire('INSERT INTO decisions (message_id, enfant_id, adulte_id, prenom, oui, quoi, texte, cree) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', msg, enfant, adulte.id, adulte.prenom, oui ? 1 : 0, quoi, texte, maintenant()) }
  refusePar(msg: number): string { return [...new Set(this.tous<{ adulte_id: string; prenom: string }>('SELECT adulte_id, prenom FROM decisions WHERE message_id = ? AND oui = 0 AND id IN (SELECT MAX(id) FROM decisions WHERE message_id = ? GROUP BY enfant_id)', msg, msg).map((x) => this.personne(x.adulte_id)?.prenom ?? x.prenom))].join(' et ') }
  attendAccord(msg: number) { return this.tous<{ enfant_id: string }>("SELECT enfant_id FROM accords WHERE message_id = ? AND etat = 'attente'", msg).map((x) => x.enfant_id) }
  /** Seuls les parents d'un enfant de la discussion relisent un message supprimé ou ses anciennes versions. */
  historique(moi: string, msg: Message): boolean { return [msg.auteur, ...this.membres(msg.conv_id)].some((x) => this.estResponsable(moi, x)) }
  versions(msg: number) { return this.tous<{ texte: string; cree: number }>('SELECT masque texte, cree FROM versions WHERE message_id = ? ORDER BY id', msg) }
  nonLus(moi: string, conv: string, lu: number): number {
    return this.tous<Message>("SELECT * FROM messages WHERE conv_id = ? AND id > ? AND auteur <> ? AND etat = 'ok' AND supprime IS NULL ORDER BY id DESC LIMIT 30", conv, lu, moi).filter((m) => this.visible(m, moi)).length
  }
  totalNonLus(moi: string): number {
    return this.tous<{ conv_id: string; lu: number }>('SELECT conv_id, lu FROM membres WHERE personne_id = ?', moi).reduce((n, m) => n + (this.voit(moi, m.conv_id) ? this.nonLus(moi, m.conv_id, m.lu) : 0), 0)
  }
  exclusDe(auteur: string, conv: string) { return this.membres(conv).filter((m) => !this.permis(auteur, m)) }
  messages(moi: string, conv: string, avant: number, nb: number): Message[] {
    const out: Message[] = []
    let p = avant
    while (out.length < nb) {
      const lot = this.tous<Message>('SELECT * FROM messages WHERE conv_id = ? AND id < ? ORDER BY id DESC LIMIT 60', conv, p)
      for (const m of lot) if (out.length < nb && this.visible(m, moi)) out.push(m)
      if (lot.length < 60) break
      p = lot[lot.length - 1].id
    }
    return out.reverse()
  }

  /* ---------- Mots surveillés ---------- */
  liste(enfant: string, l: 'bannis' | 'alertes') { return this.tous<{ mot: string }>('SELECT mot FROM mots WHERE enfant_id = ? AND liste = ? ORDER BY rang', enfant, l).map((m) => m.mot) }
  changerListe(enfant: string, l: 'bannis' | 'alertes', mots: string[]) {
    this.faire('DELETE FROM mots WHERE enfant_id = ? AND liste = ?', enfant, l)
    mots.forEach((m, i) => this.faire('INSERT INTO mots (enfant_id, liste, rang, mot) VALUES (?, ?, ?, ?)', enfant, l, i, m))
  }
  /** Complète la liste de chaque enfant sans toucher aux mots que ses parents ont choisis. */
  completerListes(liste: 'bannis' | 'alertes', mots: string[]) { for (const { id: e } of this.tous<{ id: string }>("SELECT id FROM personnes WHERE genre = 'enfant'")) { const l = this.liste(e, liste), n = mots.filter((m) => !l.includes(m)); if (n.length) this.changerListe(e, liste, [...l, ...n]) } }
  listesDeDepart(enfant: string) { this.changerListe(enfant, 'bannis', BANNIS); this.changerListe(enfant, 'alertes', ALERTES) }
  enfantsDe(conv: string) { return this.membres(conv).filter((m) => this.personne(m)?.genre === 'enfant') }
  masque(conv: string, texte: string) { return masquer(texte, [...new Set(this.enfantsDe(conv).flatMap((e) => this.liste(e, 'bannis')))]) }

  /** Crée les alertes d'un message et renvoie les parents à prévenir. */
  alerter(msg: Message, enfants: string[], aValider: string[] = []): string[] {
    const parents = new Set<string>()
    if (!msg.texte) return []
    for (const e of enfants) {
      if (this.estResponsable(msg.auteur, e)) continue
      const b = trouver(msg.texte, this.liste(e, 'bannis')), a = trouver(msg.texte, this.liste(e, 'alertes'))
      const mots = [...new Set([...b, ...a].map((t) => t.mot).concat(coordonnees(msg.texte)))]
      if (!mots.length) continue
      this.creerAlerte(e, b.length ? 'banni' : 'alerte', msg.texte, mots, msg.auteur, msg.conv_id, aValider.includes(e), msg.id) // déjà demandé au parent : pas une deuxième alerte à lire
      this.responsables(e).forEach((p) => parents.add(p))
    }
    return [...parents]
  }
  creerAlerte(enfant: string, genre: string, texte: string, mots: string[] = [], auteur: string | null = null, conv: string | null = null, lu = false, message: number | null = null) {
    this.faire('INSERT INTO alertes (id, enfant_id, genre, auteur, conv_id, texte, mots, cree, lu, message_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', id(), enfant, genre, auteur, conv, texte, JSON.stringify(mots), maintenant(), lu ? 1 : 0, message)
  }

  /* ---------- Temps d'écran ---------- */
  ecran(enfant: string) { return this.un<Ecran>('SELECT limite, pause, utilise, dernier, jusqua, averti FROM ecran WHERE enfant_id = ?', enfant) }
  /** Fin de la pause en cours, ou 0. */
  enPause(enfant: string): number { const l = this.ecran(enfant); return l && l.limite && l.jusqua > maintenant() ? l.jusqua : 0 }

  /* ---------- Effacements ---------- */
  /** Un adulte supprime une discussion de SON compte. Entre adultes, quand tout le monde l'a fait, elle est effacée pour de bon. */
  effacerPourMoi(moi: string, conv: string) {
    const dernier = this.un<{ i: number | null }>('SELECT MAX(id) i FROM messages WHERE conv_id = ?', conv)?.i ?? 0
    this.faire('UPDATE membres SET efface = ?1, lu = ?1, cachee = 1 WHERE conv_id = ?2 AND personne_id = ?3', dernier, conv, moi)
    if (!this.enfantsDe(conv).length && !this.un('SELECT 1 FROM membres WHERE conv_id = ? AND (cachee = 0 OR efface < ?)', conv, dernier)) this.effacerConv(conv)
  }
  effacerMedia(m: string | null) { if (m) { this.faire('DELETE FROM medias_blocs WHERE media_id = ?', m); this.faire('DELETE FROM medias WHERE id = ?', m) } }
  effacerConv(conv: string) {
    for (const m of this.tous<{ media_id: string | null }>('SELECT media_id FROM messages WHERE conv_id = ? AND media_id IS NOT NULL', conv)) this.effacerMedia(m.media_id)
    this.faire('DELETE FROM alertes WHERE conv_id = ?', conv)
    this.faire('DELETE FROM conversations WHERE id = ?', conv)
  }
  /** Efface pour de bon une personne, ses messages, ses photos et ses discussions privées. */
  effacerPersonne(pid: string) {
    for (const c of this.tous<{ id: string }>("SELECT c.id FROM conversations c JOIN membres m ON m.conv_id = c.id WHERE m.personne_id = ? AND c.type = 'prive'", pid)) this.effacerConv(c.id)
    for (const m of this.tous<{ media_id: string | null }>('SELECT media_id FROM messages WHERE auteur = ? AND media_id IS NOT NULL', pid)) this.effacerMedia(m.media_id)
    this.faire('DELETE FROM alertes WHERE auteur = ?', pid)
    this.faire('DELETE FROM personnes WHERE id = ?', pid)
    for (const c of this.tous<{ id: string }>('SELECT id FROM conversations WHERE (SELECT COUNT(*) FROM membres WHERE conv_id = conversations.id) < 2')) this.effacerConv(c.id)
  }
}
