// Le vrai serveur, avec un faux service de notification : il garde ce qu'il reçoit et le rend au test.
import index from '../src/serveur/index.ts'
import { Coeur as Vrai } from '../src/serveur/coeur.ts'
const recues: { point: string; corps: string }[] = [], vrai = globalThis.fetch
globalThis.fetch = (async (u: RequestInfo, o?: RequestInit) => {
  if (!String(u).startsWith('https://fcm.googleapis.com/')) return vrai(u, o)
  recues.push({ point: String(u), corps: btoa(String.fromCharCode(...(o!.body as unknown as Uint8Array))) }); return new Response(null, { status: 201 })
}) as typeof fetch
export class Coeur extends Vrai { async fetch(r: Request) { if (r.url.endsWith('/api/vieillir')) { this.r.faire('UPDATE sessions SET ouvert_jusqua = 1'); return Response.json({}) } if (r.url.endsWith('/api/temps-fini')) { this.r.faire('UPDATE ecran SET utilise = limite * 60000, dernier = ?', Date.now()); return Response.json({}) } if (r.url.endsWith('/api/pause-finie')) { this.r.faire('UPDATE ecran SET jusqua = 1'); return Response.json({}) } return r.url.endsWith('/api/recues') ? Response.json({ l: recues.splice(0) }) : super.fetch(r) } }
export default index
