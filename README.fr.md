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
npm run en-ligne
```

La commande ouvre la connexion à Cloudflare, crée les secrets, construit l'appli et la publie. Elle affiche le code d'installation : créer le compte parent juste après.
La relancer publie les mises à jour, sans toucher aux secrets.

Sans ordinateur : importer le dépôt dans Cloudflare (Workers & Pages), nommer le Worker `papotine`, laisser la commande de build vide et mettre `npm run en-ligne` comme commande de déploiement. Le code d'installation s'affiche dans le journal du premier déploiement. Ensuite, chaque envoi sur `main` met l'appli à jour.

Garder `.prod.vars` dans un gestionnaire de mots de passe, puis l'effacer du disque. **Sans le `POIVRE`, plus aucun mot de passe ne fonctionne.**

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
- **Tablette, côté enfant** (dès 740 px) : toujours un écran à la fois. Un grand visage par personne permise, un bouton « Retour » écrit en entier, le menu en bas.
- **Tablette et ordinateur, côté parent** (dès 740 px) : la liste et la discussion côte à côte, les autres pages en cartes. Dès 1000 px, le menu passe à gauche.

Le seuil est écrit à deux endroits : `useLarge` dans `src/client/ui.tsx` et dans `src/client/style.css` (« Téléphone, tablette, ordinateur »).

## Mises à jour

L'appli ouverte vérifie s'il existe une nouvelle version et se recharge quand on y revient, ou après une minute sans y toucher (`src/client/maj.ts`). Ne pas supprimer l'icône de la tablette de l'enfant : cela efface son association.

## La voix

Les mots courants et les syllabes sont enregistrés d'avance dans `public/voix`, avec la voix « siwis » de Piper. L'appli les joue depuis l'appareil : aucun message n'est envoyé à un service de voix. Un mot inconnu est lu syllabe par syllabe.

Voix issue de la base SIWIS (Université d'Édimbourg), licence CC BY 4.0. Pour la refaire : `scripts/voix/liste.mjs`, puis `scripts/voix/generer.py`. Changer alors le dossier `b2`, ici et dans `src/client/voix.ts`, car les fichiers sont gardés un an par les navigateurs.

## Ce qui protège l'enfant

- **Contacts.** L'enfant n'a aucune route pour ajouter ou accepter quelqu'un. Un parent envoie un lien (une seule utilisation, 2 jours), puis confirme la personne. Entre deux enfants, les deux familles doivent accepter. Une personne bloquée est coupée tout de suite, groupes compris.
- **Entrée.** Les 3 images ne marchent que sur un appareil associé par un parent, retirable à distance. Après 5 erreurs il faut attendre, de plus en plus longtemps, et les parents sont prévenus. L'appli se referme après 30 minutes sans activité, chez les parents aussi (`src/partage/session.ts`). Les notifications continuent, sans citer de message.
- **Temps d'écran.** Compté par le serveur, seulement quand l'appli est ouverte sous les yeux de l'enfant. À la fin, un message dit l'heure de reprise, et l'appareil ne sonne pas pendant la pause. Un parent peut donner 15 minutes de plus.
- **Code parent.** Seul un parent peut le changer, avec son mot de passe. Il ouvre la messagerie si l'enfant oublie ses images.
- **Photos et vidéos.** Invisibles pour le destinataire tant qu'un parent n'a pas dit oui, que l'enfant l'envoie ou la reçoive. Entre deux familles, chaque parent décide pour son enfant. Entre l'enfant et ses propres parents, tout passe directement. Une photo refusée est effacée. La position GPS est retirée par le serveur.
- **Mots d'alerte.** Un message reçu ou écrit par l'enfant qui en contient un, ou un numéro, une adresse ou un lien, attend le oui d'un parent avant de s'afficher ou de partir. Entre deux familles, chaque parent décide pour son enfant.
- **Mots découpés.** « m », « e », « r »… : chaque message est relu collé aux précédents du même auteur (30 minutes, 20 messages). Les morceaux d'un mot banni sont masqués, ceux d'un mot d'alerte attendent ensemble le parent.
- **Messages à la suite.** Un parent peut limiter le nombre de messages sans réponse.
- **Mots bannis.** Masqués par le serveur : le vrai mot n'arrive jamais sur l'appareil de l'enfant. Numéros, adresses e-mail et liens sont toujours signalés.
- **Messages modifiés ou supprimés.** Chacun ne touche qu'aux siens, mais un parent peut retirer n'importe quel message des discussions de son enfant. Un message supprimé disparaît pour tout le monde, sauf pour les parents des enfants de la discussion, qui relisent aussi les anciennes versions. L'appli le dit dans chaque discussion.
- **Notifications.** Elles ne citent jamais un message, car elles s'affichent sur un écran verrouillé.
- **IA.** Coupée au départ pour l'enfant. Si un parent l'active, le texte tapé est envoyé à Cloudflare sans le nom de l'enfant. Pour les adultes, elle relit par défaut l'orthographe des messages destinés à un enfant ; chacun peut la couper dans son profil.
- **Compte.** Pas d'inscription libre. Mots de passe hachés avec un « poivre » gardé hors de la base. Session illisible par le JavaScript, refus des autres sites, aucun script extérieur.

## Ce qu'il faut savoir

- **Pas de chiffrement de bout en bout.** Le serveur doit lire les messages pour les filtrer et les montrer aux parents. La personne qui a accès au compte Cloudflare peut techniquement les lire : protéger ce compte par une double authentification.
- Le filtre attrape beaucoup de variantes, pas toutes. Il aide les parents, il ne les remplace pas.
- Trois images font 1 728 combinaisons : bien pour un enfant de 6 ans sur son appareil, trop peu pour un vrai mot de passe. C'est pour cela que l'appareil doit être associé.
- Sur iPhone et iPad, les notifications marchent une fois Papotine ajoutée à l'écran d'accueil.
- Pas d'e-mail envoyé : le code de secours est le seul moyen de retrouver un compte parent.
- Avant d'ouvrir l'appli à d'autres familles, se renseigner sur le RGPD : ce sont des données d'enfants.
