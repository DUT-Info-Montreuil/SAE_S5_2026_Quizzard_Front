import { useEffect, useEffectEvent, useState } from 'react'
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router'
import { etapeAffichee, etapesPresentation, numeroEtapeQuestion } from '../features/cours/domain/presentationCours.ts'
import { BandeReperes } from '../features/cours/presentation/BandeReperes.tsx'
import { LIBELLES_PRESENTATION as L } from '../features/cours/presentation/libellesPresentation.ts'
import { PageClassementPresentee } from '../features/cours/presentation/PageClassementPresentee.tsx'
import { PageQuizPresentee } from '../features/cours/presentation/PageQuizPresentee.tsx'
import { RenduPdf } from '../features/cours/presentation/RenduPdf.tsx'
import { useSeanceEnDirect } from '../features/seance/application/useSeanceEnDirect.ts'
import type { OptionsSeanceEnDirect } from '../features/seance/application/useSeanceEnDirect.ts'
import { estTerminee } from '../features/seance/domain/seanceAnimee.ts'
import { ConfirmationFin } from '../features/seance/presentation/ConfirmationFin.tsx'
import { EcranMessageSeance } from '../features/seance/presentation/EcranMessageSeance.tsx'
import { ErreurCommande } from '../features/seance/presentation/ErreurCommande.tsx'
import { LIBELLES_ANIMATION } from '../features/seance/presentation/libellesAnimation.ts'
import { NombreConnectes } from '../features/seance/presentation/NombreConnectes.tsx'
import { ZoneAcces } from '../features/seance/presentation/ZoneAcces.tsx'
import { Icone } from '../shared/ui/Icone.tsx'
import { LogoIut } from '../shared/ui/LogoIut.tsx'
import { routeClassement, routeEditeur, routePresentation, routeSeance } from './adressesSeance.ts'
import { useCoursPresente } from './coursPresente.ts'
import { identifiantValide } from './identifiantRoute.ts'
import { routeConnexion } from './retourConnexion.ts'

/** Flèches, et touches envoyées par les télécommandes de présentation. */
const TOUCHES: Record<string, number> = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }

interface Props {
  idCours: number
  idSession: number
  /** Faux client STOMP (tests). */
  creerClient?: OptionsSeanceEnDirect['creerClient']
}

/**
 * E13 « Présentation du cours », projeté en salle (QUIZZARD-181) : pages du PDF, pages de quiz et pages de classement dans
 * l'ordre de l'éditeur, séance ouverte dès la première page. Assemblage : la feature `cours` donne les pages, `seance` la
 * séance en direct ; elles ne se connaissent pas (CLAUDE.md, règle 1). Une question ouverte s'anime dans E5.
 * Tous les passages entre E13, E5 et E6 remplacent l'entrée d'historique : « Précédent » du navigateur ramène à l'éditeur.
 */
export function EcranPresentationCours({ idCours, idSession, creerClient }: Props) {
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const [recherche] = useSearchParams()
  const onNonConnecte = () => navigate(routeConnexion(pathname + search))
  const cours = useCoursPresente(idCours)
  const {
    direct, refus, erreur, fermerErreur, connexionPerdue, commandeEnCours, lancerQuestion, terminer,
  } = useSeanceEnDirect({ idSession, onNonConnecte, onTerminee: cours.liberer, creerClient })
  const [confirmeFin, setConfirmeFin] = useState(false)

  const seance = direct?.seance ?? null
  const pret = cours.etat.phase === 'PRET' && seance !== null
  const etapes = cours.etat.phase === 'PRET' && seance !== null
    ? etapesPresentation(cours.etat.nbPages, cours.etat.pages, seance.idQuiz)
    : []
  const numero = etapeAffichee(etapes, identifiantValide(recherche.get('etape')), seance?.position ?? 0)

  const allerA = (etape: number) => {
    if (etape < 1 || etape > etapes.length || etape === numero) return
    void navigate(routePresentation(idCours, idSession, etape), { replace: true })
  }

  const surTouche = useEffectEvent((e: KeyboardEvent) => {
    const sens = TOUCHES[e.key]
    if (sens === undefined || !pret || confirmeFin || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
    e.preventDefault()
    allerA(numero + sens)
  })
  useEffect(() => {
    const ecouter = (e: KeyboardEvent) => surTouche(e)
    window.addEventListener('keydown', ecouter)
    return () => window.removeEventListener('keydown', ecouter)
  }, [])

  if (refus !== null || seance === null || estTerminee(seance)) {
    return (
      <EcranMessageSeance
        refus={refus} seance={seance} connexionPerdue={connexionPerdue} onQuitter={() => navigate(routeEditeur(idCours))}
      />
    )
  }

  const { etat } = cours
  if (etat.phase === 'CHARGEMENT') {
    return <main className="ecran-projete ecran-projete-message"><p role="status">{L.chargement}</p></main>
  }
  const versE5SansCours = <Navigate to={routeSeance(idSession)} state={{ retour: routeEditeur(idCours) }} replace />
  if (etat.phase === 'ECHEC') {
    // Séance ouverte mais cours illisible (PDF supprimé, panne) : le quiz reste animable dans E5.
    return (
      <main className="ecran-projete ecran-projete-message">
        <div className="alerte-projetee" role="alert">
          <p>{etat.message}</p>
          {etat.requestId !== null && <p className="alerte-reference">{L.reference} {etat.requestId}</p>}
        </div>
        <div className="boutons-projetes">
          <button type="button" className="bouton-projete bouton-projete-action" onClick={cours.reessayer}>{L.reessayer}</button>
          <button
            type="button"
            className="bouton-projete bouton-projete-discret"
            onClick={() => navigate(routeSeance(idSession), { state: { retour: routeEditeur(idCours) }, replace: true })}
          >
            {L.sansCours}
          </button>
        </div>
      </main>
    )
  }

  // Quiz noté, ou séance d'un quiz absent de ce cours (adresse modifiée à la main) : E5 seul.
  if (seance.modeNote || numeroEtapeQuestion(etapes, 1) === null) return versE5SansCours
  // Question ouverte : juste lancée, ou trouvée au retour, au rechargement ou depuis un autre onglet.
  if (seance.questionOuverte) {
    return (
      <Navigate to={routeSeance(idSession, { idCours, etape: numeroEtapeQuestion(etapes, seance.position) ?? numero })} replace />
    )
  }

  const etape = etapes[numero - 1]
  return (
    <main className="ecran-projete ecran-presentation">
      {connexionPerdue && <p className="bandeau-projete" role="alert">{LIBELLES_ANIMATION.connexionPerdue}</p>}
      <header className="ecran-projete-entete">
        <LogoIut />
        <h1 className="presentation-titre">{etat.titre}</h1>
        <p className="presentation-position" role="status">
          {etape.genre === 'PAGE_PDF' && L.pageSur(etape.numeroPage, etat.nbPages)}
          {etape.genre === 'QUIZ' && (etape.rang === null ? L.autreQuiz : L.questionSur(etape.rang, seance.nbQuestions))}
          {etape.genre === 'CLASSEMENT' && L.classement}
        </p>
        <NombreConnectes nombre={seance.connectes} />
      </header>

      <div className="presentation-corps">
        <div className="presentation-page">
          {etape.genre === 'PAGE_PDF' && (
            <RenduPdf
              key={etape.numeroPage}
              numeroPage={etape.numeroPage}
              rendrePage={etat.rendrePage}
              libelle={L.page(etape.numeroPage)}
              contenir
            />
          )}
          {etape.genre === 'QUIZ' && (
            <PageQuizPresentee
              etape={etape}
              position={seance.position}
              desactive={commandeEnCours}
              onLancer={(rang) => void lancerQuestion(rang)}
              onAllerQuestion={(rang) => allerA(numeroEtapeQuestion(etapes, rang) ?? numero)}
            />
          )}
          {etape.genre === 'CLASSEMENT' && (
            <PageClassementPresentee
              nom={etape.nomClassement}
              onAfficher={() => navigate(routeClassement(idSession, { idCours, etape: numero }), { replace: true })}
            />
          )}
        </div>
        <div className="presentation-acces">
          {seance.lienAcces !== null && (
            <ZoneAcces lienAcces={seance.lienAcces} qrCode={seance.qrCode} modeNote={seance.modeNote} />
          )}
          <p className="presentation-reste">{L.questionsAPoser(Math.max(0, seance.nbQuestions - seance.position))}</p>
        </div>
      </div>

      <ErreurCommande erreur={erreur} onFermer={fermerErreur} />

      <BandeReperes etapes={etapes} courante={numero} onAller={allerA} />

      {confirmeFin ? (
        <ConfirmationFin
          desactive={commandeEnCours}
          onConfirmer={() => {
            setConfirmeFin(false)
            void terminer()
          }}
          onAnnuler={() => setConfirmeFin(false)}
        />
      ) : (
        <footer className="ecran-projete-pied">
          <div className="boutons-projetes">
            <button type="button" className="bouton-projete" disabled={numero === 1} onClick={() => allerA(numero - 1)}>
              <Icone nom="retour" /> {L.precedent}
            </button>
            <button
              type="button"
              className="bouton-projete bouton-projete-action"
              disabled={numero === etapes.length}
              onClick={() => allerA(numero + 1)}
            >
              {L.suivant} <Icone nom="lecture" />
            </button>
          </div>
          <div className="boutons-projetes">
            <button
              type="button"
              className="bouton-projete bouton-projete-discret"
              disabled={commandeEnCours}
              onClick={() => setConfirmeFin(true)}
            >
              {LIBELLES_ANIMATION.cloreQuiz}
            </button>
          </div>
        </footer>
      )}
    </main>
  )
}
