// DÉMO de l'édition du contenu et du barème d'une question dans E3 (plan UC4, D16 ; plan UC13, D10), sans back ni PDF :
// http://localhost:5173/demo/contenu-question, en développement seulement (route absente du build de production).
// L'écran est le vrai `EcranEditeurCours` : seules les API sont fausses. Cours de 6 pages avec cinq pages de quiz
// (QCM avec image, QCM incomplet, points à relier, réponse libre, question déjà jouée). Un sélecteur change le
// comportement du faux serveur : refus (409, 422), erreur 500, panne réseau, session expirée, lenteur.
// Le faux serveur applique des règles proches du vrai ; l'insertion, le retrait et le déplacement de pages sont ceux de
// /demo/editeur (ici ils répondent par une panne réseau).

import { useState } from 'react'
import type { ApiEditeurCours } from '../../features/cours/application/useEditeurCours.ts'
import type { Cours, PageInseree } from '../../features/cours/domain/cours.ts'
import type { ApiContenus } from '../../features/quiz/application/useContenusQuestions.ts'
import { BAREME_PAR_DEFAUT, DUREE_MAX, DUREE_MIN, POINTS_MAX_MAX } from '../../features/quiz/domain/bareme.ts'
import type { BaremeEdite, BaremeEnregistre } from '../../features/quiz/domain/bareme.ts'
import { completude, contenuDepuisServeur } from '../../features/quiz/domain/contenuQuestion.ts'
import type { ContenuEnregistre, ContenuServeur } from '../../features/quiz/domain/contenuQuestion.ts'
import { ErreurHttp } from '../../shared/http/ErreurHttp.ts'
import type { DocumentPdf, RenduPage } from '../../shared/pdf/documentPdf.ts'
import { EcranEditeurCours } from '../EcranEditeurCours.tsx'

const NB_PAGES = 6
const DELAI_MS = 500
const COURS: Cours = { idCours: 1, titre: 'CM 1 Programmation avancée', archive: false, version: { idVersion: 3, numero: 3, nbPages: NB_PAGES } }

const COMPORTEMENTS = [
  'Normal',
  'Quiz en séance (barème figé)',
  'Barème refusé (422 au barème)',
  'Quiz en séance (409 à l\'enregistrement)',
  'Contenu invalide (422 à l\'enregistrement)',
  'Motif invalide (422 au test)',
  'Erreur serveur (500)',
  'Panne réseau',
  'Session expirée (401)',
  'Lenteur (3 s)',
] as const
type Comportement = (typeof COMPORTEMENTS)[number]

interface QuestionServeur {
  contenu: ContenuServeur
  verrouillee: boolean
}

interface ImageServeur {
  octets: ArrayBuffer
  largeur: number
  hauteur: number
}

const base = (enonce: string): ContenuServeur => ({ type: 'QCM', enonce, propositions: [], paires: [], motifs: [], image: null })

function creerServeur() {
  const questions: Record<number, QuestionServeur> = {
    20: {
      verrouillee: false,
      contenu: {
        ...base('Quelle structure garantit un accès en O(1) en moyenne ?'),
        propositions: [
          { libelle: 'Liste chaînée', estCorrecte: false },
          { libelle: 'Table de hachage', estCorrecte: true },
          { libelle: 'Arbre binaire', estCorrecte: false },
        ],
        image: { idImage: 1, largeur: 400, hauteur: 240 },
      },
    },
    21: { verrouillee: false, contenu: base('') },
    22: {
      verrouillee: false,
      contenu: {
        ...base('Relie chaque langage à son paradigme.'),
        type: 'POINTS_A_RELIER',
        paires: [{ elementGauche: 'Java', elementDroit: 'Objet' }, { elementGauche: 'Haskell', elementDroit: 'Fonctionnel' }],
      },
    },
    23: {
      verrouillee: false,
      contenu: {
        ...base('Quel mot-clé interdit l\'héritage d\'une classe ?'),
        type: 'REPONSE_LIBRE',
        motifs: [{ motif: 'final', modeMotif: 'SIMPLE' }, { motif: 'sealed|final', modeMotif: 'REGEX' }],
      },
    },
    24: {
      verrouillee: true,
      contenu: {
        ...base('Quel protocole sert à l\'annuaire de l\'IUT ?'),
        propositions: [{ libelle: 'LDAP', estCorrecte: true }, { libelle: 'SMTP', estCorrecte: false }],
      },
    },
  }
  const pages: PageInseree[] = [
    { idPage: 1, numeroPage: 1, ordre: 0, type: 'QUIZ', titreQuiz: 'Quiz 1', idQuiz: 1, idQuestion: 20 },
    { idPage: 2, numeroPage: 2, ordre: 0, type: 'QUIZ', titreQuiz: 'Quiz 1', idQuiz: 1, idQuestion: 21 },
    { idPage: 3, numeroPage: 3, ordre: 0, type: 'QUIZ', titreQuiz: 'Quiz 2', idQuiz: 2, idQuestion: 22 },
    { idPage: 4, numeroPage: 4, ordre: 0, type: 'QUIZ', titreQuiz: 'Quiz 2', idQuiz: 2, idQuestion: 23 },
    { idPage: 5, numeroPage: 5, ordre: 0, type: 'QUIZ', titreQuiz: 'Quiz 3', idQuiz: 3, idQuestion: 24 },
  ]
  // Barèmes : la question 20 a une durée propre de 30 s, les autres reprennent la durée du quiz.
  const baremes: Record<number, BaremeEdite> = {
    20: { ...BAREME_PAR_DEFAUT, dureeSec: 30 },
    21: BAREME_PAR_DEFAUT,
    22: { ...BAREME_PAR_DEFAUT, pointsMax: 500, pointsPartiels: true },
    23: { ...BAREME_PAR_DEFAUT, decroissance: false },
    24: BAREME_PAR_DEFAUT,
  }
  return { questions, baremes, pages, images: {} as Record<number, ImageServeur>, prochainId: 100 }
}
type Serveur = ReturnType<typeof creerServeur>

/** Image de départ dessinée sur un canvas : PNG réel, sans fichier ni appel externe. */
async function fabriquerPng(): Promise<ArrayBuffer> {
  const canvas = document.createElement('canvas')
  canvas.width = 400
  canvas.height = 240
  const contexte = canvas.getContext('2d')
  if (contexte) {
    const style = getComputedStyle(document.documentElement)
    contexte.fillStyle = style.getPropertyValue('--couleur-structure') || '#6C4DF0'
    contexte.fillRect(0, 0, 400, 240)
    contexte.fillStyle = '#FFFFFF'
    contexte.font = '700 32px sans-serif'
    contexte.fillText('Image de la question', 40, 130)
  }
  const blob = await new Promise<Blob | null>((resoudre) => canvas.toBlob(resoudre, 'image/png'))
  return blob === null ? new ArrayBuffer(0) : blob.arrayBuffer()
}

const normaliser = (texte: string) => texte.trim().replace(/\s+/g, ' ').toLowerCase()

const attente = (ms: number, signal?: AbortSignal) => new Promise<void>((resoudre, rejeter) => {
  const minuterie = window.setTimeout(resoudre, ms)
  signal?.addEventListener('abort', () => {
    window.clearTimeout(minuterie)
    rejeter(new DOMException('Annulé', 'AbortError'))
  })
})

const erreur = (statut: number, code: string, error: string, champs?: Record<string, string>) =>
  new ErreurHttp(statut, { error, request_id: 'demo-0001', code, champs })

type Operation = 'LIRE' | 'ENREGISTRER' | 'ENREGISTRER_BAREME' | 'TELEVERSER' | 'LIRE_IMAGE' | 'TESTER' | 'SUPPRIMER'

/** Durée par défaut du quiz (UC5) : celle des questions sans durée propre. */
const DUREE_DU_QUIZ = 20

function creerApis(serveur: Serveur, comportement: () => Comportement) {
  async function simuler(operation: Operation, signal?: AbortSignal) {
    await attente(comportement() === 'Lenteur (3 s)' ? 3000 : DELAI_MS, signal)
    switch (comportement()) {
      case 'Panne réseau': throw new TypeError('Failed to fetch')
      case 'Session expirée (401)': throw new ErreurHttp(401, { error: 'Vous devez être connecté.', request_id: 'demo-0001' })
      case 'Erreur serveur (500)': throw erreur(500, 'ERREUR_SERVEUR', 'Erreur interne.')
      case 'Quiz en séance (409 à l\'enregistrement)':
      case 'Quiz en séance (barème figé)':
        if (operation === 'ENREGISTRER' || operation === 'ENREGISTRER_BAREME' || operation === 'SUPPRIMER') {
          throw erreur(409, 'QUIZ_EN_SEANCE', 'Ce quiz est en cours de séance : réessayez après sa clôture.')
        }
        break
      case 'Barème refusé (422 au barème)':
        if (operation === 'ENREGISTRER_BAREME') {
          throw erreur(422, 'BAREME_INVALIDE', 'Les points maximum vont de 0 à 2 000.', { pointsMax: 'Les points maximum vont de 0 à 2 000.' })
        }
        break
      case 'Contenu invalide (422 à l\'enregistrement)':
        if (operation === 'ENREGISTRER') {
          throw erreur(422, 'CONTENU_INVALIDE', 'Libellé de 500 caractères au plus.', {
            'propositions[0].libelle': 'Libellé de 500 caractères au plus.',
            'paires[0].elementGauche': 'Élément de 300 caractères au plus.',
            'motifs[0].motif': 'Motif de 500 caractères au plus.',
          })
        }
        break
      case 'Motif invalide (422 au test)':
        if (operation === 'TESTER') throw erreur(422, 'MOTIF_INVALIDE', 'Motif invalide.')
        break
      default:
    }
  }

  const reponse = (idQuestion: number, idQuestionRemplacee: number | null = null): ContenuEnregistre => {
    const { contenu, verrouillee } = serveur.questions[idQuestion]
    const edite = contenuDepuisServeur(contenu)
    const { complete, manques } = completude(edite)
    return { idQuestion, idQuestionRemplacee, verrouillee, contenu: edite, complete, manques, pointsPartielsDesactives: false }
  }

  const reponseBareme = (idQuestion: number): BaremeEnregistre => {
    const bareme = serveur.baremes[idQuestion]
    return {
      idQuestion,
      bareme,
      dureeEffectiveSec: bareme.dureeSec ?? DUREE_DU_QUIZ,
      pointsMinimumJuste: bareme.decroissance ? bareme.pointsMax / 2 : bareme.pointsMax,
      modifiable: comportement() !== 'Quiz en séance (barème figé)',
    }
  }

  const contenus: ApiContenus = {
    lireBareme: async (idQuestion, signal) => {
      await simuler('LIRE', signal)
      if (!(idQuestion in serveur.baremes)) throw erreur(404, 'QUESTION_INTROUVABLE', 'Question introuvable.')
      return reponseBareme(idQuestion)
    },
    enregistrerBareme: async (idQuestion, corps, signal) => {
      await simuler('ENREGISTRER_BAREME', signal)
      if (!(idQuestion in serveur.baremes)) throw erreur(404, 'QUESTION_INTROUVABLE', 'Question introuvable.')
      // Mêmes bornes que le vrai serveur (dossier UC13).
      if (corps.pointsMax < 0 || corps.pointsMax > POINTS_MAX_MAX) {
        throw erreur(422, 'BAREME_INVALIDE', 'Les points maximum vont de 0 à 2 000.', { pointsMax: 'Les points maximum vont de 0 à 2 000.' })
      }
      if (corps.dureeSec !== null && (corps.dureeSec < DUREE_MIN || corps.dureeSec > DUREE_MAX)) {
        throw erreur(422, 'DUREE_INVALIDE', 'La durée va de 10 s à 10 min.', { dureeSec: 'La durée va de 10 s à 10 min.' })
      }
      serveur.baremes[idQuestion] = {
        pointsMax: corps.pointsMax, decroissance: corps.decroissanceTemps, pointsPartiels: corps.pointsPartiels, dureeSec: corps.dureeSec,
      }
      return reponseBareme(idQuestion)
    },
    lireContenu: async (idQuestion, signal) => {
      await simuler('LIRE', signal)
      if (!(idQuestion in serveur.questions)) throw erreur(404, 'QUESTION_INTROUVABLE', 'Question introuvable.')
      return reponse(idQuestion)
    },
    enregistrerContenu: async (idQuestion, corps, signal) => {
      await simuler('ENREGISTRER', signal)
      const image = corps.idImage === null ? undefined : serveur.images[corps.idImage]
      if (corps.idImage !== null && image === undefined) throw erreur(404, 'IMAGE_INTROUVABLE', 'Image introuvable.')
      // Images des réponses (QUIZZARD-147) : rattachées comme celle de la question, champ absent = sans image.
      const imageDe = (id: number | undefined) => {
        if (id === undefined) return null
        const lue = serveur.images[id]
        if (lue === undefined) throw erreur(404, 'IMAGE_INTROUVABLE', 'Image introuvable : ajoutez-la à nouveau.')
        return { idImage: id, largeur: lue.largeur, hauteur: lue.hauteur }
      }
      const contenu: ContenuServeur = {
        type: corps.type,
        enonce: corps.enonce,
        propositions: (corps.propositions ?? []).map(({ libelle, estCorrecte, idImage }) => ({ libelle, estCorrecte, image: imageDe(idImage) })),
        paires: (corps.paires ?? []).map(({ elementGauche, elementDroit, idImageGauche, idImageDroite }) => ({
          elementGauche, elementDroit, imageGauche: imageDe(idImageGauche), imageDroite: imageDe(idImageDroite),
        })),
        motifs: corps.motifs ?? [],
        image: corps.idImage === null || image === undefined ? null : { idImage: corps.idImage, largeur: image.largeur, hauteur: image.hauteur },
      }
      const ancienne = serveur.questions[idQuestion]
      if (!ancienne.verrouillee) {
        ancienne.contenu = contenu
        return reponse(idQuestion)
      }
      // Question déjà jouée : copie non verrouillée, qui prend la place de l'ancienne dans la page.
      const nouvelId = serveur.prochainId++
      serveur.questions[nouvelId] = { verrouillee: false, contenu }
      serveur.baremes[nouvelId] = serveur.baremes[idQuestion]
      serveur.pages = serveur.pages.map((p) => p.idQuestion === idQuestion ? { ...p, idQuestion: nouvelId } : p)
      return reponse(nouvelId, idQuestion)
    },
    televerserImage: async (fichier, signal) => {
      await simuler('TELEVERSER', signal)
      const octets = await fichier.arrayBuffer()
      const idImage = serveur.prochainId++
      const dimensions = await createImageBitmap(fichier).then((b) => ({ largeur: b.width, hauteur: b.height }), () => ({ largeur: 800, hauteur: 600 }))
      serveur.images[idImage] = { octets, ...dimensions }
      return { idImage, typeMime: fichier.type, tailleOctets: fichier.size, ...dimensions }
    },
    lireImage: async (idImage, signal) => {
      await simuler('LIRE_IMAGE', signal)
      if (idImage === 1 && serveur.images[1] === undefined) serveur.images[1] = { octets: await fabriquerPng(), largeur: 400, hauteur: 240 }
      const image = serveur.images[idImage]
      if (image === undefined) throw erreur(404, 'IMAGE_INTROUVABLE', 'Image introuvable.')
      return image.octets.slice(0)
    },
    testerMotif: async ({ motif, modeMotif, exemple }, signal) => {
      await simuler('TESTER', signal)
      if (modeMotif === 'SIMPLE') return normaliser(exemple) === normaliser(motif)
      // C'est le faux SERVEUR qui compile l'expression : le front, lui, n'exécute jamais un motif.
      try {
        return new RegExp(`^(?:${motif})$`, 'i').test(normaliser(exemple))
      } catch {
        throw erreur(422, 'MOTIF_INVALIDE', 'Motif invalide.')
      }
    },
  }

  // Insertion, retrait et déplacement ne servent pas ici (suppression de la question : QUIZZARD-143) : le type complet de l'API (qui s'enrichit, UC11) reste accepté.
  const editeur: Omit<ApiEditeurCours, 'insererPageClassement'> = {
    lireCours: async () => COURS,
    lirePagesInserees: async () => {
      await attente(DELAI_MS)
      return serveur.pages
    },
    lireQuizDuCours: async () => [{ idQuiz: 1, titre: 'Quiz 1' }, { idQuiz: 2, titre: 'Quiz 2' }, { idQuiz: 3, titre: 'Quiz 3' }],
    lireFichierPdf: async () => new ArrayBuffer(8),
    insererPageQuiz: async () => ({ resultat: 'ECHEC_RESEAU' }),
    retirerPage: async () => ({ resultat: 'ECHEC_RESEAU' }),
    deplacerPage: async () => ({ resultat: 'ECHEC_RESEAU' }),
    // QUIZZARD-143 : la question est archivée et sa page retirée ; le quiz reste.
    archiverQuestion: async (idQuestion, signal) => {
      try {
        await simuler('SUPPRIMER', signal)
        if (!(idQuestion in serveur.questions)) {
          throw erreur(404, 'QUESTION_INTROUVABLE', 'Question introuvable : rechargez l\'éditeur.')
        }
        delete serveur.questions[idQuestion]
        serveur.pages = serveur.pages.filter((p) => p.idQuestion !== idQuestion)
        return { resultat: 'REUSSIE', pages: null }
      } catch (refus) {
        if (refus instanceof ErreurHttp) return { resultat: 'REFUSEE', erreur: refus }
        if (signal?.aborted) throw refus
        return { resultat: 'ECHEC_RESEAU' }
      }
    },
  }
  return { contenus, editeur: editeur as ApiEditeurCours }
}

/** Fausse page : fond, titre et lignes grisées, couleurs lues dans les variables de la charte. */
function rendreFaussePage(numeroPage: number, canvas: HTMLCanvasElement, largeur: number): RenduPage {
  const ratio = window.devicePixelRatio || 1
  const hauteur = Math.round(largeur * 3 / 4)
  canvas.width = Math.floor(largeur * ratio)
  canvas.height = Math.floor(hauteur * ratio)
  canvas.style.width = `${largeur}px`
  const contexte = canvas.getContext('2d')
  if (contexte) {
    const style = getComputedStyle(canvas)
    contexte.scale(ratio, ratio)
    contexte.fillStyle = style.getPropertyValue('--couleur-carte')
    contexte.fillRect(0, 0, largeur, hauteur)
    contexte.fillStyle = style.getPropertyValue('--couleur-texte')
    contexte.font = `700 ${Math.round(largeur / 14)}px ${style.getPropertyValue('--police')}`
    contexte.fillText(`Diapositive ${numeroPage}`, largeur * 0.08, hauteur * 0.2)
  }
  return { fin: Promise.resolve(), annuler: () => undefined }
}

const fauxPdf = async (): Promise<DocumentPdf> => ({
  nbPages: NB_PAGES,
  rendrePage: rendreFaussePage,
  lireTextePage: async () => '',
  fermer: async () => undefined,
})

/** Comportement choisi dans le sélecteur, lu par le faux serveur au moment de chaque réponse. */
let comportementCourant: Comportement = 'Normal'

export default function DemoContenuQuestion() {
  const [comportement, setComportement] = useState<Comportement>('Normal')
  // Faux serveur et API créés une fois : l'éditeur les lit au premier rendu seulement.
  const [apis] = useState(() => {
    comportementCourant = 'Normal'
    return creerApis(creerServeur(), () => comportementCourant)
  })

  return (
    <>
      <label>
        Comportement du faux serveur{' '}
        <select
          value={comportement}
          onChange={(evenement) => {
            const valeur = evenement.target.value as Comportement
            comportementCourant = valeur
            setComportement(valeur)
          }}
        >
          {COMPORTEMENTS.map((nom) => <option key={nom}>{nom}</option>)}
        </select>
      </label>
      <EcranEditeurCours idCours={1} options={{ api: apis.editeur, ouvrirPdf: fauxPdf }} contenus={{ api: apis.contenus }} />
    </>
  )
}
