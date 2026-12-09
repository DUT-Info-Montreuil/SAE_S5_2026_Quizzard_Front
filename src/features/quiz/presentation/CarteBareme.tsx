import { useId } from 'react'
import { Icone } from '../../../shared/ui/Icone.tsx'
import { dureeDuQuiz, DUREE_MAX, POINTS_MAX_MAX } from '../domain/bareme.ts'
import type { ActionBareme, BaremeEnregistre, ErreursBareme } from '../domain/bareme.ts'
import { MESSAGES_CONTENU } from '../domain/erreursContenu.ts'
import { DUREES_PROPOSEES } from '../domain/questionEditee.ts'
import type { QuestionEditee } from '../domain/questionEditee.ts'
import './EditeurQuiz.css'
import { LIBELLES_QUIZ as L } from './libellesQuiz.ts'
import { Segments } from './Segments.tsx'

interface CarteBaremeProps {
  question: QuestionEditee
  /** Barème du serveur : `modifiable` et durée du quiz. Absent : barème libre, durée du quiz sans valeur. */
  bareme?: BaremeEnregistre
  /** Saisie figée : enregistrement en cours, ou lecture seule. */
  desactive?: boolean
  /** Messages sous les champs fautifs : contrôle du navigateur et refus du serveur (`422`). */
  erreurs?: ErreursBareme
  onAction(action: ActionBareme): void
}

const FORMAT_POINTS = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 })

/** Interrupteur (rôle `switch`) : « Décroissance… », « Points partiels ». */
function Interrupteur({ libelle, actif, desactive, aria, onBasculer }: {
  libelle: string, actif: boolean, desactive: boolean, aria?: string, onBasculer(): void
}) {
  const id = useId()
  return (
    <div className="ligne-reglage">
      <span id={id}>{libelle}</span>
      <button
        type="button"
        role="switch"
        className="interrupteur"
        aria-checked={actif}
        aria-labelledby={id}
        aria-describedby={aria}
        disabled={desactive}
        onClick={onBasculer}
      />
    </div>
  )
}

/**
 * Carte « Barème » de E3 (UC13) : points maximum et deux interrupteurs (élément 12), durée maximale de la question
 * (élément 8). Les bornes sont celles du back ; le serveur fait foi, le navigateur évite un envoi inutile et affiche le
 * message du dossier sous le champ. Une durée vide reprend celle du quiz. Quiz en séance : tout est figé.
 */
export function CarteBareme({ question: q, bareme, desactive = false, erreurs = {}, onAction }: CarteBaremeProps) {
  const idPoints = useId()
  const idDuree = useId()
  const idErreurPoints = useId()
  const idErreurDuree = useId()
  const idErreurPartiels = useId()
  const idSansObjet = useId()
  const enSeance = bareme !== undefined && !bareme.modifiable
  const fige = desactive || enSeance
  const libre = q.type === 'REPONSE_LIBRE'
  const quiz = bareme === undefined ? null : dureeDuQuiz(bareme)

  return (
    <section className="carte-reglages" aria-labelledby={`${idPoints}-titre`}>
      <h2 id={`${idPoints}-titre`} className="carte-reglages-titre">
        <Icone nom="eclair" taille={16} />
        {L.bareme}
      </h2>

      {enSeance && <p className="bandeau-question bandeau-question-jouee">{MESSAGES_CONTENU.quizEnSeance}</p>}

      <div className="ligne-reglage">
        <label htmlFor={idPoints}>{L.pointsMax}</label>
        <input
          id={idPoints}
          className="champ-points"
          type="text"
          inputMode="numeric"
          // « 1 000 » comme sur la maquette ; seuls les chiffres saisis sont gardés.
          value={FORMAT_POINTS.format(q.pointsMax)}
          maxLength={String(POINTS_MAX_MAX).length + 2}
          readOnly={fige}
          aria-invalid={erreurs.pointsMax !== undefined || undefined}
          aria-describedby={erreurs.pointsMax === undefined ? undefined : idErreurPoints}
          onChange={(e) => onAction({ type: 'POINTS_MAX', valeur: Number(e.target.value.replace(/\D/g, '') || '0') })}
        />
      </div>
      {erreurs.pointsMax !== undefined && <p id={idErreurPoints} className="erreur-ligne">{erreurs.pointsMax}</p>}

      <Interrupteur
        libelle={L.decroissance}
        actif={q.decroissance}
        desactive={fige}
        onBasculer={() => onAction({ type: 'BASCULER_DECROISSANCE' })}
      />
      <Interrupteur
        libelle={L.pointsPartiels}
        actif={q.pointsPartiels}
        // Une réponse libre est notée en tout ou rien : la case est désactivée (dossier UC13).
        desactive={fige || libre}
        aria={libre ? idSansObjet : erreurs.pointsPartiels === undefined ? undefined : idErreurPartiels}
        onBasculer={() => onAction({ type: 'BASCULER_POINTS_PARTIELS' })}
      />
      {libre && <p id={idSansObjet} className="note-reglage">{L.pointsPartielsSansObjet}</p>}
      {erreurs.pointsPartiels !== undefined && <p id={idErreurPartiels} className="erreur-ligne">{erreurs.pointsPartiels}</p>}

      <div className="ligne-reglage">
        <label htmlFor={idDuree}>{L.dureeMax}</label>
        <span className="champ-duree">
          <input
            id={idDuree}
            className="champ-points champ-duree-saisie"
            type="text"
            inputMode="numeric"
            // Vide : la question reprend la durée du quiz (dossier UC5, « Durée du quiz (30 s) »).
            value={q.dureeSec === null ? '' : String(q.dureeSec)}
            placeholder={L.dureeDuQuiz(quiz)}
            maxLength={String(DUREE_MAX).length}
            readOnly={fige}
            aria-invalid={erreurs.dureeSec !== undefined || undefined}
            aria-describedby={erreurs.dureeSec === undefined ? undefined : idErreurDuree}
            onChange={(e) => {
              const chiffres = e.target.value.replace(/\D/g, '')
              onAction({ type: 'DUREE', valeur: chiffres === '' ? null : Number(chiffres) })
            }}
          />
          <span aria-hidden="true">{L.secondes}</span>
        </span>
      </div>
      {erreurs.dureeSec !== undefined && <p id={idErreurDuree} className="erreur-ligne">{erreurs.dureeSec}</p>}
      <Segments
        className="segments-durees"
        legende={L.dureesProposees}
        desactive={fige}
        valeur={q.dureeSec === null ? '' : String(q.dureeSec)}
        options={DUREES_PROPOSEES.map((d) => ({ valeur: String(d), libelle: L.duree(d) }))}
        onChange={(v) => onAction({ type: 'DUREE', valeur: Number(v) })}
      />
    </section>
  )
}
