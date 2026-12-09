import { Icone } from '../../../shared/ui/Icone.tsx'
import type { ActionQuestion, DerouleQuiz, EcranIntermediaireEdite, QuestionEditee } from '../domain/questionEditee.ts'
import { basculerEcran } from '../domain/questionEditee.ts'
import { CarteBareme } from './CarteBareme.tsx'
import { CarteContenuQuestion } from './CarteContenuQuestion.tsx'
import './EditeurQuiz.css'
import { LIBELLES_QUIZ as L } from './libellesQuiz.ts'
import { PanneauDeroule } from './PanneauDeroule.tsx'
import { Segments } from './Segments.tsx'

interface PanneauQuestionProps {
  question: QuestionEditee
  deroule: DerouleQuiz
  lectureSeule?: boolean
  onQuestion(action: ActionQuestion): void
  onDeroule(deroule: DerouleQuiz): void
}

function detailEcran(ecran: EcranIntermediaireEdite): string {
  if (!ecran.actif) return L.desactive
  return ecran.delaiSec === 0 ? L.aLaCloture : L.delai(ecran.delaiSec)
}

/**
 * Colonne de droite de E3 pour une page de quiz : type, énoncé et réponses (éléments 5 à 7 et 13, `CarteContenuQuestion`,
 * UC4), barème et durée (éléments 12 et 8, `CarteBareme`, UC13), passage et écrans intermédiaires (éléments 15 et 16).
 * L'assemblage de E3 (`app/useQuestionsEditeur`) monte les deux premières cartes avec les données du serveur ; le
 * déroulé (UC14) s'y ajoutera.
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
