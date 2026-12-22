import { Icone } from '../../../shared/ui/Icone.tsx'
import type { CibleImageSeance } from '../api/imagesSeance.ts'
import type { AffichageCloture } from '../domain/affichageCloture.ts'
import type { ElementARelier } from '../domain/question.ts'
import { barres } from '../domain/seanceAnimee.ts'
import type { EtatSeance } from '../domain/seanceAnimee.ts'
import { ImageSeance } from './ImageSeance.tsx'
import { LIBELLES_ANIMATION as L } from './libellesAnimation.ts'
import { LIBELLES_IMAGES } from './libellesImagesSeance.ts'

/**
 * E5 (maquette, figures 33 et 34) : énoncé et image dans une carte, propositions avec leur lettre et, sur leur bord bas,
 * l'histogramme des réponses reçues, mis à jour en direct ; une fois la question close, selon les écrans choisis par
 * l'enseignant (`affichage`, UC14, QUIZZARD-178), la bonne réponse (carte verte et coche) et le nombre d'étudiants par
 * réponse, avec leur pourcentage (QUIZZARD-173). Aucune identité : seulement des nombres.
 * Images de la question et des réponses (QUIZZARD-148) : lues sur la route publique de la séance, place réservée,
 * masquées si le serveur ne les sert pas.
 */
export function QuestionProjetee({ seance, affichage, adresseImage }: {
  seance: EtatSeance
  /** Ce qui est révélé une fois la question close ; sans effet tant qu'elle est ouverte. */
  affichage: AffichageCloture
  /** Adresse d'une image de la question projetée ; absente : pas d'image. */
  adresseImage?: (codeAcces: string, idQuestion: number, cible: CibleImageSeance) => string
}) {
  const { question } = seance
  if (question === null) return null
  const close = !seance.questionOuverte
  // Question close : la correction porte les nombres définitifs.
  const repartition = close && seance.correction !== null
    ? { ...seance.correction, propositions: seance.correction.repartition }
    : seance.repartition
  // Bonne réponse révélée seulement si l'enseignant l'a choisie, et à son tour.
  const correction = affichage.bonneReponse ? seance.correction : null
  // Pendant la question, les nombres restent lus par les lecteurs d'écran ; ensuite, seulement si la répartition est choisie.
  const nombres = !close || affichage.repartition
  // Nombre d'étudiants qui ont trouvé : seulement avec une seule bonne proposition. Avec plusieurs, les nombres par
  // proposition ne disent pas qui les a toutes cochées.
  const seuleBonne = question.type === 'QCM' && correction?.bonnesPropositions.length === 1 ? correction.bonnesPropositions[0] : null
  const ontTrouve = correction?.repartition.find((n) => n.idProposition === seuleBonne)?.nombre ?? 0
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
      <div className="question-projetee-carte">
        <h2 className="question-projetee-enonce">{question.enonce}</h2>
        {question.image && adresse && (
          <ImageSeance
            className="image-projetee-question"
            adresse={adresse({ genre: 'QUESTION' })}
            dimensions={question.image}
            alt={LIBELLES_IMAGES.question}
          />
        )}
      </div>

      {correction !== null && question.type === 'QCM' && (
        <p className="question-projetee-bilan">
          <Icone nom="coche" taille={24} />
          {seuleBonne === null ? L.bonneReponse : L.ontTrouve(ontTrouve, correction.total)}
        </p>
      )}

      {question.type === 'QCM' && (
        <ol className="histogramme" data-close={correction !== null}>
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
              </span>
              {b.bonne && (
                <span className="histogramme-marque">
                  <Icone nom="coche" taille={28} />
                  <span className="visuellement-cache">{L.bonneReponse}</span>
                </span>
              )}
              {/* Pendant la question, la maquette ne montre que la barre ; le nombre reste lu par les lecteurs d'écran. */}
              {nombres && (
                <span
                  className={close ? 'histogramme-nombre' : 'histogramme-nombre visuellement-cache'}
                  role="img"
                  aria-label={close && affichage.pourcentages
                    ? L.reponsesPourAvecPart(b.lettre, b.nombre, b.part)
                    : L.reponsesPour(b.lettre, b.nombre)}
                >
                  {b.nombre}
                  {close && affichage.pourcentages && <span className="histogramme-part">{L.pourcentage(b.part)}</span>}
                </span>
              )}
              {!close && (
                <span
                  className={`histogramme-barre couleur-reponse-${i % 4}`}
                  style={{ width: `${b.part * 100}%` }}
                  aria-hidden="true"
                />
              )}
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
    </section>
  )
}
