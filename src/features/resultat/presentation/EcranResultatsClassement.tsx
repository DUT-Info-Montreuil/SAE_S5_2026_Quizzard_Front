import { useState } from 'react'
import { Link } from 'react-router'
import { Icone } from '../../../shared/ui/Icone.tsx'
import { LogoIut } from '../../../shared/ui/LogoIut.tsx'
import { useResultatsClassement } from '../application/useResultatsClassement.ts'
import type { ApiResultatsClassement } from '../application/useResultatsClassement.ts'
import { formaterScore } from '../domain/formats.ts'
import { filtrerParticipants } from '../domain/resultat.ts'
import { quizSansSeance } from '../domain/resultatsClassement.ts'
import type { ClassementResultats } from '../domain/resultatsClassement.ts'
import { BlocErreur } from './BlocErreur.tsx'
import { LIBELLES_RESULTATS as L } from './libellesResultats.ts'
import './resultats.css'
import { TableauParticipantsClassement } from './TableauParticipantsClassement.tsx'
import { TableauSeances } from './TableauSeances.tsx'

interface Props {
  idClassement: number
  /** Doit être stable (identité inchangée). */
  api: ApiResultatsClassement
  /** 401 : retour à l'écran de connexion. */
  onNonConnecte: () => void
  /** Autre classement choisi dans l'en-tête. */
  onChoisir: (idClassement: number) => void
}

/** Cartes de synthèse : valeurs du serveur seulement ; le meilleur score est le total de la première ligne. */
function Cartes({ classement, nbSeances }: { classement: ClassementResultats, nbSeances: number | null }) {
  const cartes = [
    { titre: L.participants, valeur: classement.nombreParticipants },
    { titre: L.quizRelies, valeur: classement.nbQuiz },
    ...(nbSeances === null ? [] : [{ titre: L.seancesJouees, valeur: nbSeances }]),
    ...(classement.lignes.length === 0 ? [] : [{ titre: L.meilleurScore, valeur: classement.lignes[0].scoreTotal }]),
  ]
  return (
    <dl className="cartes-synthese" aria-label={L.syntheseClassement}>
      {cartes.map((c) => (
        <div key={c.titre} className="carte-synthese">
          <dt>{c.titre}</dt>
          <dd>{formaterScore(c.valeur)}</dd>
        </div>
      ))}
    </dl>
  )
}

/**
 * E10Bis « Résultats d'un classement » (QUIZZARD-223), sur le modèle de E10 (maquette, figure 38) : en-tête avec
 * « Étudiant… » et le choix du classement, titre et résumé, cartes, une ligne par séance au lieu d'une ligne par question,
 * tableau des participants, qui ouvre les points d'un étudiant par séance et par question (QUIZZARD-225). Pseudonymes
 * seulement : la route du classement ne donne aucune identité.
 */
export function EcranResultatsClassement({ idClassement, api, onNonConnecte, onChoisir }: Props) {
  const r = useResultatsClassement(idClassement, api, onNonConnecte)
  const [etudiant, setEtudiant] = useState('')
  const classement = r.classement.phase === 'PRETE' ? r.classement.donnees : null
  const seances = r.seances.phase === 'PRETE' ? r.seances.donnees : null
  const sansSeance = classement === null || seances === null ? [] : quizSansSeance(classement.quiz, seances)

  return (
    <div className="ecran-resultats">
      <header className="resultats-entete">
        <LogoIut />
        <Link className="resultats-retour" to="/classements"><Icone nom="retour" /> {L.retourClassements}</Link>
        <h1 className="resultats-titre-page">{L.resultatsClassement}</h1>
        {classement !== null && (
          <form className="resultats-filtres" role="search" onSubmit={(evenement) => evenement.preventDefault()}>
            <label>
              <span className="visuellement-cache">{L.filtreEtudiant}</span>
              <input
                type="search"
                value={etudiant}
                placeholder={L.etudiantPlaceholder}
                autoComplete="off"
                onChange={(e) => setEtudiant(e.target.value)}
              />
            </label>
            {r.classements.some((c) => c.idClassement === idClassement) && (
              <label>
                <span className="visuellement-cache">{L.filtreClassement}</span>
                <select className="resultats-choix-seance" value={idClassement} onChange={(e) => onChoisir(Number(e.target.value))}>
                  {r.classements.map((c) => <option key={c.idClassement} value={c.idClassement}>{c.nom}</option>)}
                </select>
              </label>
            )}
          </form>
        )}
      </header>

      <main className="resultats-corps">
        {r.classement.phase === 'CHARGEMENT' && <p role="status">{L.chargementResultats}</p>}
        {r.classement.phase === 'ERREUR' && <BlocErreur erreur={r.classement.erreur} onReessayer={r.rechargerClassement} />}
        {classement !== null && (
          <section aria-labelledby="titre-classement">
            <div className="resultats-titre-seance">
              <div>
                <h2 id="titre-classement">{classement.nom}</h2>
                <p className="resultats-resume">
                  {L.resumeClassement(classement.nbQuiz, classement.nbCours, classement.nombreParticipants, classement.type === 'CUMULE')}
                </p>
              </div>
            </div>
            <Cartes classement={classement} nbSeances={seances?.length ?? null} />
            {r.seances.phase === 'CHARGEMENT' && <p role="status">{L.chargementSeances}</p>}
            {r.seances.phase === 'ERREUR' && <BlocErreur erreur={r.seances.erreur} onReessayer={r.rechargerSeances} />}
            {seances !== null && seances.length > 0 && <TableauSeances seances={seances} resultats={r.resultats} />}
            {seances?.length === 0
              ? <p className="resultats-vide">{L.aucuneSeanceClassement}</p>
              : sansSeance.length > 0 && <p className="resultats-resume">{L.sansSeance(sansSeance.map((q) => q.titre))}</p>}
            <TableauParticipantsClassement
              lignes={filtrerParticipants(classement.lignes, etudiant)}
              total={classement.lignes.length}
              seances={seances}
              enChargement={r.seances.phase === 'CHARGEMENT'}
              resultats={r.resultats}
            />
          </section>
        )}
      </main>
    </div>
  )
}
