import { useState } from 'react'
import { appel, poster } from './api.ts'
import { Installer } from './Installer.tsx'
import { Notifications } from './Notifications.tsx'
import type { P } from './Parent.tsx'
import { Champ, ChoixVisage, Feuille, Formulaire, annoncer, erreur } from './ui.tsx'

export function Compte({ etat, fermer, ...c }: P & { fermer: () => void }) {
  const [f, setF] = useState<'' | 'profil' | 'mdp' | 'supprimer'>(''), mdp = <Champ nom="mdp" titre="Mot de passe actuel" type="password" autoComplete="current-password" />
  if (f === 'profil') return <Feuille titre="Mon profil" fermer={fermer}><Formulaire bouton="Enregistrer" envoyer={async (d) => { await appel('PATCH', '/profil', { prenom: d.get('prenom'), avatar: Number(d.get('avatar')) }); await c.rafraichir(); fermer() }}><Champ nom="prenom" titre="Prénom ou surnom affiché" defaultValue={etat.moi.prenom} maxLength={24} /><ChoixVisage valeur={etat.moi.avatar} /></Formulaire></Feuille>
  if (f === 'mdp') return <Feuille titre="Mot de passe" fermer={fermer}><Formulaire bouton="Changer" envoyer={async (d) => { await poster('/mot-de-passe', { mdp: d.get('mdp'), nouveau: d.get('nouveau') }); fermer(); annoncer('Mot de passe changé. Tes autres appareils sont déconnectés.') }}>{mdp}<Champ nom="nouveau" titre="Nouveau mot de passe" type="password" autoComplete="new-password" minLength={10} /></Formulaire></Feuille>
  if (f === 'supprimer') return <Feuille titre="Supprimer mon compte ?" fermer={fermer}><p>Tes messages seront effacés. Les comptes des enfants dont tu es le seul parent seront supprimés aussi, avec tout leur contenu.</p><Formulaire danger bouton="Supprimer pour toujours" envoyer={async (d) => { await poster('/supprimer-compte', { mdp: d.get('mdp') }); c.recharger() }}>{mdp}</Formulaire></Feuille>
  return (
    <Feuille titre={etat.moi.prenom} fermer={fermer}><p className="note">{etat.moi.email}</p><Notifications /><Installer />
      <button className="btn pl" onClick={() => setF('profil')}>Prénom et visage</button><button className="btn pl" onClick={() => setF('mdp')}>Changer mon mot de passe</button>
      <button className="btn pl" onClick={() => poster('/deconnexion-partout').then(() => annoncer('Tes autres appareils sont déconnectés.')).catch(erreur)}>Déconnecter mes autres appareils</button>
      <button className="btn pl" onClick={() => poster('/compte/fermer').then(c.recharger).catch(erreur)}>Me déconnecter</button><p className="note">Tu recevras toujours les notifications sur cet appareil.</p>
      <button className="btn pl" onClick={() => poster('/deconnexion').then(c.recharger).catch(erreur)}>Retirer mon compte de cet appareil</button><button className="btn non pl" onClick={() => setF('supprimer')}>Supprimer mon compte</button></Feuille>
  )
}
