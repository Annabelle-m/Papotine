# Papotine

La messagerie de la famille, pour apprendre à lire et à écrire en se parlant. Un côté enfant, un côté parent.
« Papotine » est un nom provisoire : il apparaît dans `index.html`, `public/manifest.webmanifest`, `public/sw.js` et `src/client`.

## Essayer sur son ordinateur

Il faut Node 22 ou plus. Aucun compte n'est nécessaire.

```bash
npm install
npm run cles   # crée les secrets et affiche le code d'installation
npm run dev    # puis ouvrir http://localhost:8787 dans Chrome ou Edge
```

1. Créer le premier compte parent avec le **code d'installation**.
2. Onglet Famille : créer le compte de l'enfant, avec ses 3 images et le code parent.
3. Dans une fenêtre de navigation privée, choisir « C'est l'appareil d'un enfant » et recopier le code affiché par « Associer un appareil ».

`npm test` lance les tests, dont ceux qui essaient de contourner les règles.

Sur un téléphone ou une tablette, il faut la version en ligne : la connexion et les notifications exigent une adresse en https.

## Mettre en ligne (Cloudflare)

```bash
npx wrangler login
npm run cles -- .prod.vars          # d'autres secrets que ceux de l'ordinateur
npx wrangler secret bulk .prod.vars
npm run deploy
```

Garder `.prod.vars` dans un gestionnaire de mots de passe, puis l'effacer du disque. **Sans le `POIVRE`, plus aucun mot de passe ne fonctionne.**
Mettre une vraie adresse e-mail dans `VAPID_CONTACT` : Apple et Google s'en servent en cas de problème de notifications.
Créer le compte parent juste après la mise en ligne.

Offre gratuite de Cloudflare : 1 Go pour toute la base, photos et vidéos comprises, et 10 000 « neurones » d'IA par jour.

## Comment c'est construit

```
Navigateur (React) ── /api ── index.ts ── coeur.ts ── regles.ts ── SQLite
                                 │            │
                        même site seulement   ├─ temps réel (WebSocket)
                                              ├─ notifications push
                                              └─ IA (si un parent l'active)
```

| Fichier | Rôle |
| --- | --- |
| `src/serveur/coeur.ts` | Aiguillage, sessions, freins contre les essais, temps réel. **À lire en premier.** |
| `src/serveur/regles.ts` | Toutes les règles « qui a le droit de quoi » |
| `src/serveur/routes/` | Les actions : comptes, famille, discussions. Chaque ligne dit qui peut l'appeler |
| `src/serveur/securite.ts` | Mots de passe, jetons, témoin de session |
| `src/serveur/medias.ts` | Contrôle des photos et vidéos, retrait de la position GPS |
| `src/partage/lecture.js` | Découpe en syllabes, lettres muettes, sons |
| `src/partage/mots.ts` | Mots bannis et mots d'alerte |
| `src/client/` | L'interface. `Enfant.tsx` et `Parent.tsx` sont les deux côtés |

Tout vit dans un seul « Durable Object » Cloudflare, limité à l'Union européenne : base, règles et temps réel au même endroit.

## Tailles d'écran

- **Téléphone** : un écran à la fois, menu en bas.
- **Tablette, téléphone couché, ordinateur** (dès 740 px) : liste à gauche, contenu à droite, menu sur le côté, textes de l'enfant plus grands.

Le seuil est écrit à deux endroits : `useLarge` dans `src/client/ui.tsx` et la fin de `src/client/style.css`.

## Ce qui protège l'enfant

- **Contacts.** L'enfant n'a aucune route pour ajouter ou accepter quelqu'un. Un parent envoie un lien (une seule utilisation, 2 jours), puis confirme la personne. Entre deux enfants, les deux familles doivent accepter. Une personne bloquée est coupée tout de suite, groupes compris.
- **Entrée.** Les 3 images ne marchent que sur un appareil associé par un parent, retirable à distance. Après 5 erreurs il faut attendre, de plus en plus longtemps, et les parents sont prévenus. L'appli se referme après une heure sans activité.
- **Code parent.** Seul un parent peut le changer, avec son mot de passe. Il ouvre la messagerie si l'enfant oublie ses images.
- **Photos et vidéos.** Invisibles pour le destinataire tant qu'un parent n'a pas dit oui. Une photo refusée est effacée. La position GPS est retirée par le serveur.
- **Mots.** Masqués par le serveur : le vrai mot n'arrive jamais sur l'appareil de l'enfant. Numéros, adresses e-mail et liens sont toujours signalés.
- **Notifications.** Elles ne citent jamais un message, car elles s'affichent sur un écran verrouillé.
- **IA.** Coupée au départ. Si un parent l'active, le texte tapé est envoyé à Cloudflare sans le nom de l'enfant.
- **Compte.** Pas d'inscription libre. Mots de passe hachés avec un « poivre » gardé hors de la base. Session illisible par le JavaScript, refus des autres sites, aucun script extérieur.

## Ce qu'il faut savoir

- **Pas de chiffrement de bout en bout.** Le serveur doit lire les messages pour les filtrer et les montrer aux parents. La personne qui a accès au compte Cloudflare peut techniquement les lire : protéger ce compte par une double authentification.
- Le filtre attrape beaucoup de variantes, pas toutes. Il aide les parents, il ne les remplace pas.
- Trois images font 1 728 combinaisons : bien pour un enfant de 6 ans sur son appareil, trop peu pour un vrai mot de passe. C'est pour cela que l'appareil doit être associé.
- Sur iPhone et iPad, les notifications marchent une fois Papotine ajoutée à l'écran d'accueil.
- Pas d'e-mail envoyé : le code de secours est le seul moyen de retrouver un compte parent.
- Avant d'ouvrir l'appli à d'autres familles, se renseigner sur le RGPD : ce sont des données d'enfants.
