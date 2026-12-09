// Conversion de la réponse du barème en type du domaine `quiz` (plan UC13, D1 et B2). Seul fichier qui lit sa forme.
// La réponse est vérifiée champ par champ ; mal formée, elle donne `null`. Aucune règle métier ici : bornes, contrôle et
// corps envoyé sont dans quiz/domain/bareme.ts.

import type { BaremeEnregistre } from '../domain/bareme.ts'

type Objet = Record<string, unknown>

const estObjet = (valeur: unknown): valeur is Objet => typeof valeur === 'object' && valeur !== null && !Array.isArray(valeur)
const estEntier = (valeur: unknown): valeur is number => Number.isInteger(valeur)

/**
 * `GET` et `PUT /api/questions/{idQuestion}/bareme` : `{idQuestion, pointsMax, decroissanceTemps, pointsPartiels,
 * dureeSec, dureeEffectiveSec, pointsMinimumJuste, modifiable}` ; `dureeSec` nul : la question reprend la durée du
 * quiz. `null` si la réponse est mal formée.
 */
export function convertirBareme(valeur: unknown): BaremeEnregistre | null {
  if (!estObjet(valeur)) return null
  const { idQuestion, pointsMax, decroissanceTemps, pointsPartiels, dureeSec, dureeEffectiveSec, pointsMinimumJuste, modifiable } = valeur
  if (!estEntier(idQuestion) || !estEntier(pointsMax) || !estEntier(dureeEffectiveSec)) return null
  if (typeof decroissanceTemps !== 'boolean' || typeof pointsPartiels !== 'boolean' || typeof modifiable !== 'boolean') return null
  // Les points d'une réponse juste à la dernière milliseconde peuvent être la moitié d'un nombre impair.
  if (typeof pointsMinimumJuste !== 'number' || !Number.isFinite(pointsMinimumJuste)) return null
  if (dureeSec !== null && dureeSec !== undefined && !estEntier(dureeSec)) return null
  return {
    idQuestion,
    bareme: { pointsMax, decroissance: decroissanceTemps, pointsPartiels, dureeSec: dureeSec ?? null },
    dureeEffectiveSec,
    pointsMinimumJuste,
    modifiable,
  }
}
