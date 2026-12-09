import type { ActionQuestion, DerouleQuiz, QuestionEditee } from '../domain/questionEditee.ts'
import { CarteBareme } from './CarteBareme.tsx'
import { CarteContenuQuestion } from './CarteContenuQuestion.tsx'
import './EditeurQuiz.css'
import { PanneauDeroule } from './PanneauDeroule.tsx'

interface PanneauQuestionProps {
  question: QuestionEditee
  deroule: DerouleQuiz
  lectureSeule?: boolean
  onQuestion(action: ActionQuestion): void
  onDeroule(deroule: DerouleQuiz): void
}

/**
 * Colonne de droite de E3 pour une page de quiz : type, énoncé et réponses (éléments 5 à 7 et 13, `CarteContenuQuestion`,
 * UC4), barème et durée (éléments 12 et 8, `CarteBareme`, UC13), passage et écrans intermédiaires (éléments 15 et 16,
 * `PanneauDeroule`, UC14).
 */
export function PanneauQuestion({ question: q, deroule, lectureSeule = false, onQuestion, onDeroule }: PanneauQuestionProps) {
  return (
    <div className="panneau-question">
      <CarteContenuQuestion contenu={q} desactive={lectureSeule} onAction={onQuestion} />

      <CarteBareme question={q} desactive={lectureSeule} onAction={onQuestion} />

      <PanneauDeroule deroule={deroule} lectureSeule={lectureSeule} onDeroule={onDeroule} />
    </div>
  )
}
