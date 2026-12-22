// Liste affichée dans E3 et emplacements des boutons « Insérer une page » (plan UC3, §5 et D9).
//
// Numérotation (QUIZZARD-155, maquette E3) : celle des pages du PDF. Une page insérée (quiz ou classement) n'a pas de
// numéro et ne décale pas les suivantes. Cela remplace les formules de l'UC3 (« Calcul de l'emplacement et de la
// numérotation »), qui comptaient les pages insérées.

import type { Emplacement, PageInseree } from './cours.ts'

export type ElementListe =
  | { genre: 'PAGE_PDF', numeroPage: number }
  | { genre: 'PAGE_INSEREE', page: PageInseree }

/** Pages insérées groupées par `numeroPage` (0 à nbPages), chaque groupe trié par `ordre`. */
function grouperParPage(nbPages: number, pages: readonly PageInseree[]): PageInseree[][] {
  const groupes: PageInseree[][] = Array.from({ length: nbPages + 1 }, () => [])
  // Une page hors de 0..nbPages (le back l'interdit ; garde contre une réponse incohérente) n'a pas de place : ignorée.
  for (const page of pages) groupes[page.numeroPage]?.push(page)
  for (const groupe of groupes) groupe.sort((a, b) => a.ordre - b.ordre)
  return groupes
}

/**
 * Pages du PDF et pages insérées dans l'ordre d'affichage : insérées à 0, page 1, insérées à 1, …, page nbPages,
 * insérées à nbPages.
 */
export function listeAffichee(nbPages: number, pages: readonly PageInseree[]): ElementListe[] {
  const groupes = grouperParPage(nbPages, pages)
  const liste: ElementListe[] = []
  for (let n = 0; n <= nbPages; n++) {
    if (n > 0) liste.push({ genre: 'PAGE_PDF', numeroPage: n })
    for (const page of groupes[n]) liste.push({ genre: 'PAGE_INSEREE', page })
  }
  return liste
}

/**
 * Emplacement de chaque bouton « Insérer une page » : l'élément i est l'espace juste avant l'élément i de
 * `listeAffichee`, le dernier est l'espace après la fin (longueur = longueur de la liste + 1).
 * Début : (0, 0) ; après la page p du PDF : (p, 0) ; après la k-ième page insérée à n (k à partir de 1) : (n, k).
 * Chaque emplacement valide (0 ≤ numeroPage ≤ nbPages, 0 ≤ ordre ≤ nombre de pages insérées à numeroPage) y figure
 * une seule fois.
 */
export function emplacementsInsertion(nbPages: number, pages: readonly PageInseree[]): Emplacement[] {
  const groupes = grouperParPage(nbPages, pages)
  const emplacements: Emplacement[] = []
  for (let n = 0; n <= nbPages; n++) {
    emplacements.push({ numeroPage: n, ordre: 0 })
    // Rang dans le groupe plutôt que `ordre + 1` : égaux si les rangs se suivent, et la borne reste vraie sinon.
    groupes[n].forEach((_, k) => emplacements.push({ numeroPage: n, ordre: k + 1 }))
  }
  return emplacements
}

/**
 * Emplacement à envoyer à `PATCH /api/pages/{idPage}` pour déplacer `page` vers l'espace `emplacement` (un des
 * `emplacementsInsertion`, calculés avec la page encore en place). Le back compte `ordre` parmi les AUTRES pages
 * déjà à cet endroit : au même endroit et après la page, le rang baisse de 1. `null` si la page ne bouge pas (les
 * deux espaces qui l'entourent).
 */
export function emplacementDeplacement(
  page: PageInseree,
  emplacement: Emplacement,
  pages: readonly PageInseree[],
): Emplacement | null {
  if (emplacement.numeroPage !== page.numeroPage) return emplacement
  const rang = pages
    .filter((p) => p.numeroPage === page.numeroPage)
    .sort((a, b) => a.ordre - b.ordre)
    .findIndex((p) => p.idPage === page.idPage)
  if (emplacement.ordre === rang || emplacement.ordre === rang + 1) return null
  return emplacement.ordre > rang ? { ...emplacement, ordre: emplacement.ordre - 1 } : emplacement
}
