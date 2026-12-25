# Papotine

A private family messaging app that helps young children learn to read and write in French by chatting with the people they love. It has a child side and a parent side, and every permission is enforced on the server.

*Version française : [README.fr.md](README.fr.md)*

## Features

### For children

- **Reading help:** syllables are underlined, silent letters are greyed out, and each sound plays with a tap.
- **Writing help:** words are split into syllables while the child types, and can be listened to. The whole message can be played before sending, and each syllable lights up as it is spoken.
- **Word suggestions:** "manje" suggests "mange". The child can take it or ignore it.
- **Optional spelling correction:** a corrected version is offered before sending, never forced.
- **Simple sign-in:** three secret pictures, which the child can change.
- **A profile of their own:** a nickname shown only on the child's screen. Everyone else sees the name chosen by the parents.

With every aid turned off, Papotine is a regular messaging app.

### For parents

- Invite, approve, block or remove contacts, switch an adult between relative and parent, and delete any of their child's conversations or messages
- Get their own spelling checked before a child reads the message
- Approve or refuse each photo and video a child wants to send, and each one sent to them
- Read their child's conversations, including edited and deleted messages, and write in them
- Choose masked words (shown as `***`) and alert words: a message containing one, sent or received by the child, is held until a parent approves it
- Catch words split across several messages ("ad" then "dress")
- Limit how many messages can be sent in a row without a reply
- See a history of what was shown or refused, and by which parent
- Link the child's devices, and remove them remotely
- Set a screen time limit, followed by a break: the child sees when they can come back
- Pause or delete a child's account

Private and group chats, editing and deleting your own messages, real-time updates, a typing indicator, push notifications and an unread badge on the app icon are available on both sides. The layout adapts to phones, tablets and desktops.

## Tech stack

| Part | Technology |
| --- | --- |
| Interface | React, TypeScript, Vite, installable web app |
| Server | Cloudflare Workers and one Durable Object |
| Database | SQLite, inside the Durable Object |
| Real time | WebSockets |
| Notifications | Web Push, encrypted for each device |
| Speech | Pre-recorded French words and syllables, played locally; device voice as a fallback |
| AI (optional) | Cloudflare Workers AI |

## Getting started

You need Node.js 22 or later. No Cloudflare account is required to run it locally.

```bash
npm install
npm run cles   # creates local secrets and prints the setup code
npm run dev    # then open http://localhost:8787 in Chrome or Edge
```

1. Create the first parent account with the setup code.
2. In the "Famille" tab, create the child's account.
3. Open a private browsing window, choose "C'est l'appareil d'un enfant", and enter the code shown by "Associer un appareil".

The interface is in French. Locally, AI suggestions are replaced by a small built-in dictionary.

## Tests

```bash
npm test
```

The 43 tests run against the real server with a fresh database. They cover the main features and try to bypass the rules: repeated guesses, access to another family's data, reused invitations, requests from other sites and disguised files.

## Deployment

```bash
npm run en-ligne
```

This logs in to Cloudflare, creates the production secrets, builds and deploys. It prints the setup code for the first parent account. Run it again to publish updates: existing secrets are kept.

You can also deploy without a computer: import this repository in Cloudflare (Workers & Pages), name the Worker `papotine`, leave the build command empty and use `npm run en-ligne` as the deploy command. The setup code appears in the build log of the first deployment. Later pushes to `main` deploy automatically.

Store `.prod.vars` in a password manager, then delete it from your disk. Without the `POIVRE` value, no password will work anymore.

## Project structure

```
src/
  client/              React interface (Enfant.tsx, Parent.tsx)
  partage/             Shared code: syllables, word filter, dictionary
  serveur/
    index.ts           Entry point, rejects requests from other sites
    coeur.ts           Routing, sessions, rate limits, real time
    regles.ts          Every "who can do what" rule
    medias.ts          File checks and GPS removal
    routes/            Accounts, family, conversations
test/                  Security and feature tests
```

The code is written in French. Start with `coeur.ts`, then `regles.ts`.

## Security and privacy

- **No open sign-up.** After the first account, an invitation from a parent is required.
- **Contacts stay under parental control.** Children cannot add or accept anyone. Two children can only chat if both families agree.
- **Linked devices only.** The three pictures work only on a device linked by a parent. Repeated mistakes trigger a growing delay and an alert.
- **Automatic lock.** After 30 minutes without activity, or on sign-out, the app asks for the password or the pictures again. Notifications keep arriving, without any message text.
- **Media.** Recipients see a child's photo or video only after approval, and a child sees one only after their own parent approves it (between a child and their own parents, everything goes straight through). Refused files are deleted, and GPS data is removed.
- **Masked words.** The server masks them before delivery, and again when a message is edited.
- **Deleted messages** disappear for everyone except the parents of the children in the conversation, who can also see earlier versions of edited messages. The app says so in each conversation.
- **Notifications** never contain message text.
- **AI is off by default for children.** If a parent enables it, the text the child types is sent to Cloudflare Workers AI. The child's name is not added to the request.
- **Adults' messages to a child are proofread by the same AI by default**, so the child does not learn a mistake. Each adult can turn it off in their profile.
- **Data location.** The database is restricted to the European Union.

### Known limits

- Messages are **not end-to-end encrypted**: the server must read them to filter them and show them to parents. Whoever controls the Cloudflare account could technically access them.
- The word filter catches many variants, not all of them.
- No emails are sent. The recovery code is the only way to regain access to a parent account.
- On iPhone and iPad, notifications require adding the app to the Home Screen.

## Voice credits

The recordings in `public/voix` were generated with [Piper](https://github.com/rhasspy/piper) and its `fr_FR-siwis-medium` voice, trained on the [SIWIS French Speech Synthesis Database](https://datashare.is.ed.ac.uk/handle/10283/2353) (University of Edinburgh), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The scripts in `scripts/voix` rebuild them.

## Status

Personal project, deployed on Cloudflare and in family testing.

## Author

Annabelle Megy
