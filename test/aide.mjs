// Démarre le vrai serveur sur une base neuve, et offre un « navigateur » minimal par personne.
import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomBytes, webcrypto } from 'node:crypto'

export async function demarrer(port, main) {
  const dossier = mkdtempSync(join(tmpdir(), 'papotine-')), cfg = `wrangler.test-${port}.jsonc`
  const k = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']), u = (b) => Buffer.from(b).toString('base64url')
  const secrets = { POIVRE: u(randomBytes(48)), CODE_INSTALLATION: 'code-de-test', VAPID_PUBLIC: u(await webcrypto.subtle.exportKey('raw', k.publicKey)), VAPID_PRIVE: (await webcrypto.subtle.exportKey('jwk', k.privateKey)).d, VAPID_CONTACT: 'mailto:test@example.com' }
  const base = JSON.parse(readFileSync('wrangler.local.jsonc', 'utf8').replace(/^\s*\/\/.*$/gm, ''))
  delete base.secrets; writeFileSync(cfg, JSON.stringify({ ...base, ...(main ? { main } : {}), name: 'papotine-test-' + port, vars: { ...base.vars, ...secrets } }))
  const p = spawn('node_modules/.bin/wrangler', ['dev', '-c', cfg, '--port', String(port), '--inspector-port', String(port + 1000), '--persist-to', dossier, '--show-interactive-dev-session=false', '--log-level', 'warn'], { env: { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false' }, stdio: ['ignore', 'pipe', 'pipe'], detached: true })
  let journal = ''; p.stdout.on('data', (d) => (journal += d)); p.stderr.on('data', (d) => (journal += d))
  const url = `http://localhost:${port}`
  for (let i = 0; ; i++) { try { if ((await fetch(url + '/api/moi')).ok) break } catch {} if (i > 120) throw Error('Le serveur ne démarre pas :\n' + journal); await new Promise((r) => setTimeout(r, 250)) }
  return { url, dossier, journal: () => journal, arreter: () => { try { process.kill(-p.pid) } catch {} rmSync(cfg, { force: true }); rmSync(dossier, { recursive: true, force: true }) } }
}

export class Navigateur {
  constructor(url) { this.url = url; this.temoin = '' }
  async brut(methode, chemin, corps, entetes = {}) {
    const form = corps instanceof FormData
    const r = await fetch(this.url + chemin, { method: methode, body: corps === undefined ? undefined : form ? corps : JSON.stringify(corps), headers: { origin: this.url, cookie: this.temoin, ...(corps && !form ? { 'content-type': 'application/json' } : {}), ...entetes } })
    const c = r.headers.get('set-cookie'); if (c) { this.temoin = c.split(';')[0]; this.dernierTemoin = c }
    return r
  }
  async f(methode, chemin, corps, entetes) { const r = await this.brut(methode, chemin, corps, entetes); return { statut: r.status, ...(await r.json().catch(() => ({}))) } }
  get(c) { return this.f('GET', c) }
  post(c, b = {}) { return this.f('POST', c, b) }
}
export const image = () => { // petit JPEG avec un bloc EXIF contenant une fausse position
  const exif = Buffer.from('Exif\0\0GPS-44.8378,-0.5792'), l = exif.length + 2
  return Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe1, l >> 8, l & 255]), exif, Buffer.from([0xff, 0xdb, 0, 3, 1, 0xff, 0xda, 0, 2, 1, 2, 3, 0xff, 0xd9])])
}
export const envoi = (octets, type = 'image/jpeg', texte = '') => { const f = new FormData(); f.set('fichier', new Blob([octets], { type }), 'x'); f.set('texte', texte); return f }
