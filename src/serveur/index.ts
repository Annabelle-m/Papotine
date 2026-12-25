import { json, type Env } from './outils.ts'
export { Coeur } from './coeur.ts'

/** La porte d'entrée : tout /api passe par ici, le reste est servi depuis dist/. */
export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url)
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req)
    if (!env.POIVRE || env.POIVRE.length < 32) return json({ erreur: 'Le serveur n\'est pas encore configuré.' }, 503)
    // Une action ou une connexion temps réel ne peut venir que de notre propre page
    const direct = req.headers.get('upgrade') === 'websocket'
    if ((req.method !== 'GET' || direct) && req.headers.get('origin') !== url.origin) return json({ erreur: 'Origine refusée.' }, 403)
    const h = new Headers(req.headers)
    h.set('x-ip', req.headers.get('cf-connecting-ip') ?? 'local') // écrase ce que le visiteur aurait mis
    const ns = env.ZONE ? env.COEUR.jurisdiction(env.ZONE as DurableObjectJurisdiction) : env.COEUR
    return ns.get(ns.idFromName('papotine')).fetch(new Request(req, { headers: h }))
  }
} satisfies ExportedHandler<Env>
