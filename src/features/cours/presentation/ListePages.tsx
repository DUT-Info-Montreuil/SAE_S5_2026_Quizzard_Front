import { useRef } from 'react'
import type { ReactNode } from 'react'
import { Icone } from '../../../shared/ui/Icone.tsx'
import type { Emplacement, PageInseree } from '../domain/cours.ts'
import type { Selection } from '../domain/machineEditeur.ts'
import { emplacementDeplacement, emplacementsInsertion, listeAffichee } from '../domain/numerotation.ts'
import type { ElementListe } from '../domain/numerotation.ts'
import { LIBELLES } from './libelles.ts'
import { MiniaturePage } from './MiniaturePage.tsx'
import type { RendrePage } from './RenduPdf.tsx'
import { CLASSE_POIGNEE, useGlisserPage } from './useGlisserPage.ts'

interface Props {
  nbPages: number
  pages: readonly PageInseree[]
  selection: Selection
  /** Détail de chaque page insérée, par `idPage` (maquette : « QCM · 30 s ») ; facultatif. */
  detailsPages?: ReadonlyMap<number, string>
  rendrePage: RendrePage
  /** Faux en lecture seule (cours archivé) : aucun bouton « Insérer une page ». */
  insertionAffichee: boolean
  /** Boutons désactivés : insertion en cours, dialogue ouvert ou insertion bloquée (plan UC3, D12). */
  insertionDesactivee: boolean
  onSelectionner(selection: Selection): void
  /** Page insérée déposée dans un espace (QUIZZARD-185) ; absent : glisser-déposer impossible pour l'instant. */
  onGlisser?(idPage: number, emplacement: Emplacement): void
  /**
   * Menu d'ajout du « + » (QUIZZARD-228), rendu par l'écran : emplacement où il est ouvert, `null` s'il est fermé.
   * Absent pendant un déplacement : le « + » choisit alors directement le nouvel emplacement.
   */
  menuOuvertEn?: Emplacement | null
  /** `bouton` : bouton cliqué, près duquel le menu s'ouvre et qui reprend le focus. */
  onInserer(emplacement: Emplacement, bouton: HTMLButtonElement): void
}

function cle(element: ElementListe): string {
  return element.genre === 'PAGE_PDF' ? `pdf-${element.numeroPage}` : `page-${element.page.idPage}`
}

function estSelectionne(element: ElementListe, selection: Selection): boolean {
  return element.genre === 'PAGE_PDF'
    ? selection.genre === 'PAGE_PDF' && selection.numeroPage === element.numeroPage
    : selection.genre === 'PAGE_INSEREE' && selection.idPage === element.page.idPage
}

/**
 * Pages du cours dans l'ordre (élément 2 de E3), et un bouton « Insérer une page » dans chaque espace : au début, entre
 * deux pages et à la fin (élément 3). Ordre et emplacements : domaine (§5). Une page insérée se déplace aussi en la
 * glissant vers un espace (QUIZZARD-185).
 */
export function ListePages(props: Props) {
  const { nbPages, pages, selection, rendrePage, insertionAffichee, insertionDesactivee } = props
  const elements = listeAffichee(nbPages, pages)
  // emplacements[i] : espace juste avant elements[i] ; le dernier : espace après la fin.
  const emplacements = emplacementsInsertion(nbPages, pages)

  const bande = useRef<HTMLElement>(null)
  const { glissement, saisir, filtrerClic } = useGlisserPage({
    zone: bande,
    selecteurEspaces: '.bouton-inserer',
    actif: props.onGlisser !== undefined,
    estUtile: (idPage, i) => {
      const page = pages.find((p) => p.idPage === idPage)
      return page !== undefined && emplacementDeplacement(page, emplacements[i], pages) !== null
    },
    onDeposer: (idPage, i) => props.onGlisser?.(idPage, emplacements[i]),
  })
  const pageGlissee = glissement === null ? undefined : pages.find((p) => p.idPage === glissement.idPage)

  function nomDe(page: PageInseree): string {
    return page.type === 'QUIZ' ? page.titreQuiz ?? LIBELLES.pageQuiz : page.nomClassement ?? LIBELLES.pageClassement
  }

  function libelleInsertion(i: number): string {
    if (i === 0) return nbPages > 0 ? LIBELLES.insererAvant(1) : LIBELLES.insererPage
    const precedent = elements[i - 1]
    return precedent.genre === 'PAGE_PDF'
      ? LIBELLES.insererApres(precedent.numeroPage)
      : LIBELLES.insererApresInseree(nomDe(precedent.page))
  }

  function boutonInsertion(i: number) {
    const emplacement = emplacements[i]
    const { menuOuvertEn } = props
    const menu = menuOuvertEn === undefined ? {} : {
      'aria-haspopup': 'menu',
      'aria-expanded': menuOuvertEn?.numeroPage === emplacement.numeroPage && menuOuvertEn.ordre === emplacement.ordre,
    } as const
    return (
      <button
        type="button"
        className="bouton-inserer"
        data-cible={glissement?.cible === i || undefined}
        aria-label={libelleInsertion(i)}
        title={LIBELLES.insererPage}
        {...menu}
        disabled={insertionDesactivee}
        onClick={(evenement) => props.onInserer(emplacement, evenement.currentTarget)}
      >
        <span aria-hidden="true">+</span>
      </button>
    )
  }

  /** Page insérée : cadre qui se saisit, avec sa poignée (le bouton « Déplacer » sert au clavier). */
  function enrober(element: ElementListe, miniature: ReactNode) {
    if (element.genre === 'PAGE_PDF' || !insertionAffichee) return miniature
    const { idPage } = element.page
    return (
      <div
        className="miniature-cadre"
        data-glissee={glissement?.idPage === idPage || undefined}
        onPointerDown={(evenement) => saisir(evenement, idPage)}
        onClickCapture={filtrerClic}
      >
        {miniature}
        {props.onGlisser !== undefined && (
          <span className={CLASSE_POIGNEE} title={LIBELLES.glisser} aria-hidden="true"><Icone nom="poignee" taille={14} /></span>
        )}
      </div>
    )
  }

  return (
    <section
      ref={bande}
      className={glissement === null ? 'liste-pages' : 'liste-pages liste-pages-glissement'}
      aria-label={LIBELLES.pagesDuCours} aria-busy={insertionDesactivee || undefined}
    >
      <ol className="liste-pages-elements">
        {elements.map((element, i) => (
          <li key={cle(element)} className="liste-pages-element">
            {insertionAffichee && boutonInsertion(i)}
            {enrober(element, <MiniaturePage
              element={element}
              titreQuiz={element.genre === 'PAGE_INSEREE' ? element.page.titreQuiz : null}
              detail={element.genre === 'PAGE_INSEREE' ? props.detailsPages?.get(element.page.idPage) ?? null : null}
              selectionnee={estSelectionne(element, selection)}
              rendrePage={rendrePage}
              onSelectionner={() => props.onSelectionner(element.genre === 'PAGE_PDF'
                ? { genre: 'PAGE_PDF', numeroPage: element.numeroPage }
                : { genre: 'PAGE_INSEREE', idPage: element.page.idPage, titreQuiz: element.page.titreQuiz })}
            />)}
          </li>
        ))}
      </ol>
      {insertionAffichee && boutonInsertion(elements.length)}
      {/* Étiquette qui suit le pointeur ; décorative, le repère d'insertion est le « + » mis en évidence. */}
      {glissement !== null && pageGlissee !== undefined && (
        <span
          className={`miniature-glissee miniature-${pageGlissee.type === 'QUIZ' ? 'quiz' : 'classement'}`}
          style={{ left: glissement.x, top: glissement.y }}
          aria-hidden="true"
        >
          {nomDe(pageGlissee)}
        </span>
      )}
    </section>
  )
}
