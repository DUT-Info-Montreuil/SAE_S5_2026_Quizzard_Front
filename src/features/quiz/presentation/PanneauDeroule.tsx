import { useId } from 'react'
import { Icone } from '../../../shared/ui/Icone.tsx'
import { DELAI_PASSAGE_MAX_SEC, DELAI_PASSAGE_MIN_SEC } from '../domain/deroule.ts'
import { basculerEcran, changerDelaiEcran, DELAI_ECRAN_MAX_SEC } from '../domain/questionEditee.ts'
import type { DerouleQuiz, EcranIntermediaireEdite } from '../domain/questionEditee.ts'
import './EditeurQuiz.css'
import { LIBELLES_QUIZ as L } from './libellesQuiz.ts'
import { Segments } from './Segments.tsx'

interface PanneauDerouleProps {
  deroule: DerouleQuiz
  lectureSeule?: boolean
  /** Erreur du délai de passage (élément 15) ; absente si le délai est valide. */
  erreurPassage?: string
  /** Erreur des écrans de la question (élément 16). */
  erreurEcrans?: string
  onDeroule(deroule: DerouleQuiz): void
}

const entier = (texte: string) => Number(texte.replace(/\D/g, '') || '0')

function detailEcran(ecran: EcranIntermediaireEdite): string {
  if (!ecran.actif) return L.desactive
  return ecran.delaiSec === 0 ? L.aLaCloture : L.delai(ecran.delaiSec)
}

/**
 * « Après la question » (éléments 15 et 16 de E3) : passage manuel ou automatique avec son délai, puis écrans
 * intermédiaires de la question, dans l'ordre d'affichage, avec leur délai après la clôture (UC14).
 */
export function PanneauDeroule({ deroule, lectureSeule = false, erreurPassage, erreurEcrans, onDeroule }: PanneauDerouleProps) {
  const idDelai = useId()
  const idErreurPassage = useId()
  const idErreurEcrans = useId()

  return (
    <section className="carte-reglages" aria-label={L.apresQuestion}>
      <div className="ligne-reglage">
        <span className="carte-reglages-titre" aria-hidden="true">
          <Icone nom="lecture" taille={14} />
          {L.apresQuestion}
        </span>
        <Segments
          legende={L.apresQuestion}
          desactive={lectureSeule}
          valeur={deroule.passage}
          options={[{ valeur: 'MANUEL', libelle: L.manuel }, { valeur: 'AUTO', libelle: L.auto }]}
          onChange={(passage) => onDeroule({ ...deroule, passage })}
        />
      </div>
      {deroule.passage === 'AUTO' && (
        <div className="ligne-reglage">
          <label htmlFor={idDelai}>{L.delaiPassage}</label>
          <input
            id={idDelai}
            className="champ-delai"
            type="text"
            inputMode="numeric"
            value={deroule.delaiPassageAutoSec}
            readOnly={lectureSeule}
            aria-invalid={erreurPassage !== undefined || undefined}
            aria-describedby={erreurPassage === undefined ? undefined : idErreurPassage}
            title={L.bornesDelai(DELAI_PASSAGE_MIN_SEC, DELAI_PASSAGE_MAX_SEC)}
            onChange={(e) => onDeroule({ ...deroule, delaiPassageAutoSec: entier(e.target.value) })}
          />
        </div>
      )}
      {erreurPassage !== undefined && <p id={idErreurPassage} className="erreur-deroule" role="alert">{erreurPassage}</p>}
      {/* TODO(UC14): réordonner les écrans à la poignée (maquette) ; l'ordre suit l'activation en attendant. */}
      <ul className="liste-ecrans" aria-describedby={erreurEcrans === undefined ? undefined : idErreurEcrans}>
        {deroule.ecrans.map((ecran) => (
          <li key={ecran.type} className={ecran.actif ? 'ligne-ecran' : 'ligne-ecran ligne-ecran-inactif'}>
            <Icone nom="poignee" taille={14} className="ligne-ecran-poignee" />
            <button
              type="button"
              role="checkbox"
              className="case-bonne"
              aria-checked={ecran.actif}
              aria-label={L.afficherEcran(L.ecrans[ecran.type])}
              disabled={lectureSeule}
              onClick={() => onDeroule(basculerEcran(deroule, ecran.type))}
            >
              {ecran.actif && <Icone nom="coche" taille={14} />}
            </button>
            <span className="ligne-ecran-nom" aria-hidden="true">{L.ecrans[ecran.type]}</span>
            {ecran.actif && !lectureSeule
              ? (
                <input
                  className="champ-delai"
                  type="text"
                  inputMode="numeric"
                  aria-label={L.delaiEcran(L.ecrans[ecran.type])}
                  title={L.bornesDelai(0, DELAI_ECRAN_MAX_SEC)}
                  value={ecran.delaiSec}
                  onChange={(e) => onDeroule(changerDelaiEcran(deroule, ecran.type, entier(e.target.value)))}
                />
              )
              : <span className="ligne-ecran-detail">{detailEcran(ecran)}</span>}
          </li>
        ))}
      </ul>
      {erreurEcrans !== undefined && <p id={idErreurEcrans} className="erreur-deroule" role="alert">{erreurEcrans}</p>}
    </section>
  )
}
