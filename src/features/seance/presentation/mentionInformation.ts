// E7-5 « Mention d'information » (UC8 ; plan UC8, D15). Seul endroit où ce texte est écrit.
// TODO(UC8): texte À VALIDER par le délégué à la protection des données (plan UC8, question U3). Valeur provisoire :
// texte de la maquette docs/maquettes/E7.png, dont les derniers mots mènent à la mention complète (QUIZZARD-79).

/** Début de la mention, avant le lien. */
export const MENTION_INFORMATION_DEBUT =
  'Tes réponses sont conservées pour le cours. Finalité, base légale, durée de conservation et contact : '

/** Texte du lien vers la page « Mention d'information » (`ROUTE_MENTION_INFORMATION`). */
export const MENTION_INFORMATION_LIEN = 'mention d\'information'

/** Mention complète, telle qu'elle se lit à l'écran. */
export const MENTION_INFORMATION = `${MENTION_INFORMATION_DEBUT}${MENTION_INFORMATION_LIEN}.`
