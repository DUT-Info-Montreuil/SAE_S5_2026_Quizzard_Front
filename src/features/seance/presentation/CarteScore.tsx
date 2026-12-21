import type { CibleImageSeance } from '../api/imagesSeance.ts'
import type { ElementBonneReponse } from '../domain/bonneReponse.ts'
import type { DimensionsImage, ResultatQuestion } from '../domain/question.ts'
import { formaterNombre } from './formaterNombre.ts'
import { ImageSeance } from './ImageSeance.tsx'
import { LIBELLES_IMAGES } from './libellesImagesSeance.ts'

interface CarteScoreProps {
  resultat: Pick<ResultatQuestion, 'points' | 'scoreTotal'>
  /** Bonne réponse à afficher (QUIZZARD-157) : texte, propositions ou paires avec leur image ; vide : rien. */
  bonneReponse?: readonly ElementBonneReponse[]
  /** Adresse d'une image de la question close ; absente : seul le texte est affiché. */
  adresseImage?: (cible: CibleImageSeance) => string
}

/** Texte d'une réponse, ou son image en miniature si elle en a une (le texte reste, s'il existe). */
function Reponse({ libelle, image, cible, alt, adresseImage }: {
  libelle: string
  image?: DimensionsImage
  cible: CibleImageSeance
  alt: string
  adresseImage?: (cible: CibleImageSeance) => string
}) {
  return (
    <>
      {image && adresseImage && (
        <ImageSeance className="carte-score-image" adresse={adresseImage(cible)} dimensions={image} alt={alt} />
      )}
      {libelle !== '' && <span>{libelle}</span>}
    </>
  )
}

/** E9-2 : points de la question, score total et, si elle est connue, la bonne réponse. */
// TODO(UC9): la maquette affiche aussi la justesse (« Bonne réponse ») et le temps de réponse (« Répondu en 6 s »),
// absents du message de résultat (plan UC9, question B10). Non affichés en attendant.
export function CarteScore({ resultat, bonneReponse = [], adresseImage }: CarteScoreProps) {
  const { points, scoreTotal } = resultat
  return (
    <section className="carte-score" aria-labelledby="carte-score-titre">
      {/* TODO(UC9): libellés absents de la spec (plan UC9, question U3). Valeurs provisoires, à valider. */}
      <h2 id="carte-score-titre" className="visuellement-cache">Points de la question</h2>
      <p className="carte-score-points">
        {points >= 0 ? '+' : ''}{formaterNombre(points)}<span className="visuellement-cache"> pts</span>
      </p>
      <p className="carte-score-total">Score total : {formaterNombre(scoreTotal)} pts</p>
      {bonneReponse.length > 0 && (
        <div className="carte-score-bonne-reponse">
          <p className="carte-score-sous-titre">Bonne réponse :</p>
          <ul>
            {bonneReponse.map((element, i) => {
              switch (element.genre) {
                case 'TEXTE':
                  return <li key={`texte-${i}`}>{element.libelle}</li>
                case 'PROPOSITION': {
                  const { proposition, lettre } = element
                  return (
                    <li key={`proposition-${proposition.idProposition}`} className="carte-score-reponse">
                      <Reponse
                        libelle={proposition.libelle}
                        image={proposition.image}
                        cible={{ genre: 'PROPOSITION', idProposition: proposition.idProposition }}
                        alt={LIBELLES_IMAGES.proposition(lettre)}
                        adresseImage={adresseImage}
                      />
                    </li>
                  )
                }
                case 'PAIRE': {
                  const { gauche, droite, rangGauche, rangDroite } = element
                  return (
                    <li key={`paire-${gauche.id}-${droite.id}`} className="carte-score-reponse">
                      <Reponse
                        libelle={gauche.libelle}
                        image={gauche.image}
                        cible={{ genre: 'ELEMENT', cote: 'gauche', id: gauche.id }}
                        alt={LIBELLES_IMAGES.element(rangGauche, 'gauche')}
                        adresseImage={adresseImage}
                      />
                      <span aria-hidden="true">→</span>
                      <Reponse
                        libelle={droite.libelle}
                        image={droite.image}
                        cible={{ genre: 'ELEMENT', cote: 'droite', id: droite.id }}
                        alt={LIBELLES_IMAGES.element(rangDroite, 'droite')}
                        adresseImage={adresseImage}
                      />
                    </li>
                  )
                }
              }
            })}
          </ul>
        </div>
      )}
    </section>
  )
}
