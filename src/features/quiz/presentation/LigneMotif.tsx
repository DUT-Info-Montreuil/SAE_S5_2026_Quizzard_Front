import { useId, useRef, useState } from 'react'
import { Icone } from '../../../shared/ui/Icone.tsx'
import { EXEMPLE_MAX, MOTIF_MAX } from '../domain/contenuQuestion.ts'
import type { ActionContenu, ModeMotif, MotifEdite } from '../domain/contenuQuestion.ts'
import { LIBELLES_QUIZ as L } from './libellesQuiz.ts'
import { Segments } from './Segments.tsx'

export type TestMotif = (motif: string, mode: ModeMotif, exemple: string) => Promise<{ ok: true, correspond: boolean } | { ok: false, message: string }>

interface LigneMotifProps {
  motif: MotifEdite
  /** Rang affiché, à partir de 1. */
  rang: number
  desactive: boolean
  peutRetirer: boolean
  /** Message du back sous la ligne (`422` sur ce motif). */
  erreur?: string
  onAction(action: ActionContenu): void
  /** Absent : pas de « test d'un exemple ». */
  onTester?: TestMotif
}

/** Résultat d'un test, avec ce qui a été testé : il n'est plus affiché dès que le motif, son mode ou l'exemple change. */
type Test =
  | { motif: string, mode: ModeMotif, exemple: string, etat: 'EN_COURS' }
  | { motif: string, mode: ModeMotif, exemple: string, etat: 'RESULTAT', correspond: boolean }
  | { motif: string, mode: ModeMotif, exemple: string, etat: 'ERREUR', message: string }

/**
 * Un motif de réponse libre (élément 13) : texte, mode « Texte » ou « Expression régulière », et « test d'un exemple »
 * (`POST /api/motifs/test`, sans écriture). L'expression n'est jamais exécutée par le navigateur : le serveur la compile.
 */
export function LigneMotif({ motif: m, rang, desactive, peutRetirer, erreur, onAction, onTester }: LigneMotifProps) {
  const idErreur = useId()
  const idExemple = useId()
  const [exemple, setExemple] = useState('')
  const [ouvert, setOuvert] = useState(false)
  const [test, setTest] = useState<Test | null>(null)
  // Un seul test compte : la réponse d'un test précédent est ignorée.
  const dernierTest = useRef(0)

  async function tester() {
    if (!onTester) return
    const demande = { motif: m.motif, mode: m.mode, exemple }
    const numero = ++dernierTest.current
    setTest({ ...demande, etat: 'EN_COURS' })
    const resultat = await onTester(m.motif, m.mode, exemple)
    if (numero !== dernierTest.current) return
    setTest(resultat.ok
      ? { ...demande, etat: 'RESULTAT', correspond: resultat.correspond }
      : { ...demande, etat: 'ERREUR', message: resultat.message })
  }

  const aJour = test !== null && test.motif === m.motif && test.mode === m.mode && test.exemple === exemple

  return (
    <li className="ligne-motif">
      <div className="ligne-motif-saisie">
        <input
          className="champ"
          aria-label={L.motif(rang)}
          aria-invalid={erreur !== undefined || undefined}
          aria-describedby={erreur === undefined ? undefined : idErreur}
          maxLength={MOTIF_MAX}
          value={m.motif}
          readOnly={desactive}
          onChange={(e) => onAction({ type: 'MOTIF', id: m.id, valeur: e.target.value })}
        />
        {peutRetirer && !desactive && (
          <button type="button" className="bouton-icone" aria-label={L.retirerMotif(rang)} onClick={() => onAction({ type: 'RETIRER_MOTIF', id: m.id })}>
            <Icone nom="croix" taille={14} />
          </button>
        )}
      </div>
      <div className="ligne-motif-options">
        <Segments<ModeMotif>
          legende={L.modeMotif(rang)}
          desactive={desactive}
          valeur={m.mode}
          options={[{ valeur: 'SIMPLE', libelle: L.modes.SIMPLE }, { valeur: 'REGEX', libelle: L.modes.REGEX }]}
          onChange={(mode) => onAction({ type: 'MODE_MOTIF', id: m.id, mode })}
        />
        {onTester && (
          <button
            type="button"
            className="bouton-secondaire bouton-petit"
            aria-expanded={ouvert}
            aria-controls={idExemple}
            aria-label={L.testerMotif(rang)}
            disabled={m.motif.trim() === ''}
            onClick={() => setOuvert(!ouvert)}
          >
            {L.tester}
          </button>
        )}
      </div>
      {erreur !== undefined && <p id={idErreur} className="erreur-ligne">{erreur}</p>}
      {onTester && ouvert && (
        <div id={idExemple} className="ligne-motif-test">
          <input
            className="champ"
            aria-label={L.exempleMotif(rang)}
            placeholder={L.exemple}
            maxLength={EXEMPLE_MAX}
            value={exemple}
            onChange={(e) => setExemple(e.target.value)}
          />
          <button type="button" className="bouton-secondaire bouton-petit" disabled={m.motif.trim() === '' || test?.etat === 'EN_COURS'} onClick={() => void tester()}>
            {L.tester}
          </button>
          <p className="ligne-motif-resultat" role="status">
            {aJour && test.etat === 'EN_COURS' && L.testEnCours}
            {aJour && test.etat === 'RESULTAT' && (
              <>
                <Icone nom={test.correspond ? 'coche' : 'croix'} taille={14} />
                {test.correspond ? L.correspond : L.neCorrespondPas}
              </>
            )}
            {aJour && test.etat === 'ERREUR' && test.message}
          </p>
        </div>
      )}
    </li>
  )
}
