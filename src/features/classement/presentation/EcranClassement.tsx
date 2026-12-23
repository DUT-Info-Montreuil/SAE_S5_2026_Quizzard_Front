import { Icone } from '../../../shared/ui/Icone.tsx'
import { LogoIut } from '../../../shared/ui/LogoIut.tsx'
import { annoncerClassement, separerPodium, titreClassement } from '../domain/classement.ts'
import type { ClassementAffiche } from '../domain/classement.ts'
import './classement.css'
import { LIBELLES_CLASSEMENT as L } from './libellesClassement.ts'
import { Podium } from './Podium.tsx'
import { SuiteClassement } from './SuiteClassement.tsx'

interface Props {
  classement: ClassementAffiche
  /** Bandeau discret : le classement affiché peut ne plus être à jour (la relecture continue). */
  connexionPerdue?: boolean
  /** Ouvert depuis une page du cours (E13) : « Page suivante du cours » au lieu de « Retour au quiz » (QUIZZARD-181). */
  versCours?: boolean
  /** « Retour au quiz » ou « Page suivante du cours » (E6-5) : reprend la présentation. */
  onPageSuivante(): void
}

/**
 * E6 « Classement », projeté en salle (UC11) : composant de présentation, le classement vient du hook
 * `useClassementEnDirect`. Titre « simple » ou « cumulé » avec le quiz classé (E6-1), podium animé (E6-2), évolution
 * (E6-3), suite défilante (E6-4), « Retour au quiz » (E6-5). Pseudonymes et scores seulement : aucune identité
 * d'étudiant (CLAUDE.md, règle 6).
 */
export function EcranClassement({ classement, connexionPerdue = false, versCours = false, onPageSuivante }: Props) {
  const { podium, suite } = separerPodium(classement.lignes)
  const vide = classement.lignes.length === 0

  return (
    <main className="ecran-classement">
      {connexionPerdue && <p className="classement-bandeau" role="alert">{L.connexionPerdue}</p>}
      <div className="classement-gauche">
        <header className="classement-entete">
          <h1 className="classement-titre">{titreClassement(classement.cumule)}</h1>
          <p className="classement-sous-titre">
            {classement.titre} · {L.participants(classement.nombreParticipants)}
          </p>
        </header>
        {/* Sans participant (fiche UC11, point 8), puis sans question close : deux messages distincts. */}
        {vide
          ? <p className="classement-vide">{classement.nombreParticipants === 0 ? L.aucunParticipant : L.vide}</p>
          : <Podium podium={podium} />}
      </div>
      <div className="classement-droite">
        {!vide && <SuiteClassement lignes={suite} />}
        <footer className="classement-pied">
          <LogoIut />
          <button type="button" className="classement-bouton" onClick={onPageSuivante}>
            <Icone nom="ouvrir" />
            {versCours ? L.pageSuivante : L.retourQuiz}
          </button>
        </footer>
      </div>
      {/* Annonce discrète : le trio de tête et le nombre de participants, jamais chaque ligne (docs/DESIGN.md §3). */}
      <p className="visuellement-cache" role="status" aria-live="polite">{annoncerClassement(classement)}</p>
    </main>
  )
}
