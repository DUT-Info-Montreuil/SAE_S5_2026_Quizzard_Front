import { forwardRef, useId, useState } from 'react'
import type { FormEvent } from 'react'
import { MODES_MOTIF, MOTIF_MAX } from '../domain/correction.ts'
import type { ModeMotif, MotifQuestion } from '../domain/correction.ts'
import type { EtatTest } from '../application/useCorrection.ts'
import { LIBELLES_CORRECTION as L } from './libellesCorrection.ts'

interface Props {
  enonce: string
  motifs: readonly MotifQuestion[]
  test: EtatTest
  /** Lance le test d'un motif (élément 4) : il propose « Valider », rien n'est enregistré. */
  onTester(motif: string, mode: ModeMotif): void
}

function MessageTest({ test }: { test: EtatTest }) {
  switch (test.phase) {
    case 'EN_COURS': return <>{L.testEnCours}</>
    case 'FAIT': return <>{test.nbAcceptes === 0 ? L.testAucun : L.testFait(test.nbAcceptes, test.nbProposes)}</>
    case 'ERREUR': return <>{test.erreur.message}</>
    case 'AUCUN': return null
  }
}

/**
 * Question de la correction : énoncé et motifs acceptés en lecture seule (élément 1) et test d'un motif supplémentaire
 * (élément 4). Le motif testé n'est jamais exécuté par le navigateur : le serveur le compile (moteur à temps linéaire,
 * 500 caractères au plus) et renvoie les groupes qu'il accepte. Le titre reçoit le focus à l'ouverture.
 */
export const QuestionCorrection = forwardRef<HTMLHeadingElement, Props>(function QuestionCorrection(
  { enonce, motifs, test, onTester }, titre,
) {
  const idMotif = useId()
  const idMode = useId()
  const [motif, setMotif] = useState('')
  const [mode, setMode] = useState<ModeMotif>('SIMPLE')

  function soumettre(evenement: FormEvent) {
    evenement.preventDefault()
    onTester(motif, mode)
  }

  return (
    <div className="correction-question">
      <h2 id="titre-question" ref={titre} tabIndex={-1} className="correction-enonce">{enonce}</h2>

      <div className="correction-motifs">
        <span>{L.motifs} :</span>
        {motifs.length === 0
          ? <span className="correction-motif-aucun">{L.aucunMotif}</span>
          : (
            <ul>
              {motifs.map((m, i) => (
                // Liste sans identifiant : l'ordre du serveur suffit (lecture seule).
                <li key={i} className="correction-motif">
                  {m.mode === 'REGEX' ? `/${m.motif}/` : m.motif}
                  <span className="visuellement-cache"> ({m.mode === 'REGEX' ? L.motifRegex : L.motifTexte})</span>
                </li>
              ))}
            </ul>
          )}
      </div>

      <form className="correction-test" onSubmit={soumettre}>
        <label className="visuellement-cache" htmlFor={idMotif}>{L.champMotif}</label>
        <input
          id={idMotif}
          className="correction-champ"
          value={motif}
          maxLength={MOTIF_MAX}
          placeholder={L.champMotif}
          onChange={(e) => setMotif(e.target.value)}
        />
        <fieldset className="correction-mode" aria-labelledby={idMode}>
          <legend id={idMode} className="visuellement-cache">{L.modeMotif}</legend>
          {MODES_MOTIF.map((valeur) => (
            <label key={valeur}>
              <input type="radio" name={idMode} value={valeur} checked={mode === valeur} onChange={() => setMode(valeur)} />
              {L.modes[valeur]}
            </label>
          ))}
        </fieldset>
        <button type="submit" className="correction-lien-bouton" disabled={motif.trim() === '' || test.phase === 'EN_COURS'}>
          + {L.testerMotif}
        </button>
        <p className="correction-test-resultat" role="status"><MessageTest test={test} /></p>
      </form>
    </div>
  )
})
