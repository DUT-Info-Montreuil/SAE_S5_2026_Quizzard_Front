import { Link } from 'react-router'
import { Icone } from '../../../shared/ui/Icone.tsx'
import { LogoIut } from '../../../shared/ui/LogoIut.tsx'
import { anneeDeLaDate, formaterDateCourte, libelleSeance } from '../domain/formats.ts'
import type { FiltreNote, FiltresSeances, SeanceResumee } from '../domain/resultat.ts'
import { LIBELLES_RESULTATS as L } from './libellesResultats.ts'

interface Props {
  /** Titre du cours, fourni par l'assemblage (`app`) ; absent : « Résultats » seul. */
  titreCours: string | null
  archive: boolean
  /** Écran précédent : la liste des séances depuis E10, « Mes cours » depuis cette liste (QUIZZARD-191). */
  retour: { vers: string, libelle: string }
  /** Filtres et sélecteur de séance (élément 1) : affichés seulement quand l'historique est lu et non vide. */
  historique?: {
    filtres: FiltresSeances
    jours: readonly string[]
    etudiant: string
    /** Séances qui passent les filtres, de la plus récente à la plus ancienne. */
    seances: readonly SeanceResumee[]
    /** Année de la séance la plus récente : les autres années sont écrites dans le sélecteur. */
    anneeReference: number
    idSelectionne: number | null
    onNote(note: FiltreNote): void
    onJour(jour: string | null): void
    onEtudiant(texte: string): void
    onSeance(idSession: number): void
  }
}

/**
 * En-tête de E10 et de la liste des séances : retour, « Résultats · titre du cours » et, quand l'historique est lu, les filtres « Noté »,
 * « Étudiant… », « Date » et le sélecteur de séance (élément 1). Chaque contrôle a une étiquette (visuellement cachée :
 * la maquette les montre par leur valeur). « Étudiant… » filtre les lignes du tableau des participants (plan UC17, Q1).
 */
export function EnteteResultats({ titreCours, archive, retour, historique }: Props) {
  return (
    <header className="resultats-entete">
      <LogoIut />
      <Link className="resultats-retour" to={retour.vers}><Icone nom="retour" /> {retour.libelle}</Link>
      <h1 className="resultats-titre-page">
        {L.resultats}{titreCours !== null && <> · {titreCours}</>}
      </h1>
      {archive && <span className="resultats-etiquette">{L.coursArchive}</span>}
      {historique !== undefined && (
        <form className="resultats-filtres" role="search" onSubmit={(evenement) => evenement.preventDefault()}>
          <label>
            <span className="visuellement-cache">{L.filtreNote}</span>
            <select value={historique.filtres.note} onChange={(e) => historique.onNote(e.target.value as FiltreNote)}>
              <option value="TOUTES">{L.noteToutes}</option>
              <option value="NOTEES">{L.noteNotees}</option>
              <option value="NON_NOTEES">{L.noteNonNotees}</option>
            </select>
          </label>
          <label>
            <span className="visuellement-cache">{L.filtreEtudiant}</span>
            <input
              type="search"
              value={historique.etudiant}
              placeholder={L.etudiantPlaceholder}
              autoComplete="off"
              onChange={(e) => historique.onEtudiant(e.target.value)}
            />
          </label>
          <label>
            <span className="visuellement-cache">{L.filtreDate}</span>
            <select value={historique.filtres.jour ?? ''} onChange={(e) => historique.onJour(e.target.value === '' ? null : e.target.value)}>
              <option value="">{L.dateToutes}</option>
              {historique.jours.map((jour) => (
                <option key={jour} value={jour}>{formaterDateCourte(jour, anneeDeLaDate(jour) !== historique.anneeReference)}</option>
              ))}
            </select>
          </label>
          <label>
            <span className="visuellement-cache">{L.filtreSeance}</span>
            <select
              className="resultats-choix-seance"
              value={historique.idSelectionne ?? ''}
              disabled={historique.seances.length === 0}
              onChange={(e) => historique.onSeance(Number(e.target.value))}
            >
              {historique.seances.length === 0 && <option value="">{L.aucuneSeanceListee}</option>}
              {historique.seances.map((s) => (
                <option key={s.idSession} value={s.idSession}>{libelleSeance(s, historique.anneeReference)}</option>
              ))}
            </select>
          </label>
        </form>
      )}
    </header>
  )
}
