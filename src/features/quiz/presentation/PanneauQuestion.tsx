import { Icone } from '../../../shared/ui/Icone.tsx'
import type { ActionQuestion, DerouleQuiz, EcranIntermediaireEdite, QuestionEditee } from '../domain/questionEditee.ts'
import { basculerEcran } from '../domain/questionEditee.ts'
import { CarteBareme } from './CarteBareme.tsx'
import { CarteContenuQuestion } from './CarteContenuQuestion.tsx'
import './EditeurQuiz.css'
import { LIBELLES_QUIZ as L } from './libellesQuiz.ts'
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

      <section className="carte-reglages" aria-label={L.apresQuestion}>
        <div className="ligne-reglage">
          <span className="carte-reglages-titre" aria-hidden="true">
            <Icone nom="lecture" taille={14} />
            {L.apresQuestion}
          </span>
          <Segments
            legende={L.apresQuestion}
            desactive={lectureSeule}
            valeur={deroule.passage}
            options={[{ valeur: 'MANUEL', libelle: L.manuel }, { valeur: 'AUTO', libelle: L.auto }]}
            onChange={(passage) => onDeroule({ ...deroule, passage })}
          />
        </div>
        {/* TODO(UC14): réordonner les écrans (poignée de la maquette) ; ordre fixe en attendant. */}
        <ul className="liste-ecrans">
          {deroule.ecrans.map((ecran) => (
            <li key={ecran.type} className={ecran.actif ? 'ligne-ecran' : 'ligne-ecran ligne-ecran-inactif'}>
              <Icone nom="poignee" taille={14} className="ligne-ecran-poignee" />
              <button
                type="button"
                role="checkbox"
                className="case-bonne"
                aria-checked={ecran.actif}
                aria-label={L.afficherEcran(L.ecrans[ecran.type])}
                disabled={lectureSeule}
                onClick={() => onDeroule(basculerEcran(deroule, ecran.type))}
              >
                {ecran.actif && <Icone nom="coche" taille={14} />}
              </button>
              <span className="ligne-ecran-nom" aria-hidden="true">{L.ecrans[ecran.type]}</span>
              <span className="ligne-ecran-detail">{detailEcran(ecran)}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
