import { PopIn, ZonePopIns } from '../../../shared/ui/PopIn.tsx'
import { useCompte } from '../application/useCompte.ts'
import { nomAffiche } from '../domain/profil.ts'

/** En-tête des écrans enseignant : nom (lecture seule) et déconnexion. */
export function CompteConnecte({ onDeconnecte }: { onDeconnecte: () => void }) {
  const { profil, echec, fermerEchec, seDeconnecter } = useCompte(onDeconnecte)
  return (
    <div className="boutons">
      {profil !== null && (
        <span className="nom-utilisateur" title={`${profil.prenom} ${profil.nom}`}>
          {profil.role === 'ADMINISTRATEUR' && 'Administrateur · '}{nomAffiche(profil)}
        </span>
      )}
      <button type="button" className="bouton bouton-secondaire" onClick={() => void seDeconnecter()}>
        Se déconnecter
      </button>
      {/* Pop-in hors du flux : le message ne décale plus l'en-tête (QUIZZARD-64). */}
      {echec && (
        <ZonePopIns>
          <PopIn ton="erreur" onFermer={fermerEchec}><p>La déconnexion a échoué, réessayez.</p></PopIn>
        </ZonePopIns>
      )}
    </div>
  )
}
