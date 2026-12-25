import { useState } from 'react'
import { appel, poster } from './api.ts'
import { Visage } from './dessins.tsx'
import { Installer } from './Installer.tsx'
import { Notifications } from './Notifications.tsx'
import type { P } from './Parent.tsx'
import { Champ, ChoixVisage, Feuille, Formulaire, Interrupteur, ModeSombre, annoncer, erreur } from './ui.tsx'

/** L'onglet Profil d'un adulte. */
export function Compte({ etat, ...c }: P) {
  const [f, setF] = useState<'' | 'profil' | 'mdp' | 'supprimer'>(''), fermer = () => setF(''), mdp = <Champ nom="mdp" titre="Mot de passe actuel" type="password" autoComplete="current-password" />
  const feuille = f === 'profil' ? <Feuille titre="Mon profil" fermer={fermer}><Formulaire bouton="Enregistrer" envoyer={async (d) => { await appel('PATCH', '/profil', { prenom: d.get('prenom'), avatar: Number(d.get('avatar')) }); await c.rafraichir(); fermer() }}><Champ nom="prenom" titre="Prénom ou surnom affiché" defaultValue={etat.moi.prenom} maxLength={24} /><ChoixVisage valeur={etat.moi.avatar} /></Formulaire></Feuille>
    : f === 'mdp' ? <Feuille titre="Mot de passe" fermer={fermer}><Formulaire bouton="Changer" envoyer={async (d) => { await poster('/mot-de-passe', { mdp: d.get('mdp'), nouveau: d.get('nouveau') }); fermer(); annoncer('Mot de passe changé. Tes autres appareils sont déconnectés.') }}>{mdp}<Champ nom="nouveau" titre="Nouveau mot de passe" type="password" autoComplete="new-password" minLength={10} /></Formulaire></Feuille>
    : f === 'supprimer' ? <Feuille titre="Supprimer mon compte ?" fermer={fermer}><p>Tes messages seront effacés. Les comptes des enfants dont tu es le seul parent seront supprimés aussi, avec tout leur contenu.</p><Formulaire danger bouton="Supprimer pour toujours" envoyer={async (d) => { await poster('/supprimer-compte', { mdp: d.get('mdp') }); c.recharger() }}>{mdp}</Formulaire></Feuille> : null
  return (
    <>
      <section className="sec"><h3>Mon profil</h3><div className="ligne-profil"><Visage n={etat.moi.avatar} taille="g" /><div><b>{etat.moi.prenom}</b><p className="note">{etat.moi.email}</p></div></div><button className="btn pl" onClick={() => setF('profil')}>Prénom et visage</button></section>
      <section className="sec"><h3>Cet appareil</h3><ModeSombre /><Notifications /><div className="colonne"><Installer /><button className="btn pl" onClick={() => location.reload()}>Actualiser Papotine</button></div></section>
      <section className="sec"><h3>Écrire à un enfant</h3><Interrupteur titre="Corriger mes fautes avant l'envoi" aide={etat.ia ? "Pour qu'il n'apprenne pas une erreur, ton message est relu par une IA hébergée par Cloudflare, sans ton nom. Tu choisis ensuite quelle version envoyer." : 'Pas disponible sur ce serveur.'} valeur={etat.ia && etat.moi.corriger} bloque={!etat.ia} changer={(v) => poster('/profil/corriger', { valeur: v }).then(c.rafraichir).catch(erreur)} /></section>
      <section className="sec"><h3>Sécurité</h3><div className="colonne"><button className="btn pl" onClick={() => setF('mdp')}>Changer mon mot de passe</button>
        <button className="btn pl" onClick={() => poster('/deconnexion-partout').then(() => annoncer('Tes autres appareils sont déconnectés.')).catch(erreur)}>Déconnecter mes autres appareils</button></div></section>
      <section className="sec"><h3>Déconnexion</h3><div className="colonne"><button className="btn ok pl" onClick={() => poster('/compte/fermer').then(c.recharger).catch(erreur)}>Me déconnecter</button><p className="note">Tu recevras toujours les notifications sur cet appareil.</p>
        <button className="btn pl" onClick={() => poster('/deconnexion').then(c.recharger).catch(erreur)}>Retirer mon compte de cet appareil</button><button className="btn non pl" onClick={() => setF('supprimer')}>Supprimer mon compte</button></div></section>
      {feuille}
    </>
  )
}
