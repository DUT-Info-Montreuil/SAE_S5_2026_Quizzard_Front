import { useLocation, useNavigate, useParams } from 'react-router'
import { consulterClassement, listerMesClassements } from '../features/classement/api/mesClassementsApi.ts'
import { MESSAGES_MODIFICATION } from '../features/classement/domain/modificationClassement.ts'
import { lireResultats, listerSeances } from '../features/resultat/api/resultatApi.ts'
import type { ApiResultatsClassement } from '../features/resultat/application/useResultatsClassement.ts'
import { EcranResultatsClassement } from '../features/resultat/presentation/EcranResultatsClassement.tsx'
import { identifiantValide } from './identifiantRoute.ts'

// Le classement vient de la feature `classement`, que `resultat` ne connaît pas (CLAUDE.md, règle 1).
const API: ApiResultatsClassement = {
  lireClassement: consulterClassement,
  listerClassements: listerMesClassements,
  listerSeances,
  lireResultats,
}

/** `/classements/:idClassement/resultats` : E10Bis « Résultats d'un classement » (QUIZZARD-223), ouvert depuis E4. */
export function RouteResultatsClassement() {
  const { idClassement = '' } = useParams()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const id = identifiantValide(idClassement)

  if (id === null) {
    return (
      <main className="ecran-resultats">
        <p className="resultats-erreur" role="alert">{MESSAGES_MODIFICATION.classementIntrouvable}</p>
      </main>
    )
  }
  return (
    <EcranResultatsClassement
      // `key` : un autre classement repart d'un état neuf.
      key={id}
      idClassement={id}
      api={API}
      onChoisir={(autre) => navigate(`/classements/${autre}/resultats`)}
      onNonConnecte={() => navigate(`/connexion?retour=${encodeURIComponent(pathname)}`)}
    />
  )
}
