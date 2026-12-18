import type { FormEvent } from 'react'
import { ROUTE_MENTION_INFORMATION } from '../../../shared/config/routesPubliques.ts'
import { Icone } from '../../../shared/ui/Icone.tsx'
import { LogoIut } from '../../../shared/ui/LogoIut.tsx'
import { useConnexion } from '../application/useConnexion.ts'
import type { Profil } from '../domain/profil.ts'
import { LIBELLES_E1 } from './libellesConnexion.ts'
import './connexion.css'

const ID_IDENTIFIANT = 'e1-identifiant'
const ID_MOT_DE_PASSE = 'e1-mot-de-passe'
const ID_MESSAGE = 'e1-message'

interface EcranConnexionProps {
  /** Connexion réussie, ou session déjà ouverte : `app` choisit l'écran d'arrivée selon le rôle. */
  onConnecte: (profil: Profil) => void
}

/** E1 « Connexion » (UC1) : enseignant et administrateur. */
export function EcranConnexion({ onConnecte }: EcranConnexionProps) {
  const {
    identifiant, motDePasse, envoi, message, peutSeConnecter, saisirIdentifiant, saisirMotDePasse, seConnecter,
  } = useConnexion(onConnecte)

  const envoyer = (evenement: FormEvent<HTMLFormElement>) => {
    evenement.preventDefault()
    void seConnecter()
  }

  return (
    <div className="connexion">
      <div className="connexion-accroche">
        <LogoIut />
        <div className="connexion-accroche-texte">
          <p className="connexion-slogan">{LIBELLES_E1.slogan}</p>
          <p>{LIBELLES_E1.accroche}</p>
        </div>
        <div className="connexion-touches" aria-hidden="true">
          {['A', 'B', 'C', 'D'].map((lettre) => <span key={lettre}>{lettre}</span>)}
        </div>
      </div>

      <main className="connexion-principal">
        {/* method="post" : même sans JavaScript, le mot de passe ne part jamais dans l'adresse. */}
        <form className="connexion-carte" method="post" noValidate onSubmit={envoyer} aria-busy={envoi}>
          <h1>{LIBELLES_E1.titre}</h1>

          <div className="connexion-champ">
            <label htmlFor={ID_IDENTIFIANT}>{LIBELLES_E1.identifiant}</label>
            <input
              id={ID_IDENTIFIANT}
              name="identifiant"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              required
              value={identifiant}
              aria-describedby={message === null ? undefined : ID_MESSAGE}
              onChange={(e) => saisirIdentifiant(e.target.value)}
            />
          </div>

          <div className="connexion-champ">
            <label htmlFor={ID_MOT_DE_PASSE}>{LIBELLES_E1.motDePasse}</label>
            <input
              id={ID_MOT_DE_PASSE}
              name="motDePasse"
              type="password"
              autoComplete="current-password"
              required
              value={motDePasse}
              aria-describedby={message === null ? undefined : ID_MESSAGE}
              onChange={(e) => saisirMotDePasse(e.target.value)}
            />
          </div>

          {/* E1-4 : zone toujours présente, pour que le message soit annoncé dès qu'il apparaît. */}
          <div role="alert">
            {message !== null && (
              <p id={ID_MESSAGE} className="connexion-erreur">
                <Icone nom="croix" /> {message}
              </p>
            )}
          </div>

          <button type="submit" className="connexion-bouton" disabled={!peutSeConnecter}>
            {LIBELLES_E1.seConnecter} <Icone nom="ouvrir" />
          </button>

          <p className="connexion-note">{LIBELLES_E1.note}</p>
          <p className="connexion-note">
            {LIBELLES_E1.mentionDebut}
            <a href={ROUTE_MENTION_INFORMATION} target="_blank" rel="noopener noreferrer">{LIBELLES_E1.mentionLien}</a>.
          </p>
        </form>
      </main>
    </div>
  )
}
