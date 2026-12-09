import { useId } from 'react'
import { Icone } from '../../../shared/ui/Icone.tsx'
import { DUREES_PROPOSEES } from '../domain/questionEditee.ts'
import type { ActionQuestion, DerouleQuiz, EcranIntermediaireEdite, QuestionEditee } from '../domain/questionEditee.ts'
import { basculerEcran } from '../domain/questionEditee.ts'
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

const FORMAT_POINTS = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 })

/** Interrupteur (rôle `switch`) : « Décroissance… », « Points partiels ». */
function Interrupteur({ libelle, actif, desactive, onBasculer }: {
  libelle: string, actif: boolean, desactive: boolean, onBasculer(): void
}) {
  const id = useId()
  return (
    <div className="ligne-reglage">
      <span id={id}>{libelle}</span>
      <button
        type="button"
        role="switch"
        className="interrupteur"
        aria-checked={actif}
        aria-labelledby={id}
        disabled={desactive}
        onClick={onBasculer}
      />
    </div>
  )
}

function detailEcran(ecran: EcranIntermediaireEdite): string {
  if (!ecran.actif) return L.desactive
  return ecran.delaiSec === 0 ? L.aLaCloture : L.delai(ecran.delaiSec)
}

/**
 * Colonne de droite de E3 pour une page de quiz : type, énoncé et réponses (éléments 5 à 7 et 13, `CarteContenuQuestion`,
 * UC4), barème et durée (éléments 12 et 8), passage et écrans intermédiaires (éléments 15 et 16). L'assemblage de E3
 * monte déjà la carte « contenu » seule ; le barème (UC13, UC5) et le déroulé (UC14) s'y ajouteront.
 */
export function PanneauQuestion({ question: q, deroule, lectureSeule = false, onQuestion, onDeroule }: PanneauQuestionProps) {
  const idPoints = useId()

  return (
    <div className="panneau-question">
      <CarteContenuQuestion contenu={q} desactive={lectureSeule} onAction={onQuestion} />

      <section className="carte-reglages" aria-labelledby={`${idPoints}-titre`}>
        <h2 id={`${idPoints}-titre`} className="carte-reglages-titre">
          <Icone nom="eclair" taille={16} />
          {L.bareme}
        </h2>
        <div className="ligne-reglage">
          <label htmlFor={idPoints}>{L.pointsMax}</label>
          <input
            id={idPoints}
            className="champ-points"
            type="text"
            inputMode="numeric"
            // « 1 000 » comme sur la maquette ; seuls les chiffres saisis sont gardés.
            value={FORMAT_POINTS.format(q.pointsMax)}
            readOnly={lectureSeule}
            onChange={(e) => onQuestion({ type: 'POINTS_MAX', valeur: Number(e.target.value.replace(/\D/g, '') || '0') })}
          />
        </div>
        <Interrupteur
          libelle={L.decroissance}
          actif={q.decroissance}
          desactive={lectureSeule}
          onBasculer={() => onQuestion({ type: 'BASCULER_DECROISSANCE' })}
        />
        <Interrupteur
          libelle={L.pointsPartiels}
          actif={q.pointsPartiels}
          desactive={lectureSeule}
          onBasculer={() => onQuestion({ type: 'BASCULER_POINTS_PARTIELS' })}
        />
        <Segments
          className="segments-durees"
          legende={L.dureeMax}
          desactive={lectureSeule}
          valeur={String(q.dureeSec)}
          options={DUREES_PROPOSEES.map((d) => ({ valeur: String(d), libelle: L.duree(d) }))}
          onChange={(v) => onQuestion({ type: 'DUREE', valeur: Number(v) })}
        />
      </section>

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
