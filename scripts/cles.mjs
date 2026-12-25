// Fabrique les secrets de l'application dans .dev.vars (jamais envoyé sur GitHub).
import { existsSync, writeFileSync } from 'node:fs'
import { randomBytes, webcrypto } from 'node:crypto'

const fichier = process.argv[2] ?? '.dev.vars'
if (existsSync(fichier)) { console.log(`${fichier} existe déjà, je n'y touche pas : changer le POIVRE rendrait tous les mots de passe inutilisables.`); process.exit(0) }
const u = (b) => Buffer.from(b).toString('base64url')
const k = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign'])
const code = u(randomBytes(12))
writeFileSync(fichier, [
  `POIVRE=${u(randomBytes(48))}`,
  `CODE_INSTALLATION=${code}`,
  `VAPID_PUBLIC=${u(await webcrypto.subtle.exportKey('raw', k.publicKey))}`,
  `VAPID_PRIVE=${(await webcrypto.subtle.exportKey('jwk', k.privateKey)).d}`,
  `VAPID_CONTACT=mailto:papotine@example.com`
].join('\n') + '\n', { mode: 0o600 })
console.log(`Secrets créés dans ${fichier}.\nCode d'installation, demandé une seule fois pour créer le premier compte parent : ${code}`)
