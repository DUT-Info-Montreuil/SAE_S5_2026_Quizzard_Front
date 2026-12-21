import { useId, useState } from 'react'
import { Icone } from '../../../shared/ui/Icone.tsx'
import {
  ELEMENT_PAIRE_MAX, ENONCE_MAX, LIBELLE_MAX, MOTIFS_MAX, MOTIFS_MIN, PAIRES_MAX, PAIRES_MIN, PROPOSITIONS_MAX,
  PROPOSITIONS_MIN, reponsesSaisies,
} from '../domain/contenuQuestion.ts'
import type { ApercuImage } from '../application/etatContenus.ts'
import type { ActionContenu, CibleImageReponse, ContenuEdite, TypeQuestion } from '../domain/contenuQuestion.ts'
import './EditeurQuiz.css'
import { DialogueChangementType } from './DialogueChangementType.tsx'
import { ImageReponse } from './ImageReponse.tsx'
import { LIBELLES_QUIZ as L } from './libellesQuiz.ts'
import { LigneMotif } from './LigneMotif.tsx'
import type { TestMotif } from './LigneMotif.tsx'
import { Segments } from './Segments.tsx'

interface CarteContenuQuestionProps {
  contenu: ContenuEdite
  /** Saisie figée : enregistrement ou envoi de l'image en cours, ou lecture seule. */
  desactive?: boolean
  /** Messages du back sous les lignes fautives (`422`), par identifiant local de ligne. */
  erreursLignes?: Readonly<Record<number, string>>
  onAction(action: ActionContenu): void
  /** « Test d'un exemple » des motifs (élément 13) ; absent : pas de test. */
  onTesterMotif?: TestMotif
  /** Image d'une proposition ou d'un élément à relier choisie (QUIZZARD-147) ; absent : pas d'image sur les réponses. */
  onChoisirImage?(cible: CibleImageReponse, fichier: File): void
  /** Aperçus des images, par `idImage`. */
  apercus?: Readonly<Record<number, ApercuImage>>
  /** Fichier refusé ou envoi échoué pour l'image d'une réponse : sous cette réponse. */
  erreurImageReponse?: { cible: CibleImageReponse, message: string } | null
}

const lettre = (i: number) => String.fromCharCode(65 + i)
const ICONES_TYPE = { QCM: 'liste', POINTS_A_RELIER: 'lien', REPONSE_LIBRE: 'texte' } as const

/**
 * Carte « contenu » de la question (E3, UC4) : type (élément 5), énoncé (6), réponses (7) et motifs de réponse libre
 * (13). Les limites de longueur sont celles du back ; le serveur fait foi. Changer de type après avoir saisi des
 * réponses demande une confirmation (elles seraient effacées).
 */
export function CarteContenuQuestion({
  contenu: c, desactive = false, erreursLignes = {}, onAction, onTesterMotif, onChoisirImage, apercus = {},
  erreurImageReponse = null,
}: CarteContenuQuestionProps) {
  const idEnonce = useId()
  const [typeDemande, setTypeDemande] = useState<TypeQuestion | null>(null)

  /** Contrôle de l'image d'une réponse ; rien sans `onChoisirImage`. */
  function imageDe(cible: CibleImageReponse, reponse: string, image: ContenuEdite['image']) {
    if (onChoisirImage === undefined) return null
    return (
      <ImageReponse
        reponse={reponse}
        image={image}
        apercu={image === null ? undefined : apercus[image.idImage]}
        desactive={desactive}
        onChoisir={(fichier) => onChoisirImage(cible, fichier)}
        onRetirer={() => onAction({ type: 'IMAGE_REPONSE', cible, valeur: null })}
      />
    )
  }
  /** Message du dernier envoi d'image refusé pour cette ligne (proposition ou paire). */
  const erreurImage = (id: number) => erreurImageReponse !== null && erreurImageReponse.cible.id === id
    ? erreurImageReponse.message
    : null

  function choisirType(type: TypeQuestion) {
    if (type === c.type) return
    if (reponsesSaisies(c)) setTypeDemande(type)
    else onAction({ type: 'TYPE', valeur: type })
  }

  return (
    <section className="carte-reglages" aria-label={L.typeQuestion}>
      <Segments<TypeQuestion>
        className="segments-pleins"
        legende={L.typeQuestion}
        desactive={desactive}
        valeur={c.type}
        options={(['QCM', 'POINTS_A_RELIER', 'REPONSE_LIBRE'] as const).map((type) => ({
          valeur: type,
          libelle: (
            <>
              <Icone nom={ICONES_TYPE[type]} taille={14} />
              <span aria-hidden="true">{L.types[type]}</span>
              <span className="visuellement-cache">{L.typesLongs[type]}</span>
            </>
          ),
        }))}
        onChange={choisirType}
      />

      <label className="visuellement-cache" htmlFor={idEnonce}>{L.enonce}</label>
      <input
        id={idEnonce}
        className="champ"
        value={c.enonce}
        placeholder={L.enonce}
        maxLength={ENONCE_MAX}
        readOnly={desactive}
        required
        onChange={(e) => onAction({ type: 'ENONCE', valeur: e.target.value })}
      />

      {c.type === 'QCM' && (
        <ul className="liste-reponses" aria-label={L.reponses}>
          {c.propositions.map((p, i) => (
            <li key={p.id} className="ligne-reponse-erreur">
              <div className="ligne-reponse">
                <span className={`lettre-reponse reponse-${i % 4}`} aria-hidden="true">{lettre(i)}</span>
                <button
                  type="button"
                  role="checkbox"
                  className="case-bonne"
                  aria-checked={p.correcte}
                  aria-label={L.marquerBonne(lettre(i))}
                  disabled={desactive}
                  onClick={() => onAction({ type: 'BASCULER_CORRECTE', id: p.id })}
                >
                  {p.correcte && <Icone nom="coche" taille={14} />}
                </button>
                <input
                  className="champ"
                  aria-label={L.proposition(lettre(i))}
                  aria-invalid={p.id in erreursLignes || undefined}
                  aria-describedby={p.id in erreursLignes ? `${idEnonce}-p${p.id}` : undefined}
                  maxLength={LIBELLE_MAX}
                  value={p.libelle}
                  readOnly={desactive}
                  onChange={(e) => onAction({ type: 'PROPOSITION', id: p.id, libelle: e.target.value })}
                />
                {imageDe({ genre: 'PROPOSITION', id: p.id }, L.reponseProposition(lettre(i)), p.image)}
                {c.propositions.length > PROPOSITIONS_MIN && !desactive && (
                  <button
                    type="button"
                    className="bouton-icone"
                    aria-label={L.retirerProposition(lettre(i))}
                    onClick={() => onAction({ type: 'RETIRER_PROPOSITION', id: p.id })}
                  >
                    <Icone nom="croix" taille={14} />
                  </button>
                )}
              </div>
              {p.id in erreursLignes && <p id={`${idEnonce}-p${p.id}`} className="erreur-ligne">{erreursLignes[p.id]}</p>}
              {erreurImage(p.id) !== null && <p className="erreur-ligne" role="alert">{erreurImage(p.id)}</p>}
            </li>
          ))}
          {c.propositions.length < PROPOSITIONS_MAX && !desactive && (
            <li>
              <button type="button" className="bouton-ajout" onClick={() => onAction({ type: 'AJOUTER_PROPOSITION' })}>
                {L.ajouterProposition}
              </button>
            </li>
          )}
        </ul>
      )}

      {c.type === 'POINTS_A_RELIER' && (
        <ul className="liste-reponses" aria-label={L.reponses}>
          {c.paires.map((p, i) => (
            <li key={p.id} className="ligne-reponse-erreur">
              <div className="ligne-paire">
                <input
                  className="champ"
                  aria-label={L.gauche(i + 1)}
                  aria-invalid={p.id in erreursLignes || undefined}
                  aria-describedby={p.id in erreursLignes ? `${idEnonce}-p${p.id}` : undefined}
                  maxLength={ELEMENT_PAIRE_MAX}
                  value={p.gauche}
                  readOnly={desactive}
                  onChange={(e) => onAction({ type: 'PAIRE', id: p.id, cote: 'gauche', valeur: e.target.value })}
                />
                {imageDe({ genre: 'PAIRE', id: p.id, cote: 'gauche' }, L.reponseElement(i + 1, 'gauche'), p.imageGauche)}
                <span aria-hidden="true">→</span>
                <input
                  className="champ"
                  aria-label={L.droite(i + 1)}
                  aria-invalid={p.id in erreursLignes || undefined}
                  aria-describedby={p.id in erreursLignes ? `${idEnonce}-p${p.id}` : undefined}
                  maxLength={ELEMENT_PAIRE_MAX}
                  value={p.droite}
                  readOnly={desactive}
                  onChange={(e) => onAction({ type: 'PAIRE', id: p.id, cote: 'droite', valeur: e.target.value })}
                />
                {imageDe({ genre: 'PAIRE', id: p.id, cote: 'droite' }, L.reponseElement(i + 1, 'droite'), p.imageDroite)}
                {c.paires.length > PAIRES_MIN && !desactive && (
                  <button
                    type="button"
                    className="bouton-icone"
                    aria-label={L.retirerPaire(i + 1)}
                    onClick={() => onAction({ type: 'RETIRER_PAIRE', id: p.id })}
                  >
                    <Icone nom="croix" taille={14} />
                  </button>
                )}
              </div>
              {p.id in erreursLignes && <p id={`${idEnonce}-p${p.id}`} className="erreur-ligne">{erreursLignes[p.id]}</p>}
              {erreurImage(p.id) !== null && <p className="erreur-ligne" role="alert">{erreurImage(p.id)}</p>}
            </li>
          ))}
          {c.paires.length < PAIRES_MAX && !desactive && (
            <li>
              <button type="button" className="bouton-ajout" onClick={() => onAction({ type: 'AJOUTER_PAIRE' })}>
                {L.ajouterPaire}
              </button>
            </li>
          )}
        </ul>
      )}

      {c.type === 'REPONSE_LIBRE' && <p className="note-reglage" aria-hidden="true">{L.motifsAcceptes}</p>}
      {c.type === 'REPONSE_LIBRE' && (
        <ul className="liste-reponses" aria-label={L.motifsAcceptes}>
          {c.motifs.map((m, i) => (
            <LigneMotif
              key={m.id}
              motif={m}
              rang={i + 1}
              desactive={desactive}
              peutRetirer={c.motifs.length > MOTIFS_MIN}
              erreur={erreursLignes[m.id]}
              onAction={onAction}
              onTester={onTesterMotif}
            />
          ))}
          {c.motifs.length < MOTIFS_MAX && !desactive && (
            <li>
              <button type="button" className="bouton-ajout" onClick={() => onAction({ type: 'AJOUTER_MOTIF' })}>
                {L.ajouterMotif}
              </button>
            </li>
          )}
        </ul>
      )}

      {typeDemande !== null && (
        <DialogueChangementType
          onConfirmer={() => {
            onAction({ type: 'TYPE', valeur: typeDemande })
            setTypeDemande(null)
          }}
          onAnnuler={() => setTypeDemande(null)}
        />
      )}
    </section>
  )
}
