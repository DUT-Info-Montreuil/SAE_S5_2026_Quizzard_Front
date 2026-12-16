import { useId, useRef } from 'react'
import { Icone } from '../../../shared/ui/Icone.tsx'
import type { ApercuImage } from '../application/etatContenus.ts'
import type { ContenuEdite, ImageQuestion } from '../domain/contenuQuestion.ts'
import { TYPES_IMAGE } from '../domain/imageQuestion.ts'
import './EditeurQuiz.css'
import { LIBELLES_QUIZ as L } from './libellesQuiz.ts'

interface ApercuQuestionProps {
  titreQuiz: string
  numero: number
  total: number
  question: ContenuEdite
  /** Durée en secondes (élément 8, UC5) ; absente tant que la durée n'est pas lue : rien n'est affiché. */
  dureeSec?: number
  /** « Réponse juste : de 1 000 à 500 points, 20 s » : calculée par le serveur (UC13), jamais ici ; `null` : rien. */
  reponseJuste?: string | null
  /** Aperçu de l'image (URL d'objet) ; `null` sans image ou tant qu'il n'est pas lu. */
  urlImage?: string | null
  /** Message sous l'image : fichier refusé, envoi échoué ou image introuvable (annoncé comme une alerte). */
  erreurImage?: string | null
  /** Envoi de l'image en cours : les boutons sont désactivés. */
  televersement?: boolean
  /** Ce qui manque à la question (phrases du back) ; vide ou absent : question complète. */
  manques?: readonly string[]
  /** Question déjà jouée : une modification créera une nouvelle version (dossier UC4). */
  verrouillee?: boolean
  /** Question enregistrée depuis la dernière modification : annonce polie. */
  enregistree?: boolean
  lectureSeule?: boolean
  /** Aperçus des images des réponses, par `idImage` (QUIZZARD-147). */
  apercusReponses?: Readonly<Record<number, ApercuImage>>
  onChoisirImage(fichier: File): void
  onRetirerImage(): void
}

/** Image d'une réponse dans l'aperçu : place réservée aux proportions de l'image, avant même que le fichier soit lu. */
function ImageDeReponse({ image, apercu, alt }: { image: ImageQuestion, apercu: ApercuImage | undefined, alt: string }) {
  const url = apercu !== undefined && 'url' in apercu ? apercu.url : null
  return (
    <span className="apercu-reponse-image" style={{ aspectRatio: `${image.largeur} / ${image.hauteur}` }}>
      {url !== null && <img src={url} alt={alt} />}
    </span>
  )
}

const lettre = (i: number) => String.fromCharCode(65 + i)

/**
 * Aperçu d'une page de quiz (élément 4) tel que les étudiants la verront, avec la zone de l'image (élément 18) et
 * l'alerte de question incomplète (UC4). L'énoncé et les propositions sont affichés comme texte (jamais de HTML
 * interprété, CLAUDE.md règle 8).
 */
export function ApercuQuestion({
  titreQuiz, numero, total, question, dureeSec, reponseJuste = null, urlImage = null, erreurImage = null, televersement = false,
  manques = [], verrouillee = false, enregistree = false, lectureSeule = false, apercusReponses = {}, onChoisirImage,
  onRetirerImage,
}: ApercuQuestionProps) {
  const fichier = useRef<HTMLInputElement>(null)
  const idFormats = useId()
  const figee = lectureSeule || televersement
  const enonceVide = question.enonce.trim() === ''

  return (
    <div className="apercu-question-carte">
      <div className="apercu-question-entete">
        <span>{L.entete(titreQuiz, numero, total)}</span>
        {dureeSec !== undefined && (
          <span className="apercu-question-duree">
            <Icone nom="horloge" taille={14} />
            {L.duree(dureeSec)}
          </span>
        )}
      </div>

      {reponseJuste !== null && <p className="apercu-question-bareme">{reponseJuste}</p>}

      {verrouillee && <p className="bandeau-question bandeau-question-jouee">{L.questionJouee}</p>}

      {/* Annonces polies : l'alerte de complétude change à chaque saisie, elle ne doit pas interrompre. */}
      <div role="status">
        {manques.length > 0 && (
          <div className="bandeau-question bandeau-question-incomplete">
            <p className="bandeau-question-titre">{L.incomplete}</p>
            <ul>{manques.map((manque) => <li key={manque}>{manque}</li>)}</ul>
          </div>
        )}
        {enregistree && <p className="visuellement-cache">{L.enregistree}</p>}
      </div>

      <p className={enonceVide ? 'apercu-question-enonce apercu-question-vide' : 'apercu-question-enonce'}>
        {enonceVide ? L.enonceVide : question.enonce}
      </p>

      <div className="zone-image" aria-busy={televersement || undefined}>
        {urlImage === null
          ? <Icone nom="image" taille={72} className="zone-image-icone" />
          : <img className="zone-image-apercu" src={urlImage} alt={L.image} />}
        <p className="zone-image-titre">{L.image}</p>
        <p id={idFormats} className="zone-image-formats">{televersement ? L.envoiImage : L.formatsImage}</p>
        {erreurImage !== null && <p className="zone-image-erreur" role="alert">{erreurImage}</p>}
        <div className="zone-image-actions">
          <input
            ref={fichier}
            type="file"
            className="visuellement-cache"
            tabIndex={-1}
            accept={TYPES_IMAGE.join(',')}
            aria-hidden="true"
            onChange={(e) => {
              const choisi = e.target.files?.[0]
              if (choisi) onChoisirImage(choisi)
              e.target.value = ''
            }}
          />
          <button
            type="button"
            className="bouton-secondaire bouton-petit"
            disabled={figee}
            aria-describedby={idFormats}
            onClick={() => fichier.current?.click()}
          >
            {L.remplacer}
          </button>
          <button
            type="button"
            className="bouton-secondaire bouton-petit"
            disabled={figee || question.image === null}
            onClick={onRetirerImage}
          >
            {L.retirer}
          </button>
        </div>
      </div>

      {question.type === 'QCM' && (
        <ul className="apercu-reponses">
          {question.propositions.filter((p) => p.libelle.trim() !== '' || p.image !== null).map((p, i) => (
            <li key={p.id} className={p.correcte ? 'apercu-reponse apercu-reponse-bonne' : 'apercu-reponse'}>
              <span className={`apercu-reponse-lettre reponse-${i % 4}`} aria-hidden="true">{lettre(i)}</span>
              <span className="visuellement-cache">{lettre(i)}. </span>
              {p.image !== null && (
                <ImageDeReponse
                  image={p.image}
                  apercu={apercusReponses[p.image.idImage]}
                  alt={L.imageReponse(L.reponseProposition(lettre(i)))}
                />
              )}
              <span className="apercu-reponse-libelle">{p.libelle}</span>
              {p.correcte && (
                <span className="apercu-reponse-coche">
                  <Icone nom="coche" taille={18} />
                  <span className="visuellement-cache">{L.bonneReponse}</span>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}

      {question.type === 'POINTS_A_RELIER' && (
        <ul className="apercu-paires">
          {question.paires
            .filter((p) => p.gauche.trim() !== '' || p.droite.trim() !== '' || p.imageGauche !== null || p.imageDroite !== null)
            .map((p, i) => (
              <li key={p.id} className="apercu-paire">
                <span className="apercu-reponse">
                  {p.imageGauche !== null && (
                    <ImageDeReponse
                      image={p.imageGauche}
                      apercu={apercusReponses[p.imageGauche.idImage]}
                      alt={L.imageReponse(L.reponseElement(i + 1, 'gauche'))}
                    />
                  )}
                  {p.gauche}
                </span>
                <span aria-hidden="true">→</span>
                <span className="apercu-reponse">
                  {p.imageDroite !== null && (
                    <ImageDeReponse
                      image={p.imageDroite}
                      apercu={apercusReponses[p.imageDroite.idImage]}
                      alt={L.imageReponse(L.reponseElement(i + 1, 'droite'))}
                    />
                  )}
                  {p.droite}
                </span>
              </li>
            ))}
        </ul>
      )}

      {question.type === 'REPONSE_LIBRE' && (
        <ul className="apercu-libres">
          {question.motifs.filter((m) => m.motif.trim() !== '').map((m) => (
            <li key={m.id} className="apercu-reponse apercu-reponse-bonne">
              <span className="apercu-reponse-libelle">{m.motif}</span>
              <span className="apercu-reponse-coche">
                <Icone nom="coche" taille={18} />
                <span className="visuellement-cache">{L.bonneReponse}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
