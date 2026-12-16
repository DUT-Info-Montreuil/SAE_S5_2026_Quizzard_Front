import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useListeClassements } from '../application/useListeClassements.ts'
import type { ChargeurClassements, EtatListeClassements } from '../application/useListeClassements.ts'
import type { QuizResume } from '../domain/cours.ts'
import { LIBELLES } from './libelles.ts'

interface Props {
  quiz: readonly QuizResume[]
  /** Quiz présélectionné (`quizParDefaut` du domaine) ; `null` : « Nouveau quiz ». */
  idQuizPropose: number | null
  /** Dernier classement inséré : présélectionné s'il figure dans la liste lue (plan UC11, D7), sinon aucun. */
  idClassementPropose: number | null
  /**
   * Lecture des classements de l'enseignant, fournie par l'assemblage (`app`) : `cours` ne connaît pas `classement`.
   * Absente : le dialogue ne propose que des quiz, comme pour l'UC3.
   */
  chargerClassements?: ChargeurClassements
  /** 401 sur la liste des classements : retour à l'écran de connexion. */
  onSessionExpiree(): void
  /** `idQuiz` null : « Nouveau quiz » (requête sans `idQuiz`). */
  onConfirmer(idQuiz: number | null): void
  onConfirmerClassement(idClassement: number): void
  onAnnuler(): void
}

type TypeChoisi = 'QUIZ' | 'CLASSEMENT'

/** Tant qu'aucun chargeur n'est fourni, le hook n'a rien à lire : la liste est vide et jamais affichée. */
const SANS_CLASSEMENT: ChargeurClassements = async () => []

/**
 * Choix de la page à insérer (plan UC3, D11, et plan UC11, D3 et D7) : `<dialog>` modal natif, ouvert au montage et
 * fermé au démontage. Un seul bouton « + » par espace ouvre ce dialogue : le type de page (quiz ou classement) se choisit
 * ici, le quiz est proposé par défaut. Les classements sont lus à l'ouverture. Le focus va au quiz présélectionné et
 * reste piégé dans le dialogue (modal natif) ; l'écran le rend au bouton d'origine. Échap = « Annuler ».
 */
export function DialogueChoixContenu({
  quiz, idQuizPropose, idClassementPropose, chargerClassements, onSessionExpiree, onConfirmer, onConfirmerClassement, onAnnuler,
}: Props) {
  const dialogue = useRef<HTMLDialogElement>(null)
  const avecClassements = chargerClassements !== undefined
  const [type, setType] = useState<TypeChoisi>('QUIZ')
  const [choixQuiz, setChoixQuiz] = useState(idQuizPropose)
  // `undefined` : l'enseignant n'a pas encore choisi ; le dernier classement inséré s'applique alors s'il existe.
  const [choixClassement, setChoixClassement] = useState<number | null | undefined>(undefined)
  const liste = useListeClassements(chargerClassements ?? SANS_CLASSEMENT, onSessionExpiree)
  const idTitre = useId()

  const classements = liste.etat.nom === 'PRETE' ? liste.etat.classements : []
  const classementChoisi = choixClassement !== undefined
    ? choixClassement
    : classements.some((c) => c.idClassement === idClassementPropose) ? idClassementPropose : null
  // « Insérer » reste inactif tant qu'aucun classement n'est choisi (dossier, UC11, définition).
  const insertionImpossible = type === 'CLASSEMENT' && classementChoisi === null

  useEffect(() => {
    const element = dialogue.current
    if (!element) return
    element.showModal()
    element.querySelector<HTMLInputElement>('input[name="quiz"]:checked')?.focus()
    return () => element.close()
  }, [])

  return (
    <dialog
      ref={dialogue}
      className="dialogue-quiz"
      aria-labelledby={idTitre}
      // Échap : l'état de l'éditeur ferme le dialogue (ANNULER_CHOIX), pas le navigateur.
      onCancel={(evenement) => {
        evenement.preventDefault()
        onAnnuler()
      }}
    >
      <form
        onSubmit={(evenement) => {
          evenement.preventDefault()
          if (type === 'QUIZ') onConfirmer(choixQuiz)
          else if (classementChoisi !== null) onConfirmerClassement(classementChoisi)
        }}
      >
        <h2 id={idTitre} className="dialogue-quiz-titre">
          {avecClassements ? LIBELLES.insererPage : LIBELLES.choixQuizTitre}
        </h2>
        {avecClassements && (
          <fieldset className="dialogue-quiz-choix dialogue-quiz-type">
            <legend className="visuellement-cache">{LIBELLES.typePageLegende}</legend>
            <label className="dialogue-quiz-option">
              <input type="radio" name="type-page" checked={type === 'QUIZ'} onChange={() => setType('QUIZ')} />
              {LIBELLES.pageQuiz}
            </label>
            <label className="dialogue-quiz-option">
              <input type="radio" name="type-page" checked={type === 'CLASSEMENT'} onChange={() => setType('CLASSEMENT')} />
              {LIBELLES.pageClassement}
            </label>
          </fieldset>
        )}
        {type === 'QUIZ'
          ? (
            <fieldset className="dialogue-quiz-choix">
              <legend className="visuellement-cache">{LIBELLES.choixQuizLegende}</legend>
              {quiz.map((q) => (
                <label key={q.idQuiz} className="dialogue-quiz-option">
                  <input
                    type="radio"
                    name="quiz"
                    checked={choixQuiz === q.idQuiz}
                    onChange={() => setChoixQuiz(q.idQuiz)}
                  />
                  {q.titre}
                </label>
              ))}
              <label className="dialogue-quiz-option">
                <input type="radio" name="quiz" checked={choixQuiz === null} onChange={() => setChoixQuiz(null)} />
                {LIBELLES.nouveauQuiz}
              </label>
            </fieldset>
          )
          : (
            <SectionClassements
              etat={liste.etat}
              choisi={classementChoisi}
              onChoisir={setChoixClassement}
              onReessayer={liste.reessayer}
            />
          )}
        <div className="dialogue-quiz-actions">
          <button type="button" className="bouton-secondaire" onClick={onAnnuler}>{LIBELLES.annuler}</button>
          <button type="submit" className="bouton-action" disabled={insertionImpossible}>{LIBELLES.inserer}</button>
        </div>
      </form>
    </dialog>
  )
}

interface PropsSection {
  etat: EtatListeClassements
  choisi: number | null
  onChoisir(idClassement: number): void
  onReessayer(): void
}

/** Classements de l'enseignant : chargement, erreur avec « Réessayer », liste vide avec renvoi vers E4, ou choix. */
function SectionClassements({ etat, choisi, onChoisir, onReessayer }: PropsSection) {
  if (etat.nom === 'CHARGEMENT') return <p className="dialogue-quiz-message" role="status">{LIBELLES.classementsChargement}</p>
  if (etat.nom === 'ERREUR') {
    return (
      <div className="dialogue-quiz-message" role="alert">
        <p>
          {etat.message}
          {etat.requestId && <span> {LIBELLES.identifiantRequete} {etat.requestId}</span>}
        </p>
        <button type="button" className="bouton-secondaire" onClick={onReessayer}>{LIBELLES.reessayer}</button>
      </div>
    )
  }
  if (etat.classements.length === 0) {
    return (
      <div className="dialogue-quiz-message">
        <p role="status">{LIBELLES.aucunClassement}</p>
        <p>{LIBELLES.aucunClassementAide} <Link to="/classements">{LIBELLES.mesClassements}</Link>.</p>
      </div>
    )
  }
  return (
    <fieldset className="dialogue-quiz-choix">
      <legend className="visuellement-cache">{LIBELLES.classementsLegende}</legend>
      {etat.classements.map((c) => (
        <label key={c.idClassement} className="dialogue-quiz-option">
          <input
            type="radio"
            name="classement"
            checked={choisi === c.idClassement}
            onChange={() => onChoisir(c.idClassement)}
          />
          {c.nom}
        </label>
      ))}
    </fieldset>
  )
}
