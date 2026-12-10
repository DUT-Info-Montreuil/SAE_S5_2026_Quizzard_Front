import { useId } from 'react'
import { DUREE_QUIZ_MAX_SEC, DUREE_QUIZ_MIN_SEC } from '../domain/dureeQuiz.ts'
import { LIBELLES_QUIZ as L } from './libellesQuiz.ts'

interface ChampDureeQuizProps {
  valeur: number
  desactive?: boolean
  erreur?: string | null
  onChange(secondes: number): void
}

/** Durée par défaut du quiz (UC5), dans la barre du quiz de E3, à côté de « Mode » (libellé absent de la maquette). */
export function ChampDureeQuiz({ valeur, desactive = false, erreur, onChange }: ChampDureeQuizProps) {
  const id = useId()
  const idErreur = useId()
  return (
    <div className="champ-duree-quiz">
      <label htmlFor={id} className="segments-legende">{L.dureeQuiz}</label>
      <input
        id={id}
        className="champ-delai"
        type="text"
        inputMode="numeric"
        value={valeur}
        readOnly={desactive}
        aria-invalid={erreur ? true : undefined}
        aria-describedby={erreur ? idErreur : undefined}
        title={L.bornesDelai(DUREE_QUIZ_MIN_SEC, DUREE_QUIZ_MAX_SEC)}
        onChange={(e) => onChange(Number(e.target.value.replace(/\D/g, '') || '0'))}
      />
      <span aria-hidden="true">s</span>
      {erreur && <p id={idErreur} className="erreur-deroule" role="alert">{erreur}</p>}
    </div>
  )
}
