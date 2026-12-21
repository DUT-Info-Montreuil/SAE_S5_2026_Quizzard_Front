const FORMAT = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 })

/** « 4 102 » : score projeté, avec le séparateur de milliers de la maquette E6. */
export const formaterScore = (score: number): string => FORMAT.format(score)
