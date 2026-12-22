import { Link } from 'react-router'
import { Icone } from '../../../shared/ui/Icone.tsx'
import { listerSeances } from '../api/resultatApi.ts'
import { useListeSeances } from '../application/useListeSeances.ts'
import { anneeDeLaDate, formaterDateLongue, formaterHeure } from '../domain/formats.ts'
import { BlocErreur } from './BlocErreur.tsx'
import { EnteteResultats } from './EnteteResultats.tsx'
import { LIBELLES_RESULTATS as L } from './libellesResultats.ts'
import './resultats.css'

interface Props {
  idCours: number
  /** Titre et état du cours, lus par `app` : `resultat` n'importe rien de `cours`. */
  titreCours?: string | null
  archive?: boolean
  /** 401 : retour à l'écran de connexion. */
  onNonConnecte: () => void
  /** Fausse route pour les tests ; doit être stable. */
  lister?: typeof listerSeances
}

/**
 * Séances terminées d'un cours, entre « Mes cours » (E2) et E10 (QUIZZARD-191) : date, quiz, noté ou non, nombre de
 * participants, de la plus récente à la plus ancienne. Affichée même avec une seule séance ; un clic ouvre E10 sur la
 * séance (`?seance={idSession}`).
 */
export function EcranSeances({ idCours, titreCours = null, archive = false, onNonConnecte, lister = listerSeances }: Props) {
  const { liste, recharger } = useListeSeances(idCours, lister, onNonConnecte)
  const seances = liste.phase === 'PRETE' ? liste.seances : []
  const anneeReference = seances.length > 0 ? anneeDeLaDate(seances[0].dateCloture) : 0

  return (
    <div className="ecran-resultats">
      <EnteteResultats titreCours={titreCours} archive={archive} retour={{ vers: '/cours', libelle: L.retourCours }} />
      <main className="resultats-corps">
        <h2 className="seances-titre">{L.seancesTitre}</h2>
        {liste.phase === 'CHARGEMENT' && <p role="status">{L.chargementSeances}</p>}
        {liste.phase === 'ERREUR' && <BlocErreur erreur={liste.erreur} onReessayer={recharger} />}
        {liste.phase === 'PRETE' && seances.length === 0 && <p className="resultats-vide">{L.aucuneSeance}</p>}
        {seances.length > 0 && (
          <ul className="seances-liste">
            {seances.map((s) => {
              const annee = anneeDeLaDate(s.dateCloture)
              return (
                <li key={s.idSession}>
                  <Link className="seances-element" to={`/cours/${idCours}/resultats?seance=${s.idSession}`}>
                    <span className="seances-date">
                      <strong>{formaterDateLongue(s.dateCloture)}{annee !== anneeReference && ` ${annee}`}</strong>{' '}
                      <span className="seances-detail">{formaterHeure(s.dateCloture)}</span>
                    </span>{' '}
                    <span className="seances-quiz">{s.titreQuiz}</span>{' '}
                    <span className="seances-mode" data-note={s.estNote}>{s.estNote ? L.quizNote : L.quizNonNote}</span>{' '}
                    <span className="seances-detail">{L.nbParticipants(s.nbParticipants)}</span>
                    <Icone nom="ouvrir" />
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </main>
    </div>
  )
}
