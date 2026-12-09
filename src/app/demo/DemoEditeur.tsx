// DÉMO de l'écran E3 (plan UC3, B4 et D17 ; plan UC11, D20), sans back ni PDF : http://localhost:5173/demo/editeur, en
// développement seulement (route absente du build de production). Faux cours de 12 pages avec une page de quiz en
// (2, 0) et une page de classement en (6, 0) ; deux faux classements (liste, liste vide ou panne au choix) ; les
// pages sont dessinées sur le canvas (« Diapositive n »). L'état vient du vrai reducer du domaine ; un sélecteur
// force chaque état (chargement, prêt, insertion, retrait, déplacement, erreurs, lecture seule). Le faux back répond
// après un délai.

import { useReducer, useRef, useState } from 'react'
import type { ChargeurClassements } from '../../features/cours/application/useListeClassements.ts'
import type {
  ClassementResume, Cours, Emplacement, PageClassementInseree, PageInseree, PageQuizInseree, QuizResume,
} from '../../features/cours/domain/cours.ts'
import { ErreurHttp } from '../../shared/http/ErreurHttp.ts'
import { ETAT_INITIAL, reduireEditeur } from '../../features/cours/domain/machineEditeur.ts'
import type { ActionEditeur, EtatEditeur } from '../../features/cours/domain/machineEditeur.ts'
import { emplacementDeplacement } from '../../features/cours/domain/numerotation.ts'
import { EditeurCours } from '../../features/cours/presentation/EditeurCours.tsx'
import { LienRetourMesCours } from '../LienRetourMesCours.tsx'
import type { RendrePage } from '../../features/cours/presentation/RenduPdf.tsx'

const NB_PAGES = 12
const DELAI_MS = 800
const COURS: Cours = {
  idCours: 1,
  titre: 'CM 1 Programmation avancée',
  archive: false,
  version: { idVersion: 3, numero: 3, nbPages: NB_PAGES },
}
const PAGES: PageInseree[] = [
  { idPage: 1, numeroPage: 2, ordre: 0, type: 'QUIZ', titreQuiz: 'Quiz 1' },
  { idPage: 2, numeroPage: 6, ordre: 0, type: 'CLASSEMENT', titreQuiz: null, idClassement: 1, nomClassement: 'Classement du semestre' },
]
const CLASSEMENTS: ClassementResume[] = [
  { idClassement: 1, nom: 'Classement du semestre' },
  { idClassement: 2, nom: 'Cumul des quiz 1 et 2' },
]
const QUIZ: QuizResume[] = [{ idQuiz: 1, titre: 'Quiz 1' }, { idQuiz: 2, titre: 'Quiz 2' }]

const charge = (cours: Cours, pages = PAGES, quiz = QUIZ): ActionEditeur =>
  ({ type: 'CHARGE', cours, nbPages: NB_PAGES, pages, quiz })

const derouler = (...actions: ActionEditeur[]) => actions.reduce(reduireEditeur, ETAT_INITIAL)
const pret = () => derouler(charge(COURS))
const envoi = () => derouler(
  charge(COURS),
  { type: 'OUVRIR_CHOIX', emplacement: { numeroPage: 4, ordre: 0 } },
  { type: 'CONFIRMER', idQuiz: 1 },
)
const refus = (statut: number, code?: string) => reduireEditeur(envoi(), {
  type: 'INSERTION_REFUSEE',
  erreur: { statut, code, error: null },
})
const refusClassement = (statut: number, code?: string) => reduireEditeur(
  derouler(
    charge(COURS),
    { type: 'OUVRIR_CHOIX', emplacement: { numeroPage: 4, ordre: 0 } },
    { type: 'CONFIRMER_CLASSEMENT', idClassement: 1 },
  ),
  { type: 'INSERTION_REFUSEE', erreur: { statut, code, error: null } },
)

const pageQuizChoisie = (demande: ActionEditeur) => derouler(
  charge(COURS),
  { type: 'SELECTIONNER', selection: { genre: 'PAGE_INSEREE', idPage: 1, titreQuiz: 'Quiz 1' } },
  demande,
)
const refusModification = (statut: number, code?: string) => reduireEditeur(
  reduireEditeur(pageQuizChoisie({ type: 'DEMANDER_RETRAIT' }), { type: 'CONFIRMER_RETRAIT' }),
  { type: 'MODIFICATION_REFUSEE', erreur: { statut, code, error: code === 'PAGE_INTROUVABLE' ? 'Page introuvable.' : null } },
)

/** Rangs 0, 1, 2… à chaque endroit, comme le back après un retrait ou un déplacement. */
function renumeroter(pages: readonly PageInseree[]): PageInseree[] {
  const rangs = new Map<number, number>()
  return [...pages]
    .sort((a, b) => a.numeroPage - b.numeroPage || a.ordre - b.ordre)
    .map((p) => {
      const ordre = rangs.get(p.numeroPage) ?? 0
      rangs.set(p.numeroPage, ordre + 1)
      return { ...p, ordre }
    })
}

const ETATS: Record<string, () => EtatEditeur> = {
  'Chargement': () => ETAT_INITIAL,
  'Prêt': pret,
  'Insertion en cours': envoi,
  'Erreur 403': () => refus(403),
  'Erreur REQUETE_INVALIDE': () => refus(400, 'REQUETE_INVALIDE'),
  'Erreur COURS_INTROUVABLE': () => refus(404, 'COURS_INTROUVABLE'),
  'Erreur COURS_ARCHIVE': () => refus(409, 'COURS_ARCHIVE'),
  'Erreur VERSION_PERIMEE (bloquée)': () => refus(409, 'VERSION_PERIMEE'),
  'Erreur EMPLACEMENT_INVALIDE (bloquée)': () => refus(422, 'EMPLACEMENT_INVALIDE'),
  'Erreur QUIZ_INTROUVABLE': () => refus(404, 'QUIZ_INTROUVABLE'),
  'Erreur QUIZ_EN_SEANCE': () => refus(409, 'QUIZ_EN_SEANCE'),
  'Erreur ERREUR_SERVEUR': () => refus(500, 'ERREUR_SERVEUR'),
  'Choix de la page (quiz ou classement)': () => derouler(
    charge(COURS),
    { type: 'OUVRIR_CHOIX', emplacement: { numeroPage: 4, ordre: 0 } },
  ),
  'Classement : erreur CLASSEMENT_INTROUVABLE': () => refusClassement(404, 'CLASSEMENT_INTROUVABLE'),
  'Classement : erreur REQUETE_INVALIDE': () => refusClassement(400, 'REQUETE_INVALIDE'),
  'Classement : JSON illisible (400 sans code)': () => refusClassement(400),
  'Classement : erreur EMPLACEMENT_INVALIDE (bloquée)': () => refusClassement(422, 'EMPLACEMENT_INVALIDE'),
  'Panne réseau pendant l\'insertion': () => reduireEditeur(envoi(), { type: 'ECHEC_RESEAU_INSERTION', pages: null }),
  'Erreur de chargement': () => derouler({
    type: 'ECHEC_CHARGEMENT',
    erreur: { statut: 500, error: null, request_id: 'demo-0001' },
  }),
  'Lecture seule (cours archivé)': () => derouler(charge({ ...COURS, archive: true })),
  'Confirmation de retrait': () => pageQuizChoisie({ type: 'DEMANDER_RETRAIT' }),
  'Choix du nouvel emplacement': () => pageQuizChoisie({ type: 'DEMANDER_DEPLACEMENT' }),
  'Retrait : erreur PAGE_INTROUVABLE': () => refusModification(404, 'PAGE_INTROUVABLE'),
  'Retrait : erreur 500': () => refusModification(500),
}

/** Fausse page : fond, titre et lignes grisées, couleurs lues dans les variables de la charte. */
const rendreFaussePage: RendrePage = (numeroPage, canvas, largeur) => {
  let minuterie = 0
  const fin = new Promise<void>((resoudre) => {
    minuterie = window.setTimeout(() => {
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
        contexte.fillStyle = style.getPropertyValue('--couleur-fond')
        for (let ligne = 0; ligne < 4; ligne++) {
          contexte.fillRect(largeur * 0.08, hauteur * (0.35 + ligne * 0.13), largeur * (0.8 - ligne * 0.12), hauteur * 0.06)
        }
      }
      resoudre()
    }, 300)
  })
  return { fin, annuler: () => window.clearTimeout(minuterie) }
}

type ActionDemo = ActionEditeur | { type: 'FORCER', etat: EtatEditeur }

function reduireDemo(etat: EtatEditeur, action: ActionDemo): EtatEditeur {
  return action.type === 'FORCER' ? action.etat : reduireEditeur(etat, action)
}

export default function DemoEditeur() {
  const [etat, envoyer] = useReducer(reduireDemo, undefined, pret)
  const [choix, setChoix] = useState('Prêt')
  // Liste des classements du dialogue : lue à son ouverture, selon le mode choisi (D7 : chargement, vide, panne).
  const [modeClassements, setModeClassements] = useState('Deux classements')
  // Faux back : pages et quiz enregistrés, relus par « Recharger ».
  const serveur = useRef({ pages: PAGES, quiz: QUIZ, prochainId: 100 })

  const chargerClassements: ChargeurClassements = (signal) => new Promise((resoudre, rejeter) => {
    const minuterie = window.setTimeout(() => {
      if (modeClassements === 'Liste vide') resoudre([])
      else if (modeClassements === 'Panne (500)') rejeter(new ErreurHttp(500, { error: 'Erreur du serveur.', request_id: 'demo-0002' }))
      else if (modeClassements === 'Session expirée (401)') rejeter(new ErreurHttp(401, null))
      else resoudre(CLASSEMENTS)
    }, DELAI_MS)
    signal.addEventListener('abort', () => window.clearTimeout(minuterie))
  })

  function confirmer(idQuiz: number | null) {
    if (etat.nom !== 'PRET' || etat.insertion.nom !== 'CHOIX_CONTENU') return
    const { numeroPage, ordre } = etat.insertion.emplacement
    envoyer({ type: 'CONFIRMER', idQuiz })
    const s = serveur.current
    const idPage = s.prochainId++
    const quizCree = idQuiz === null
    const quiz = quizCree ? { idQuiz: s.prochainId++, titre: `Quiz ${s.quiz.length + 1}` } : s.quiz.find((q) => q.idQuiz === idQuiz)
    if (!quiz) return
    // Décalage fait par le faux back, comme le vrai : le front ne recalcule rien (plan UC3, D9).
    s.pages = [
      ...s.pages.map((p) => p.numeroPage === numeroPage && p.ordre >= ordre ? { ...p, ordre: p.ordre + 1 } : p),
      { idPage, numeroPage, ordre, type: 'QUIZ', titreQuiz: quiz.titre },
    ]
    if (quizCree) s.quiz = [...s.quiz, quiz]
    const reponse: PageQuizInseree = {
      idPage, idQuiz: quiz.idQuiz, titreQuiz: quiz.titre, quizCree, idQuestion: idPage, numeroPage, ordre, pages: s.pages,
    }
    window.setTimeout(() => envoyer({ type: 'INSERTION_REUSSIE', reponse }), DELAI_MS)
  }

  function confirmerClassement(idClassement: number) {
    if (etat.nom !== 'PRET' || etat.insertion.nom !== 'CHOIX_CONTENU') return
    const { numeroPage, ordre } = etat.insertion.emplacement
    const classement = CLASSEMENTS.find((c) => c.idClassement === idClassement)
    if (!classement) return
    envoyer({ type: 'CONFIRMER_CLASSEMENT', idClassement })
    const s = serveur.current
    const idPage = s.prochainId++
    // Décalage fait par le faux back, comme le vrai : le front ne recalcule rien (plan UC3, D9).
    s.pages = [
      ...s.pages.map((p) => p.numeroPage === numeroPage && p.ordre >= ordre ? { ...p, ordre: p.ordre + 1 } : p),
      { idPage, numeroPage, ordre, type: 'CLASSEMENT', titreQuiz: null, idClassement, nomClassement: classement.nom },
    ]
    const reponse: PageClassementInseree = {
      idPage, idClassement, nomClassement: classement.nom, numeroPage, ordre, pages: s.pages,
    }
    window.setTimeout(() => envoyer({ type: 'INSERTION_CLASSEMENT_REUSSIE', reponse }), DELAI_MS)
  }

  function confirmerRetrait() {
    if (etat.nom !== 'PRET' || etat.insertion.nom !== 'CONFIRMATION_RETRAIT') return
    const { idPage } = etat.insertion.page
    envoyer({ type: 'CONFIRMER_RETRAIT' })
    const s = serveur.current
    s.pages = renumeroter(s.pages.filter((p) => p.idPage !== idPage))
    window.setTimeout(() => envoyer({ type: 'RETRAIT_REUSSI', pages: s.pages }), DELAI_MS)
  }

  function deplacerVers(emplacementChoisi: Emplacement) {
    if (etat.nom !== 'PRET' || etat.insertion.nom !== 'CHOIX_DEPLACEMENT') return
    const { page } = etat.insertion
    const emplacement = emplacementDeplacement(page, emplacementChoisi, etat.pages)
    if (emplacement === null) return envoyer({ type: 'ANNULER_CHOIX' })
    envoyer({ type: 'DEPLACER', emplacement })
    const s = serveur.current
    const { numeroPage, ordre } = emplacement
    const autres = renumeroter(s.pages.filter((p) => p.idPage !== page.idPage))
      .map((p) => p.numeroPage === numeroPage && p.ordre >= ordre ? { ...p, ordre: p.ordre + 1 } : p)
    s.pages = renumeroter([...autres, { ...page, numeroPage, ordre }])
    window.setTimeout(() => envoyer({ type: 'DEPLACEMENT_REUSSI', pages: s.pages }), DELAI_MS)
  }

  function recharger() {
    envoyer({ type: 'RECHARGER' })
    window.setTimeout(() => envoyer(charge(COURS, serveur.current.pages, serveur.current.quiz)), DELAI_MS)
  }

  return (
    <>
      <label>
        État de la démo{' '}
        <select
          value={choix}
          onChange={(evenement) => {
            setChoix(evenement.target.value)
            envoyer({ type: 'FORCER', etat: ETATS[evenement.target.value]() })
          }}
        >
          {Object.keys(ETATS).map((nom) => <option key={nom}>{nom}</option>)}
        </select>
      </label>{' '}
      <label>
        Classements du dialogue{' '}
        <select value={modeClassements} onChange={(evenement) => setModeClassements(evenement.target.value)}>
          {['Deux classements', 'Liste vide', 'Panne (500)', 'Session expirée (401)'].map((nom) => <option key={nom}>{nom}</option>)}
        </select>
      </label>
      <EditeurCours
        etat={etat}
        retour={<LienRetourMesCours />}
        rendrePage={rendreFaussePage}
        onSelectionner={(selection) => envoyer({ type: 'SELECTIONNER', selection })}
        onOuvrirChoix={(emplacement) => envoyer({ type: 'OUVRIR_CHOIX', emplacement })}
        onAnnulerChoix={() => envoyer({ type: 'ANNULER_CHOIX' })}
        onConfirmer={confirmer}
        onConfirmerClassement={confirmerClassement}
        chargerClassements={chargerClassements}
        onSessionExpiree={() => envoyer({ type: 'SESSION_EXPIREE' })}
        onRecharger={recharger}
        onDemanderRetrait={() => envoyer({ type: 'DEMANDER_RETRAIT' })}
        onConfirmerRetrait={confirmerRetrait}
        onDemanderDeplacement={() => envoyer({ type: 'DEMANDER_DEPLACEMENT' })}
        onDeplacerVers={deplacerVers}
      />
    </>
  )
}
