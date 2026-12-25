# Papotine

Une messagerie familiale privée pour apprendre à lire et à écrire en parlant avec ceux qu'on aime. Les parents décident qui peut parler à leur enfant, et chaque règle est appliquée par le serveur.

[English](README.md) · **Français**

| L'enfant écrit | L'accueil de l'enfant | Le parent décide |
| :---: | :---: | :---: |
| <img src="docs/enfant-ecrire.png" width="250" alt="Discussion avec les syllabes en couleur, un bouton Écouter et la proposition mange pour le mot manje"> | <img src="docs/enfant-accueil.png" width="250" alt="Liste des discussions de l'enfant, avec un grand visage par personne"> | <img src="docs/parent-alertes.png" width="250" alt="Page Alertes où un parent confirme un contact et accepte ou refuse des messages et des photos"> |

*Les personnes montrées sont fictives.*

## Sommaire

[Fonctionnalités](#fonctionnalités) · [Qui peut faire quoi](#qui-peut-faire-quoi) · [Technologies](#technologies) · [Installation](#installation) · [Tests](#tests) · [Mise en ligne](#mise-en-ligne) · [Architecture](#architecture) · [Sécurité et vie privée](#sécurité-et-vie-privée) · [Limites connues](#limites-connues)

## Fonctionnalités

### Pour l'enfant

- **Aide à la lecture :** les syllabes sont soulignées, les lettres muettes grisées, et chaque son s'écoute en le touchant.
- **Aide à l'écriture :** les mots se découpent en syllabes pendant que l'enfant tape. Il peut écouter tout son message avant de l'envoyer, et chaque syllabe s'éclaire quand elle est prononcée.
- **Propositions de mots :** « manje » propose « mange ». L'enfant accepte ou ignore.
- **Entrée simple :** trois images secrètes à la place d'un mot de passe. L'enfant peut les changer.
- **Un pseudo à lui**, affiché seulement sur son écran.

Avec toutes les aides coupées, Papotine est une messagerie classique.

### Pour les parents

- **Contacts :** inviter, confirmer, bloquer ou retirer une personne, et choisir qui est parent ou proche.
- **Validations :** accepter ou refuser les photos, les vidéos et les messages qui contiennent un mot d'alerte. Un historique garde chaque décision et le nom du parent qui l'a prise.
- **Mots :** choisir les mots bannis (affichés `***`) et les mots d'alerte, même déguisés (« m3rde ») ou découpés sur plusieurs messages (« ad » puis « dresse »).
- **Limites :** régler un temps d'écran suivi d'une pause, et un nombre maximum de messages à la suite sans réponse.
- **Suivi :** lire les discussions de l'enfant, y compris les messages modifiés ou supprimés, et retirer un message ou une discussion.
- **Appareils :** associer la tablette de l'enfant, ou la retirer à distance.

### Pour tout le monde

- Discussions à deux ou en groupe, photos et vidéos
- Modification et suppression de ses propres messages
- Temps réel, « en train d'écrire », notifications et pastille de messages non lus
- Mode clair et mode sombre, sur téléphone, tablette et ordinateur
- Correction de l'orthographe des adultes, pour que l'enfant n'apprenne pas une faute

## Qui peut faire quoi

| | Enfant | Proche | Parent |
| --- | :---: | :---: | :---: |
| Discuter avec les personnes autorisées | ✅ | ✅ | ✅ |
| Modifier ou supprimer ses propres messages | ✅ | ✅ | ✅ |
| Ajouter un contact à l'enfant | ❌ | ❌ | ✅ |
| Changer le statut d'une personne (parent ou proche) | ❌ | ❌ | ✅ |
| Valider une photo, une vidéo ou un mot d'alerte | ❌ | ❌ | ✅ |
| Lire les autres discussions de l'enfant | ❌ | ❌ | ✅ |

Entre l'enfant et ses propres parents, rien n'est à valider.

## Technologies

| Partie | Technologie |
| --- | --- |
| Interface | React, TypeScript, Vite, appli web installable |
| Serveur | Cloudflare Workers et un Durable Object |
| Base de données | SQLite, dans le Durable Object |
| Temps réel | WebSockets |
| Notifications | Web Push, chiffrées pour chaque appareil |
| Voix | Mots et syllabes enregistrés d'avance, avec la voix de l'appareil en secours |
| IA | Cloudflare Workers AI : au choix pour l'enfant, activée au départ pour l'orthographe des adultes |

## Installation

Il faut Node.js 22 ou plus. Aucun compte Cloudflare n'est nécessaire pour essayer sur son ordinateur.

```bash
git clone https://github.com/Annabelle-m/Papotine.git
cd Papotine
npm install
npm run cles   # crée les secrets et affiche le code d'installation
npm run dev    # puis ouvrir http://localhost:8787 dans Chrome ou Edge
```

1. Créer le premier compte parent avec le code d'installation.
2. Dans l'onglet « Famille », créer le compte de l'enfant.
3. Dans une fenêtre de navigation privée, choisir « C'est l'appareil d'un enfant » et recopier le code affiché par « Associer un appareil ».

Sur l'ordinateur, l'IA est remplacée par un petit dictionnaire intégré.

## Tests

```bash
npm test
```

Les 43 tests parlent au vrai serveur, avec une base neuve. Ils vérifient les fonctions principales et essaient de contourner les règles : essais répétés, accès aux données d'une autre famille, invitations réutilisées, demandes venues d'autres sites et fichiers déguisés.

## Mise en ligne

```bash
npm run en-ligne
```

La commande ouvre la connexion à Cloudflare, crée les secrets, construit l'appli et la publie. Elle affiche le code d'installation du premier compte parent : créer ce compte juste après. La relancer publie les mises à jour, sans toucher aux secrets.

**Sans ordinateur :** importer ce dépôt dans Cloudflare (Workers & Pages), nommer le Worker `papotine`, laisser la commande de build vide et mettre `npm run en-ligne` comme commande de déploiement. Le code d'installation s'affiche dans le journal du premier déploiement. Ensuite, chaque envoi sur `main` met l'appli à jour.

> **Garder ses secrets.** Ranger `.prod.vars` dans un gestionnaire de mots de passe, puis l'effacer du disque. Sans la valeur `POIVRE`, plus aucun mot de passe ne fonctionne.

## Architecture

```
Navigateur (React) ── /api ── index.ts ── coeur.ts ── regles.ts ── SQLite
                                 │            │
                        même site seulement   ├─ temps réel (WebSocket)
                                              ├─ notifications push
                                              └─ IA
```

Tout vit dans un seul Durable Object : base, règles et temps réel au même endroit.

| Fichier | Rôle |
| --- | --- |
| `src/serveur/coeur.ts` | Aiguillage, sessions, freins contre les essais, temps réel. **À lire en premier.** |
| `src/serveur/regles.ts` | Toutes les règles « qui a le droit de quoi » |
| `src/serveur/routes/` | Les actions : comptes, famille, discussions |
| `src/serveur/schema.ts` | Les tables de la base et leurs mises à jour |
| `src/serveur/medias.ts` | Contrôle des fichiers et retrait de la position GPS |
| `src/partage/lecture.js` | Syllabes, lettres muettes, sons |
| `src/partage/mots.ts` | Mots bannis, mots d'alerte, mots découpés |
| `src/client/` | L'interface. `Enfant.tsx` et `Parent.tsx` sont les deux côtés |
| `test/` | Tests de sécurité et de fonctionnement |

Le code est écrit en français.

### Bon à savoir pour modifier le code

- **Tailles d'écran :** le passage à l'affichage tablette (740 px) est écrit à deux endroits, `useLarge` dans `src/client/ui.tsx` et `src/client/style.css`.
- **Mises à jour :** l'appli se recharge seule quand une nouvelle version existe (`src/client/maj.ts`). Ne pas supprimer l'icône de la tablette de l'enfant : cela efface son association.
- **Voix :** après avoir refait les sons, changer le nom du dossier `public/voix/b2`, et le reprendre dans `src/client/voix.ts`, car les navigateurs gardent les fichiers un an.

## Sécurité et vie privée

- **Pas d'inscription libre.** Après le premier compte, il faut l'invitation d'un parent. Deux enfants ne se parlent que si les deux familles acceptent.
- **Appareils associés seulement.** Les trois images ne marchent que sur un appareil associé par un parent. Des erreurs répétées imposent une attente de plus en plus longue et préviennent les parents.
- **Fermeture automatique** après 30 minutes sans activité. Les notifications continuent, sans citer de message.
- **Photos et vidéos.** Le destinataire ne voit rien avant l'accord. Un fichier refusé est effacé, et la position GPS est retirée.
- **Mots bannis** remplacés par le serveur, avant la livraison du message.
- **Messages supprimés** toujours visibles pour les parents des enfants de la discussion. L'appli le dit dans chaque discussion.
- **IA.** Coupée au départ pour l'enfant. Si un parent l'active, le texte est envoyé à Cloudflare sans ajouter le nom de l'enfant. Les messages des adultes à un enfant sont relus par défaut, et chacun peut couper cette relecture.
- **Lieu des données.** La base est limitée à l'Union européenne.

## Limites connues

- Les messages ne sont **pas chiffrés de bout en bout** : le serveur doit les lire pour les filtrer et les montrer aux parents. La personne qui a accès au compte Cloudflare peut techniquement les lire : il faut protéger ce compte par une double authentification.
- Le filtre attrape beaucoup de variantes, pas toutes. Il aide les parents, il ne les remplace pas.
- Aucun e-mail n'est envoyé. Le code de secours est le seul moyen de retrouver un compte parent.
- Sur iPhone et iPad, les notifications marchent une fois l'appli ajoutée à l'écran d'accueil.
- Avant d'ouvrir l'appli à d'autres familles, se renseigner sur le RGPD : ce sont des données d'enfants.

## Crédits de la voix

Les sons de `public/voix` ont été créés avec [Piper](https://github.com/rhasspy/piper) et sa voix `fr_FR-siwis-medium`, issue de la [base SIWIS](https://datashare.is.ed.ac.uk/handle/10283/2353) (Université d'Édimbourg), sous licence [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Les scripts de `scripts/voix` permettent de les refaire.

## Autrice

Annabelle Megy. Projet personnel, en ligne sur Cloudflare et en test en famille.
