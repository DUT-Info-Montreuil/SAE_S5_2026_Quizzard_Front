import { useRejoindreQuiz } from '../application/useRejoindreQuiz.ts'
import type { OptionsRejoindreQuiz } from '../application/useRejoindreQuiz.ts'
import { EcranRejoindre } from './EcranRejoindre.tsx'

interface PageRejoindreProps extends OptionsRejoindreQuiz {
  /** L'étudiant revient de E8 ou E9, son jeton refusé (QUIZZARD-226). */
  sessionExpiree?: boolean
}

/** Route de E7 « Rejoindre » : relie `useRejoindreQuiz` (chargement, envoi, jeton) et l'écran de présentation. */
export function PageRejoindre({ sessionExpiree = false, ...options }: PageRejoindreProps) {
  const { ecran, peutEntrer, changerSaisie, entrer, choisirSuggestion } = useRejoindreQuiz(options)
  return (
    <EcranRejoindre
      ecran={ecran}
      sessionExpiree={sessionExpiree}
      peutEntrer={peutEntrer}
      onSaisie={changerSaisie}
      onEntrer={entrer}
      onSuggestion={choisirSuggestion}
      onRecharger={() => location.reload()}
    />
  )
}
