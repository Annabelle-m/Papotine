# Papotine

A private family messaging app that helps young children learn to read and write in French by chatting with the people they love. Parents decide who can talk to their child, and every rule is enforced on the server.

**English** · [Français](README.fr.md)

| The child writes | The child's home screen | The parent decides |
| :---: | :---: | :---: |
| <img src="docs/enfant-ecrire.png" width="250" alt="Conversation with coloured syllables, a button to listen, and the suggestion mange for the misspelt word manje"> | <img src="docs/enfant-accueil.png" width="250" alt="List of the child's conversations, with a large face for each person"> | <img src="docs/parent-alertes.png" width="250" alt="Alerts page where a parent confirms a contact and approves or refuses messages and photos"> |

*The people shown are fictional. The interface is in French.*

## Contents

[Features](#features) · [Who can do what](#who-can-do-what) · [Tech stack](#tech-stack) · [Getting started](#getting-started) · [Tests](#tests) · [Deployment](#deployment) · [Architecture](#architecture) · [Security and privacy](#security-and-privacy) · [Known limits](#known-limits)

## Features

### For children

- **Reading help:** syllables are underlined, silent letters are greyed out, and each sound plays with a tap.
- **Writing help:** words are split into syllables while the child types. The whole message can be played before sending, and each syllable lights up as it is spoken.
- **Word suggestions:** "manje" suggests "mange". The child can take it or ignore it.
- **Simple sign-in:** three secret pictures instead of a password. The child can change them.
- **A nickname of their own**, shown only on the child's screen.

With every aid turned off, Papotine is a regular messaging app.

### For parents

- **Contacts:** invite, confirm, block or remove people, and choose who is a parent or a relative.
- **Approvals:** approve or refuse photos, videos and messages containing an alert word. A history keeps each decision and the name of the parent who made it.
- **Words:** choose masked words (shown as `***`) and alert words, even when they are disguised ("m3rde") or split across several messages ("ad" then "dresse").
- **Limits:** set a screen time followed by a break, and a maximum number of messages in a row without a reply.
- **Oversight:** read the child's conversations, including edited and deleted messages, and remove a message or a conversation.
- **Devices:** link the child's tablet, or remove it remotely.

### For everyone

- Private and group chats, photos and videos
- Editing and deleting your own messages
- Real-time updates, typing indicator, push notifications and unread badge
- Light and dark modes, on phones, tablets and computers
- Spelling correction for adults, so the child does not learn a mistake

## Who can do what

| | Child | Relative | Parent |
| --- | :---: | :---: | :---: |
| Chat with approved people | ✅ | ✅ | ✅ |
| Edit or delete their own messages | ✅ | ✅ | ✅ |
| Add someone to the child's contacts | ❌ | ❌ | ✅ |
| Change someone's status (parent or relative) | ❌ | ❌ | ✅ |
| Approve a photo, a video or an alert word | ❌ | ❌ | ✅ |
| Read the child's other conversations | ❌ | ❌ | ✅ |

Between a child and their own parents, nothing needs approval.

## Tech stack

| Part | Technology |
| --- | --- |
| Interface | React, TypeScript, Vite, installable web app |
| Server | Cloudflare Workers and one Durable Object |
| Database | SQLite, inside the Durable Object |
| Real time | WebSockets |
| Notifications | Web Push, encrypted for each device |
| Speech | Pre-recorded French words and syllables, with the device voice as a fallback |
| AI | Cloudflare Workers AI: optional for children, on by default for adults' spelling |

## Getting started

You need Node.js 22 or later. No Cloudflare account is required to run it locally.

```bash
git clone https://github.com/Annabelle-m/Papotine.git
cd Papotine
npm install
npm run cles   # creates local secrets and prints the setup code
npm run dev    # then open http://localhost:8787 in Chrome or Edge
```

1. Create the first parent account with the setup code.
2. In the "Famille" tab, create the child's account.
3. Open a private browsing window, choose "C'est l'appareil d'un enfant", and enter the code shown by "Associer un appareil".

Locally, AI suggestions are replaced by a small built-in dictionary.

## Tests

```bash
npm test
```

The 43 tests run against the real server with a fresh database. They cover the main features and try to bypass the rules: repeated guesses, access to another family's data, reused invitations, requests from other sites and disguised files.

## Deployment

```bash
npm run en-ligne
```

This logs in to Cloudflare, creates the production secrets, builds and deploys. It prints the setup code for the first parent account: create that account right away. Run it again to publish updates; existing secrets are kept.

**Without a computer:** import this repository in Cloudflare (Workers & Pages), name the Worker `papotine`, leave the build command empty and use `npm run en-ligne` as the deploy command. The setup code appears in the build log of the first deployment. Later pushes to `main` deploy automatically.

> **Keep your secrets.** Store `.prod.vars` in a password manager, then delete it from your disk. Without the `POIVRE` value, no password will work anymore.

## Architecture

```
Browser (React) ── /api ── index.ts ── coeur.ts ── regles.ts ── SQLite
                              │            │
                       same site only      ├─ real time (WebSocket)
                                           ├─ push notifications
                                           └─ AI
```

Everything lives in a single Durable Object: database, rules and real time in one place.

| File | Role |
| --- | --- |
| `src/serveur/coeur.ts` | Routing, sessions, rate limits, real time. **Start here.** |
| `src/serveur/regles.ts` | Every "who can do what" rule |
| `src/serveur/routes/` | Actions: accounts, family, conversations |
| `src/serveur/schema.ts` | Database tables and their updates |
| `src/serveur/medias.ts` | File checks and GPS removal |
| `src/partage/lecture.js` | Syllables, silent letters, sounds |
| `src/partage/mots.ts` | Masked words, alert words, split words |
| `src/client/` | Interface. `Enfant.tsx` and `Parent.tsx` are the two sides |
| `test/` | Security and feature tests |

The code is written in French.

## Security and privacy

- **No open sign-up.** After the first account, an invitation from a parent is required. Two children can only chat if both families agree.
- **Linked devices only.** The three pictures work only on a device linked by a parent. Repeated mistakes trigger a growing delay and an alert.
- **Automatic lock** after 30 minutes without activity. Notifications keep arriving, without any message text.
- **Media.** The recipient sees nothing before approval. Refused files are deleted, and GPS data is removed.
- **Masked words** are replaced on the server, before the message is delivered.
- **Deleted messages** remain visible to the parents of the children in the conversation. The app says so in each conversation.
- **AI.** It is off by default for children. When a parent enables it, the text is sent to Cloudflare without adding the child's name. Adults' messages to a child are proofread by default, and each adult can turn this off.
- **Data location.** The database is restricted to the European Union.

## Known limits

- Messages are **not end-to-end encrypted**: the server must read them to filter them and show them to parents. Whoever controls the Cloudflare account could technically access them, so protect it with two-factor authentication.
- The word filter catches many variants, not all of them. It helps parents, it does not replace them.
- No emails are sent. The recovery code is the only way to regain access to a parent account.
- On iPhone and iPad, notifications require adding the app to the Home Screen.
- Look into the GDPR before opening the app to other families: it handles children's data.

## Voice credits

The recordings in `public/voix` were generated with [Piper](https://github.com/rhasspy/piper) and its `fr_FR-siwis-medium` voice, trained on the [SIWIS French Speech Synthesis Database](https://datashare.is.ed.ac.uk/handle/10283/2353) (University of Edinburgh), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The scripts in `scripts/voix` rebuild them.

## Author

Annabelle Megy. Personal project, deployed on Cloudflare and in family testing.
