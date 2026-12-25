/** La base (SQLite). Aucun mot de passe, code ou jeton n'y est lisible : seulement des empreintes. */
export const SCHEMA = [
  `CREATE TABLE personnes (id TEXT PRIMARY KEY, genre TEXT NOT NULL CHECK (genre IN ('adulte','enfant')), prenom TEXT NOT NULL, avatar INTEGER NOT NULL DEFAULT 0, etat TEXT NOT NULL DEFAULT 'actif' CHECK (etat IN ('actif','pause')), cree INTEGER NOT NULL)`,
  `CREATE TABLE identifiants (personne_id TEXT PRIMARY KEY REFERENCES personnes(id) ON DELETE CASCADE, email TEXT NOT NULL UNIQUE, mdp TEXT NOT NULL, secours TEXT NOT NULL)`,
  `CREATE TABLE enfants (personne_id TEXT PRIMARY KEY REFERENCES personnes(id) ON DELETE CASCADE, images TEXT NOT NULL, code_parent TEXT NOT NULL, aides TEXT NOT NULL)`,
  `CREATE TABLE responsables (enfant_id TEXT NOT NULL REFERENCES personnes(id) ON DELETE CASCADE, adulte_id TEXT NOT NULL REFERENCES personnes(id) ON DELETE CASCADE, principal INTEGER NOT NULL DEFAULT 0, etat TEXT NOT NULL CHECK (etat IN ('ok','attente')), PRIMARY KEY (enfant_id, adulte_id))`,
  // Une ligne = la décision du parent de CET enfant. Entre deux enfants, il faut donc deux lignes « ok ».
  `CREATE TABLE contacts (enfant_id TEXT NOT NULL REFERENCES personnes(id) ON DELETE CASCADE, autre_id TEXT NOT NULL REFERENCES personnes(id) ON DELETE CASCADE, etat TEXT NOT NULL CHECK (etat IN ('ok','attente','bloque')), PRIMARY KEY (enfant_id, autre_id))`,
  `CREATE TABLE invitations (jeton TEXT PRIMARY KEY, enfant_id TEXT NOT NULL REFERENCES personnes(id) ON DELETE CASCADE, type TEXT NOT NULL CHECK (type IN ('proche','parent','enfant')), par TEXT NOT NULL REFERENCES personnes(id) ON DELETE CASCADE, expire INTEGER NOT NULL)`,
  `CREATE TABLE sessions (jeton TEXT PRIMARY KEY, sid TEXT NOT NULL UNIQUE, genre TEXT NOT NULL CHECK (genre IN ('adulte','appareil')), personne_id TEXT NOT NULL REFERENCES personnes(id) ON DELETE CASCADE, libelle TEXT NOT NULL, vu INTEGER NOT NULL, expire INTEGER NOT NULL, ouvert_jusqua INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE associations (code TEXT PRIMARY KEY, enfant_id TEXT NOT NULL REFERENCES personnes(id) ON DELETE CASCADE, expire INTEGER NOT NULL)`,
  `CREATE TABLE tentatives (cle TEXT PRIMARY KEY, nb INTEGER NOT NULL, attendre INTEGER NOT NULL, maj INTEGER NOT NULL)`,
  `CREATE TABLE conversations (id TEXT PRIMARY KEY, type TEXT NOT NULL CHECK (type IN ('prive','groupe')), nom TEXT NOT NULL DEFAULT '', cree INTEGER NOT NULL)`,
  `CREATE TABLE membres (conv_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE, personne_id TEXT NOT NULL REFERENCES personnes(id) ON DELETE CASCADE, lu INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (conv_id, personne_id))`,
  `CREATE TABLE medias (id TEXT PRIMARY KEY, genre TEXT NOT NULL, mime TEXT NOT NULL, taille INTEGER NOT NULL)`,
  `CREATE TABLE medias_blocs (media_id TEXT NOT NULL REFERENCES medias(id) ON DELETE CASCADE, n INTEGER NOT NULL, octets BLOB NOT NULL, PRIMARY KEY (media_id, n))`,
  `CREATE TABLE messages (id INTEGER PRIMARY KEY AUTOINCREMENT, conv_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE, auteur TEXT NOT NULL REFERENCES personnes(id) ON DELETE CASCADE, texte TEXT NOT NULL, masque TEXT NOT NULL, media_id TEXT, etat TEXT NOT NULL CHECK (etat IN ('ok','attente','refuse')), exclus TEXT NOT NULL DEFAULT '[]', cree INTEGER NOT NULL)`,
  `CREATE INDEX messages_conv ON messages (conv_id, id)`,
  `CREATE INDEX messages_attente ON messages (etat) WHERE etat = 'attente'`,
  `CREATE TABLE mots (enfant_id TEXT NOT NULL REFERENCES personnes(id) ON DELETE CASCADE, liste TEXT NOT NULL CHECK (liste IN ('bannis','alertes')), rang INTEGER NOT NULL, mot TEXT NOT NULL, PRIMARY KEY (enfant_id, liste, rang))`,
  `CREATE TABLE alertes (id TEXT PRIMARY KEY, enfant_id TEXT NOT NULL REFERENCES personnes(id) ON DELETE CASCADE, genre TEXT NOT NULL, auteur TEXT, conv_id TEXT, texte TEXT NOT NULL, mots TEXT NOT NULL, cree INTEGER NOT NULL, lu INTEGER NOT NULL DEFAULT 0)`,
  `CREATE INDEX alertes_enfant ON alertes (enfant_id, cree)`,
  `CREATE TABLE abonnements (point TEXT PRIMARY KEY, sid TEXT NOT NULL REFERENCES sessions(sid) ON DELETE CASCADE, personne_id TEXT NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL)`
]

/** Ajouté après la mise en ligne : appliqué une seule fois, sur une base neuve comme sur une base déjà remplie.
    Le pseudo n'est montré qu'à l'enfant lui-même. Un message supprimé ou modifié garde son contenu d'origine, pour les parents seulement. */
export const HISTORIQUE = [
  `ALTER TABLE messages ADD COLUMN modifie INTEGER`,
  `ALTER TABLE messages ADD COLUMN supprime INTEGER`,
  `ALTER TABLE enfants ADD COLUMN pseudo TEXT NOT NULL DEFAULT ''`,
  `CREATE TABLE versions (id INTEGER PRIMARY KEY AUTOINCREMENT, message_id INTEGER NOT NULL REFERENCES messages(id) ON DELETE CASCADE ON UPDATE CASCADE, texte TEXT NOT NULL, masque TEXT NOT NULL, cree INTEGER NOT NULL)`,
  `CREATE INDEX versions_message ON versions (message_id)`
]

/** Une photo reçue attend l'accord d'un parent de CHAQUE enfant : une ligne tant qu'il n'a pas dit oui. Pas de ligne : l'enfant la voit. */
export const ACCORDS = [
  `CREATE TABLE accords (message_id INTEGER NOT NULL REFERENCES messages(id) ON DELETE CASCADE ON UPDATE CASCADE, enfant_id TEXT NOT NULL REFERENCES personnes(id) ON DELETE CASCADE, etat TEXT NOT NULL DEFAULT 'attente' CHECK (etat IN ('attente','non')), PRIMARY KEY (message_id, enfant_id))`,
  `CREATE INDEX accords_enfant ON accords (enfant_id, etat)`,
  // Relire l'orthographe d'un adulte avant qu'un enfant lise son message
  `ALTER TABLE identifiants ADD COLUMN corriger INTEGER NOT NULL DEFAULT 1`,
  // Discussion supprimée par un adulte, pour lui seul : ce qui précède `efface` ne s'affiche plus chez lui
  `ALTER TABLE membres ADD COLUMN efface INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE membres ADD COLUMN cachee INTEGER NOT NULL DEFAULT 0`,
  // Temps d'écran. limite et pause en minutes (pause 0 : jusqu'au lendemain matin), le reste en millisecondes
  `CREATE TABLE ecran (enfant_id TEXT PRIMARY KEY REFERENCES personnes(id) ON DELETE CASCADE, limite INTEGER NOT NULL DEFAULT 0, pause INTEGER NOT NULL DEFAULT 0, utilise INTEGER NOT NULL DEFAULT 0, dernier INTEGER NOT NULL DEFAULT 0, jusqua INTEGER NOT NULL DEFAULT 0, averti INTEGER NOT NULL DEFAULT 0)`
]

/** Qui a dit oui ou non, et quand. Le lien entre une alerte et son message évite de l'afficher deux fois. */
export const DECISIONS = [
  `CREATE TABLE decisions (id INTEGER PRIMARY KEY AUTOINCREMENT, message_id INTEGER NOT NULL REFERENCES messages(id) ON DELETE CASCADE ON UPDATE CASCADE, enfant_id TEXT NOT NULL REFERENCES personnes(id) ON DELETE CASCADE, adulte_id TEXT NOT NULL, prenom TEXT NOT NULL, oui INTEGER NOT NULL, quoi TEXT NOT NULL, texte TEXT, cree INTEGER NOT NULL)`,
  `CREATE INDEX decisions_enfant ON decisions (enfant_id, id)`,
  `CREATE INDEX decisions_message ON decisions (message_id)`,
  `ALTER TABLE alertes ADD COLUMN message_id INTEGER REFERENCES messages(id) ON DELETE SET NULL ON UPDATE CASCADE`,
  // Mot découpé : ses morceaux portent le même `lien` (l'id de celui qui le complète) tant qu'un parent n'a pas décidé
  `ALTER TABLE messages ADD COLUMN lien INTEGER`,
  `ALTER TABLE messages ADD COLUMN recolle TEXT`,
  // Combien de messages à la suite sans réponse (0 : sans limite)
  `ALTER TABLE enfants ADD COLUMN suite INTEGER NOT NULL DEFAULT 0`
]
