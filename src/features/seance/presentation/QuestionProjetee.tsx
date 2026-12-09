import type { CibleImageSeance } from '../api/imagesSeance.ts'
import type { ElementARelier } from '../domain/question.ts'
import { barres } from '../domain/seanceAnimee.ts'
import type { EtatSeance } from '../domain/seanceAnimee.ts'
import { ImageSeance } from './ImageSeance.tsx'
import { LIBELLES_ANIMATION as L } from './libellesAnimation.ts'
import { LIBELLES_IMAGES } from './libellesImagesSeance.ts'

/**
 * E5 : énoncé, propositions avec leur lettre et histogramme des réponses reçues, mis à jour en direct ; une fois la
 * question close, la bonne réponse et le nombre d'étudiants par réponse. Aucune identité : seulement des nombres.
 * Images de la question et des réponses (QUIZZARD-148) : lues sur la route publique de la séance, place réservée,
 * masquées si le serveur ne les sert pas. Écrans intermédiaires (UC14) : hors périmètre de l'UC7.
 */
export function QuestionProjetee({ seance, adresseImage }: {
  seance: EtatSeance
  /** Adresse d'une image de la question projetée ; absente : pas d'image. */
  adresseImage?: (codeAcces: string, idQuestion: number, cible: CibleImageSeance) => string
}) {
  const { question, repartition, correction } = seance
  if (question === null) return null
  const adresse = adresseImage && ((cible: CibleImageSeance) => adresseImage(seance.codeAcces, question.idQuestion, cible))
  /** Élément à relier projeté : son image, puis son libellé (vide pour une image seule). */
  const element = (e: ElementARelier | undefined, cote: 'gauche' | 'droite', rang: number, libelle: string) => (
    <>
      {e?.image && adresse && (
        <ImageSeance
          className="image-projetee-reponse"
          adresse={adresse({ genre: 'ELEMENT', cote, id: e.id })}
          dimensions={e.image}
          alt={LIBELLES_IMAGES.element(rang, cote)}
        />
      )}
      {libelle}
    </>
  )

  return (
    <section className="question-projetee" aria-label={L.questionEnCours}>
      <h2 className="question-projetee-enonce">{question.enonce}</h2>
      {question.image && adresse && (
        <ImageSeance
          className="image-projetee-question"
          adresse={adresse({ genre: 'QUESTION' })}
          dimensions={question.image}
          alt={LIBELLES_IMAGES.question}
        />
      )}

      {question.type === 'QCM' && (
        <ol className="histogramme">
          {barres(question.propositions, repartition, correction).map((b, i) => (
            <li key={b.idProposition} className={b.bonne ? 'histogramme-ligne histogramme-bonne' : 'histogramme-ligne'}>
              <span className={`histogramme-lettre couleur-reponse-${i % 4}`} aria-hidden="true">{b.lettre}</span>
              <span className="histogramme-corps">
                <span className="histogramme-libelle">
                  <span className="visuellement-cache">{b.lettre}. </span>
                  {b.image && adresse && (
                    <ImageSeance
                      className="image-projetee-reponse"
                      adresse={adresse({ genre: 'PROPOSITION', idProposition: b.idProposition })}
                      dimensions={b.image}
                      alt={LIBELLES_IMAGES.proposition(b.lettre)}
                    />
                  )}
                  {b.libelle}
                </span>
                {b.bonne && <span className="histogramme-marque">✓ {L.bonneReponse}</span>}
                <span className="histogramme-piste" aria-hidden="true">
                  <span className={`histogramme-barre couleur-reponse-${i % 4}`} style={{ width: `${b.part * 100}%` }} />
                </span>
              </span>
              <span className="histogramme-nombre" role="img" aria-label={L.reponsesPour(b.lettre, b.nombre)}>
                {b.nombre}
              </span>
            </li>
          ))}
        </ol>
      )}

      {question.type === 'POINTS_A_RELIER' && correction === null && (
        <div className="relier-projete">
          <ul>{question.elementsGauche.map((e, i) => <li key={e.id}>{element(e, 'gauche', i + 1, e.libelle)}</li>)}</ul>
          <ul>{question.elementsDroite.map((e, i) => <li key={e.id}>{element(e, 'droite', i + 1, e.libelle)}</li>)}</ul>
        </div>
      )}

      {question.type !== 'QCM' && correction !== null && (
        <div className="correction-projetee">
          <p className="correction-projetee-titre">✓ {L.bonneReponse}</p>
          <ul>
            {correction.paires.map((p, n) => {
              // Les `id` de la correction désignent les éléments envoyés avec la question : leurs images s'y retrouvent.
              const gauches = question.type === 'POINTS_A_RELIER' ? question.elementsGauche : []
              const droites = question.type === 'POINTS_A_RELIER' ? question.elementsDroite : []
              const g = gauches.findIndex((e) => e.id === p.gauche)
              const d = droites.findIndex((e) => e.id === p.droite)
              return (
                <li key={`${p.gauche ?? p.libelleGauche}→${p.droite ?? p.libelleDroite}-${n}`}>
                  {element(gauches[g], 'gauche', g + 1, p.libelleGauche)} → {element(droites[d], 'droite', d + 1, p.libelleDroite)}
                </li>
              )
            })}
            {correction.reponsesAcceptees.map((r) => <li key={r}>{r}</li>)}
          </ul>
        </div>
      )}

      <p className="question-projetee-recues">
        {L.reponsesRecues} : <strong>{repartition?.total ?? 0}</strong> / {seance.connectes}
        {correction !== null && <span className="question-projetee-close"> · {L.questionClose}</span>}
      </p>
    </section>
  )
}
