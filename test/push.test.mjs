import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createECDH, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto'
import { chiffrer, pointValide } from '../src/serveur/push.ts'

test("une notification n'est lisible que par l'appareil visé (RFC 8291)", async () => {
  const e = createECDH('prime256v1'); e.generateKeys(); const auth = randomBytes(16)
  const c = Buffer.from(await chiffrer({ point: '', p256dh: e.getPublicKey('base64url'), auth: auth.toString('base64url') }, 'Coucou é'))
  const sel = c.subarray(0, 16), pub = c.subarray(21, 21 + c[20]), corps = c.subarray(21 + c[20])
  const h = (k, s, i, n) => Buffer.from(hkdfSync('sha256', k, s, i, n))
  const ikm = h(e.computeSecret(pub), auth, Buffer.concat([Buffer.from('WebPush: info\0'), e.getPublicKey(), pub]), 32)
  const d = createDecipheriv('aes-128-gcm', h(ikm, sel, 'Content-Encoding: aes128gcm\0', 16), h(ikm, sel, 'Content-Encoding: nonce\0', 12)); d.setAuthTag(corps.subarray(-16))
  const clair = Buffer.concat([d.update(corps.subarray(0, -16)), d.final()]); assert.equal(clair.at(-1), 2); assert.equal(clair.subarray(0, -1).toString(), 'Coucou é')
})
test('seuls les vrais services de notification sont acceptés', () => {
  for (const u of ['https://fcm.googleapis.com/fcm/send/a', 'https://web.push.apple.com/a', 'https://updates.push.services.mozilla.com/a']) assert.equal(pointValide(u), true)
  for (const u of ['http://fcm.googleapis.com/a', 'https://fcm.googleapis.com.pirate.fr/a', 'https://localhost/a', 'https://x@169.254.169.254/', 'https://pushapple.com/', 7]) assert.equal(pointValide(u), false)
})
