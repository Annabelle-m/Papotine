// Met Papotine en ligne sur Cloudflare. À lancer avec : npm run en-ligne
// Marche sur un ordinateur, ou chez Cloudflare quand le dépôt GitHub y est relié (Workers Builds).
// Les secrets sont créés au premier passage seulement.
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline/promises'

const FICHIER = '.prod.vars', outil = process.env.WRANGLER_TEST ?? 'node_modules/wrangler/bin/wrangler.js'
const chezCloudflare = !!process.env.WORKERS_CI || !process.stdin.isTTY && !!process.env.CI
const arreter = (m) => { console.error('\n' + m); process.exit(1) }
const lancer = (...a) => { if (spawnSync(process.execPath, a, { stdio: 'inherit' }).status !== 0) arreter("Cette étape n'a pas marché. Copie le message ci-dessus pour comprendre.") }
const demander = (...a) => { const r = spawnSync(process.execPath, [outil, ...a], { encoding: 'utf8' }); return { ok: r.status === 0, sortie: (r.stdout ?? '') + (r.stderr ?? '') } }

if (!existsSync(outil)) arreter("Lance d'abord : npm install")

console.log('1/4  Connexion à Cloudflare')
if (!chezCloudflare && /not authenticated/i.test(demander('whoami').sortie)) lancer(outil, 'login')

console.log('2/4  Secrets')
// Changer le POIVRE d'une appli déjà en ligne rendrait tous les mots de passe inutilisables : on vérifie avant.
const liste = demander('secret', 'list', '--name', 'papotine')
const enLigne = liste.ok && liste.sortie.includes('POIVRE')
if (!liste.ok && !/10007|10090|not found|does not exist/i.test(liste.sortie)) arreter('Impossible de savoir si Papotine est déjà en ligne. Je préfère ne rien changer.\n' + liste.sortie)
if (enLigne) console.log('     Déjà en place, je les garde.')
else if (existsSync(FICHIER)) console.log(`     Je reprends ceux de ${FICHIER}.`)
else {
  let contact = 'https://github.com/Annabelle-m/Papotine'
  if (!chezCloudflare) {
    const rl = createInterface({ input: process.stdin, output: process.stdout })
    const mail = (await rl.question("     Ton adresse e-mail (transmise à Apple et Google en cas de problème de notifications) : ")).trim(); rl.close()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) arreter("Cette adresse e-mail n'est pas valable.")
    contact = 'mailto:' + mail
  }
  if (spawnSync(process.execPath, ['scripts/cles.mjs', FICHIER]).status !== 0) arreter("Les secrets n'ont pas pu être créés.")
  writeFileSync(FICHIER, readFileSync(FICHIER, 'utf8').replace(/^VAPID_CONTACT=.*$/m, () => `VAPID_CONTACT=${contact}`), { mode: 0o600 })
}

console.log('3/4  Construction')
lancer('node_modules/typescript/bin/tsc', '-p', '.'); lancer('node_modules/typescript/bin/tsc', '-p', 'src/serveur'); lancer('node_modules/vite/bin/vite.js', 'build')

console.log('4/4  Mise en ligne')
lancer(outil, 'deploy', ...(enLigne ? [] : ['--secrets-file', FICHIER]))

if (!enLigne) {
  const code = /^CODE_INSTALLATION=(.*)$/m.exec(readFileSync(FICHIER, 'utf8'))[1]
  console.log(`
Papotine est en ligne, à l'adresse en workers.dev affichée ci-dessus.

  Code d'installation : ${code}

  1. Ouvre l'adresse et crée tout de suite ton compte parent avec ce code.${chezCloudflare ? ' Il ne sert qu\'une fois.' : `
  2. Garde le contenu de ${FICHIER} dans un gestionnaire de mots de passe, puis efface le fichier.
     Ne l'envoie à personne, et ne le colle dans aucune conversation.`}`)
} else console.log('\nPapotine est à jour.')
