import { useId } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Icone } from '../../../shared/ui/Icone.tsx'
import { LogoIut } from '../../../shared/ui/LogoIut.tsx'
import { useMesClassements } from '../application/useMesClassements.ts'
import type { ApiMesClassements, ChargeurQuizParCours, EtatLecture } from '../application/useMesClassements.ts'
import { creationPossible, NOM_MAX, nombreDeCours, typeSelonNombre } from '../domain/nouveauClassement.ts'
import type { CoursAvecQuiz } from '../domain/nouveauClassement.ts'
import { DetailDuClassement } from './DetailDuClassement.tsx'
import { LIBELLES_MES_CLASSEMENTS as L } from './libellesMesClassements.ts'
import './mesClassements.css'

interface EcranMesClassementsProps {
  chargerQuiz: ChargeurQuizParCours
  onNonConnecte: () => void
  /** Faux back (tests) ; le vrai par défaut. */
  api?: ApiMesClassements
  /** Nom de l'enseignant et déconnexion, fournis par `app`. */
  compte?: ReactNode
}

function Echec({ etat, onReessayer }: { etat: Extract<EtatLecture<unknown>, { phase: 'ECHEC' }>, onReessayer(): void }) {
  return (
    <div className="alerte" role="alert">
      <p>{etat.message}</p>
      {etat.requestId !== null && <p className="reference">{L.reference} {etat.requestId}</p>}
      <button type="button" className="bouton bouton-secondaire" onClick={onReessayer}>{L.reessayer}</button>
    </div>
  )
}

/** Élément 4 : cases à cocher des quiz, regroupées par cours. */
function ChoixQuiz({ cours, coches, desactive, onBasculer }: {
  cours: CoursAvecQuiz[], coches: number[], desactive: boolean, onBasculer(idQuiz: number): void
}) {
  if (cours.length === 0) return <p className="classements-aide">{L.aucunQuiz}</p>
  return (
    <>
      {cours.map((c) => (
        <fieldset key={c.idCours} className="carte classements-cours" disabled={desactive}>
          <legend className="classements-cours-titre">{c.titre}</legend>
          {c.quiz.map((q) => (
            <label key={q.idQuiz} className="classements-quiz">
              <input type="checkbox" checked={coches.includes(q.idQuiz)} onChange={() => onBasculer(q.idQuiz)} />
              {q.titre}
            </label>
          ))}
        </fieldset>
      ))}
    </>
  )
}

/**
 * E4 « Mes classements » (UC10, maquette E4) : liste des classements (élément 1), « Nouveau classement » (2), nom (3),
 * quiz reliés regroupés par cours (4) et « Enregistrer » (5). La sélection d'un classement affiche son détail : quiz
 * reliés et classement total (QUIZZARD-164). « Intégrer au cours » (6) relève de l'UC11.
 */
export function EcranMesClassements({ chargerQuiz, onNonConnecte, api, compte }: EcranMesClassementsProps) {
  const e = useMesClassements(chargerQuiz, onNonConnecte, api)
  const idNom = useId()
  const idErreurNom = useId()
  const { formulaire: f } = e
  const classements = e.liste.phase === 'PRETE' ? e.liste.donnees : []
  const choisi = e.selection?.genre === 'CLASSEMENT'
    ? classements.find((c) => c.idClassement === (e.selection as { idClassement: number }).idClassement) ?? null
    : null
  const detail = e.detail?.phase === 'PRETE' ? e.detail.donnees : null
  const cours = e.quiz?.phase === 'PRETE' ? e.quiz.donnees : []
  const erreurNom = f.erreur?.champs.nom

  return (
    <div className="mes-classements">
      <header className="mes-classements-entete">
        <div className="mes-classements-marque">
          <LogoIut />
          <span className="mes-classements-ecran">{L.ecran}</span>
        </div>
        <div className="boutons">
          <Link className="bouton bouton-secondaire" to="/cours">← {L.mesCours}</Link>
          {compte}
        </div>
      </header>

      <div className="mes-classements-corps">
        <nav className="mes-classements-liste" aria-label={L.liste}>
          <button type="button" className="bouton bouton-action bouton-large" disabled={f.envoi} onClick={e.nouveau}>
            <Icone nom="plus" /> {L.nouveau}
          </button>
          {e.liste.phase === 'CHARGEMENT' && <p role="status">{L.chargement}</p>}
          {e.liste.phase === 'ECHEC' && <Echec etat={e.liste} onReessayer={e.rechargerListe} />}
          {e.liste.phase === 'PRETE' && classements.length === 0 && <p className="classements-aide">{L.vide}</p>}
          <ul>
            {classements.map((c) => (
              <li key={c.idClassement}>
                <button
                  type="button"
                  className="carte classements-element"
                  aria-current={choisi?.idClassement === c.idClassement || undefined}
                  disabled={f.envoi}
                  onClick={() => e.selectionner(c.idClassement)}
                >
                  <span className="classements-icone" aria-hidden="true"><Icone nom="trophee" /></span>
                  <span>
                    <strong>{c.nom}</strong>
                    <span className="classements-resume">{L.resume(c.nbQuiz, c.nbCours)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <main className="mes-classements-detail">
          <p role="status" className={e.confirmation ? 'succes' : undefined}>{e.confirmation ?? ''}</p>

          {e.selection === null && <p className="classements-aide">{L.choisir}</p>}

          {choisi !== null && (
            <section className="classements-detail" aria-labelledby={`${idNom}-titre`}>
              <p className="classements-etiquette">{L.nom}</p>
              <h1 id={`${idNom}-titre`}>{detail?.nom ?? choisi.nom}</h1>
              <p>
                {detail === null
                  ? L.resume(choisi.nbQuiz, choisi.nbCours)
                  : `${L.resume(detail.nbQuiz, detail.nbCours)} · ${L.participants(detail.nombreParticipants)}`}
              </p>
              {e.detail?.phase === 'CHARGEMENT' && <p role="status">{L.chargement}</p>}
              {e.detail?.phase === 'ECHEC' && <Echec etat={e.detail} onReessayer={e.rechargerDetail} />}
              {detail !== null && <DetailDuClassement detail={detail} />}
            </section>
          )}

          {e.selection?.genre === 'NOUVEAU' && (
            <form
              className="classements-formulaire"
              aria-label={L.nouveau}
              onSubmit={(evenement) => {
                evenement.preventDefault()
                e.enregistrer()
              }}
            >
              <label className="classements-etiquette" htmlFor={idNom}>{L.nom}</label>
              <input
                id={idNom}
                className="classements-nom"
                value={f.nom}
                maxLength={NOM_MAX}
                required
                autoFocus
                readOnly={f.envoi}
                aria-invalid={erreurNom !== undefined || undefined}
                aria-describedby={erreurNom === undefined ? undefined : idErreurNom}
                onChange={(evenement) => e.changerNom(evenement.target.value)}
              />
              {erreurNom !== undefined && <p id={idErreurNom} className="champ-erreur">{erreurNom}</p>}

              <h2 className="visuellement-cache">{L.quizRelies}</h2>
              {e.quiz?.phase === 'CHARGEMENT' && <p role="status">{L.chargement}</p>}
              {e.quiz?.phase === 'ECHEC' && <Echec etat={e.quiz} onReessayer={e.rechargerQuiz} />}
              {e.quiz?.phase === 'PRETE' && (
                <ChoixQuiz cours={cours} coches={f.coches} desactive={f.envoi} onBasculer={e.basculerQuiz} />
              )}
              {f.erreur?.champs.idQuiz !== undefined && <p className="champ-erreur">{f.erreur.champs.idQuiz}</p>}

              {f.coches.length > 0 && (
                <p className="classements-bandeau">
                  <Icone nom="personnes" />
                  {typeSelonNombre(f.coches.length) === 'SIMPLE'
                    ? L.simple
                    : L.cumule(f.coches.length, nombreDeCours(cours, f.coches))}
                </p>
              )}

              {f.erreur !== null && f.erreur.message !== '' && f.erreur.champs.nom === undefined && (
                <div className="alerte" role="alert">
                  <p>{f.erreur.message}</p>
                  {f.erreur.requestId !== null && <p className="reference">{L.reference} {f.erreur.requestId}</p>}
                </div>
              )}

              <div className="boutons">
                <button
                  type="submit"
                  className="bouton bouton-secondaire"
                  disabled={f.envoi || !creationPossible(f.nom, f.coches)}
                >
                  {f.envoi ? L.enregistrement : L.enregistrer}
                </button>
                {f.coches.length === 0 && e.quiz?.phase === 'PRETE' && cours.length > 0 && (
                  <span className="classements-aide">{L.aucuneCoche}</span>
                )}
              </div>
            </form>
          )}
        </main>
      </div>
    </div>
  )
}
