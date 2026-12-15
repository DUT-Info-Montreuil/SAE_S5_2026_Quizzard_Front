// Bonne réponse affichée sur E9 (QUIZZARD-157). Domaine pur : ni React, ni réseau.
//
// Le message `/user/queue/resultat` ne donne la bonne réponse qu'en texte (`bonneReponse`), avec un libellé vide pour
// une proposition ou un élément qui n'a qu'une image : E9 affichait alors une ligne vide. Le message `…/correction`,
// diffusé à la même clôture, donne les identifiants des bonnes propositions et des paires (docs/API.md du back, §3.4) :
// rapprochés de la question reçue, ils retrouvent les propositions et les éléments avec leur image.

import type { ElementARelier, Lien, Proposition, Question } from './question.ts'

/** Correction d'une question close, reçue sur `…/correction` : seuls les champs utiles à E9 sont gardés. */
export interface CorrectionRecue {
  idQuestion: number
  /** QCM : identifiants des propositions correctes ; vide pour un autre type. */
  bonnesPropositions: number[]
  /** Points à relier : `id` des éléments de gauche et de droite reçus avec la question ; vide pour un autre type. */
  paires: Lien[]
}

export type ElementBonneReponse =
  | { genre: 'TEXTE', libelle: string }
  /** `lettre` : celle de la proposition sur E8 (A, B, C…), pour nommer une image seule. */
  | { genre: 'PROPOSITION', proposition: Proposition, lettre: string }
  /** `rangGauche` et `rangDroite` : place de l'élément dans sa colonne sur E8 (1, 2, 3…), pour nommer une image seule. */
  | { genre: 'PAIRE', gauche: ElementARelier, droite: ElementARelier, rangGauche: number, rangDroite: number }

/** Lettre d'une proposition d'après sa place dans la question, comme sur E8 (`ZoneQcm`). */
const lettre = (indice: number) => String.fromCharCode(65 + indice)

function depuisCorrection(question: Question, correction: CorrectionRecue): ElementBonneReponse[] | null {
  switch (question.type) {
    case 'QCM': {
      const elements = question.propositions.flatMap((proposition, i): ElementBonneReponse[] =>
        correction.bonnesPropositions.includes(proposition.idProposition)
          ? [{ genre: 'PROPOSITION', proposition, lettre: lettre(i) }]
          : [])
      return elements.length === correction.bonnesPropositions.length && elements.length > 0 ? elements : null
    }
    case 'POINTS_A_RELIER': {
      const elements: ElementBonneReponse[] = []
      for (const paire of correction.paires) {
        const rangGauche = question.elementsGauche.findIndex((e) => e.id === paire.gauche)
        const rangDroite = question.elementsDroite.findIndex((e) => e.id === paire.droite)
        if (rangGauche < 0 || rangDroite < 0) return null
        elements.push({
          genre: 'PAIRE',
          gauche: question.elementsGauche[rangGauche],
          droite: question.elementsDroite[rangDroite],
          rangGauche: rangGauche + 1,
          rangDroite: rangDroite + 1,
        })
      }
      return elements.length > 0 ? elements : null
    }
    case 'REPONSE_LIBRE':
      return null
  }
}

/**
 * Éléments de la bonne réponse à afficher sur E9. Avec la question close et sa correction (même `idQuestion`, et même
 * question que le résultat s'il la nomme) : propositions et paires, images comprises. Sinon (correction manquée après
 * une coupure, réponse libre) : le texte de `bonneReponse`, sans les libellés vides, qui donneraient une ligne vide.
 */
export function elementsBonneReponse(
  texte: readonly string[] | undefined,
  idQuestionResultat: number | undefined,
  question: Question | null,
  correction: CorrectionRecue | null,
): ElementBonneReponse[] {
  const memeQuestion = question !== null && correction !== null && correction.idQuestion === question.idQuestion
    && (idQuestionResultat === undefined || idQuestionResultat === question.idQuestion)
  const elements = memeQuestion ? depuisCorrection(question, correction) : null
  if (elements !== null) return elements
  return (texte ?? []).filter((libelle) => libelle.trim() !== '').map((libelle) => ({ genre: 'TEXTE', libelle }))
}
