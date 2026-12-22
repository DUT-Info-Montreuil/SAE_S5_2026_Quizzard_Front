import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { lireCours } from '../features/cours/api/coursApi.ts'
import { MESSAGE_COURS_INTROUVABLE } from '../features/resultat/domain/erreursResultat.ts'
import { EcranResultats } from '../features/resultat/presentation/EcranResultats.tsx'
import { EcranSeances } from '../features/resultat/presentation/EcranSeances.tsx'
import { identifiantValide } from './identifiantRoute.ts'

/**
 * Titre et état du cours, pour l'en-tête de E10 : `resultat` n'importe rien de `cours`, l'assemblage les lui donne (plan
 * UC17, D2). Facultatif : si la lecture échoue (cours illisible, panne), l'écran s'ouvre avec le seul titre « Résultats ».
 * La réponse est rattachée au cours demandé : celle d'un autre cours est ignorée.
 */
function useCoursFacultatif(idCours: number | null) {
  const [reponse, setReponse] = useState<{ idCours: number, titre: string, archive: boolean } | null>(null)
  useEffect(() => {
    if (idCours === null) return
    const annulation = new AbortController()
    lireCours(idCours, annulation.signal).then(
      (cours) => {
        if (!annulation.signal.aborted) setReponse({ idCours, titre: cours.titre, archive: cours.archive })
      },
      () => undefined,
    )
    return () => annulation.abort()
  }, [idCours])
  return reponse?.idCours === idCours ? reponse : null
}

/**
 * `/cours/:idCours/resultats` : liste des séances du cours (QUIZZARD-191), ouverte par le bouton « Résultats » de E2 ; avec
 * `?seance={idSession}`, E10 « Résultats de la séance » (UC17). Chargés en `lazy` comme E3 et E5. L'adresse ne porte jamais
 * d'identité d'étudiant. Un 401 mène à l'écran de connexion avec le retour. Identifiant non entier : « Cours
 * introuvable. », sans appel au back.
 */
export function RouteResultats() {
  const { idCours = '' } = useParams()
  const [recherche] = useSearchParams()
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  const id = identifiantValide(idCours)
  const cours = useCoursFacultatif(id)

  if (id === null) {
    return (
      <main className="ecran-resultats">
        <p className="resultats-erreur" role="alert">{MESSAGE_COURS_INTROUVABLE}</p>
      </main>
    )
  }

  const nonConnecte = () => navigate(`/connexion?retour=${encodeURIComponent(pathname + search)}`)
  const idSeance = identifiantValide(recherche.get('seance'))
  if (idSeance === null) {
    return (
      <EcranSeances key={id} idCours={id} titreCours={cours?.titre ?? null} archive={cours?.archive ?? false} onNonConnecte={nonConnecte} />
    )
  }

  return (
    <EcranResultats
      // `key` : un autre cours repart d'un état neuf (filtres, séance choisie).
      key={id}
      idCours={id}
      titreCours={cours?.titre ?? null}
      archive={cours?.archive ?? false}
      idSeanceInitiale={idSeance}
      onNonConnecte={nonConnecte}
      // E11 « Correction des réponses libres » (UC16) : `resultat` ne connaît pas les routes de l'application.
      onCorriger={(idSession, idQuestion) => navigate(`/cours/${id}/resultats/${idSession}/corrections/${idQuestion}`)}
    />
  )
}
