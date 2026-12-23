// E13 « Présentation du cours » et son enchaînement avec E5 et E6 (QUIZZARD-181). Faux back, faux STOMP, faux PDF.
import { StrictMode } from 'react'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes, useLocation } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  backSimule, correctionJson, derouleJson, erreurJson, etatJson, etatQuestionOuverteJson, questionJson, reponseJson,
} from '../test/fabriquesAnimation.ts'
import { fauxDocumentPdf, installerFauxNavigateur } from '../test/fauxNavigateur.ts'
import { RouteurDeTest } from '../test/RouteurDeTest.tsx'
import { PresentationEnSeance } from './PresentationEnSeance.tsx'
import { RouteClassement } from './RouteClassement.tsx'
import { RoutePresentation } from './RoutePresentation.tsx'
import { RouteSeance } from './RouteSeance.tsx'

const pdf = vi.hoisted(() => ({ ouvrir: vi.fn() }))
vi.mock('../shared/pdf/documentPdf.ts', () => ({ ouvrirDocumentPdf: pdf.ouvrir }))
// Temps réel absent : l'état vient des lectures REST et des réponses aux commandes.
vi.mock('../shared/tempsReel/clientStomp.ts', () => ({
  creerClientStomp: () => ({ connecter: vi.fn(), sAbonner: () => () => undefined, deconnecter: vi.fn() }),
}))

const COURS = {
  idCours: 4, titre: 'R5.08 Qualité', archive: false, idVersion: 8, numeroVersion: 1, nbPages: 3, nbQuiz: 2,
  dateModification: '2026-12-01T10:00:00+01:00',
}
const page = (idPage: number, numeroPage: number, ordre: number, idQuiz: number | null) => ({
  idPage, numeroPage, ordre, type: idQuiz === null ? 'CLASSEMENT' : 'QUIZ', idQuestion: idQuiz === null ? null : idPage, idQuiz,
  titreQuiz: idQuiz === null ? null : `Quiz ${idQuiz}`, idClassement: idQuiz === null ? 1 : null,
  nomClassement: idQuiz === null ? 'Semestre' : null,
})
// Étapes : 1 page 1, 2 Q1, 3 autre quiz, 4 page 2, 5 Q2, 6 classement, 7 page 3.
const PAGES = [page(12, 1, 0, 3), page(20, 1, 1, 9), page(13, 2, 0, 3), page(21, 2, 1, null)]
const FICHIER = 'GET /api/cours/4/versions/8/fichier'
const SUIVANTE = 'POST /api/sessions/7/questions/suivante'

/** Séance simulée : `position` et `ouverte` avancent avec les commandes, comme le back. */
function monter(adresse: string, { position = 0, ouverte = false, etat = {} as object, repondre = null as ((requete: string) => Response | null) | null } = {}) {
  const seance = { position, ouverte, terminee: false }
  const lire = () => {
    const { position: p } = seance
    const question = questionJson({ idQuestion: 11 + p, position: p, echeance: null })
    if (seance.terminee) return etatJson({ statut: 'CLOTUREE', position: p, lienAcces: undefined, qrCode: undefined })
    if (p === 0) return etatJson(etat)
    if (seance.ouverte) return etatQuestionOuverteJson({ position: p, question, ...etat })
    return etatJson({ statut: 'EN_COURS', position: p, question, correction: correctionJson({ idQuestion: 11 + p, position: p }), ...etat })
  }
  const requetes = backSimule((r) => {
    const reponse = repondre?.(r) ?? null
    if (reponse !== null) return reponse
    if (r === 'GET /api/cours/4') return reponseJson(COURS)
    if (r === 'GET /api/cours/4/versions/8/pages') return reponseJson(PAGES)
    if (r === 'GET /api/cours/4/versions/8/fichier') return new Response(new ArrayBuffer(8))
    if (r === 'GET /api/quiz/3/deroule') return reponseJson(derouleJson())
    if (r === 'GET /api/sessions/7/classement') {
      return reponseJson({ titre: 'Quiz 3', position: 1, cumule: false, nombreParticipants: 1, lignes: [] })
    }
    if (r === SUIVANTE) {
      seance.position++
      seance.ouverte = true
    }
    if (r.endsWith('/courante/cloture')) seance.ouverte = false
    if (r === 'POST /api/sessions/7/cloture') seance.terminee = true
    return reponseJson(lire())
  })
  render(
    <StrictMode><RouteurDeTest initialEntries={[adresse]}>
      <Adresse />
      <Routes>
        <Route element={<PresentationEnSeance />}>
          <Route path="/cours/:idCours/presentation/:idSession" element={<RoutePresentation />} />
          <Route path="/seances/:idSession" element={<RouteSeance />} />
          <Route path="/seances/:idSession/classement" element={<RouteClassement />} />
        </Route>
        <Route path="*" element={<p>ailleurs</p>} />
      </Routes>
    </RouteurDeTest></StrictMode>,
  )
  return { requetes, seance }
}

function Adresse() {
  const { pathname, search } = useLocation()
  return <output data-testid="adresse">{pathname + search}</output>
}
const adresse = () => screen.getByTestId('adresse').textContent
const bouton = (name: string) => screen.getByRole('button', { name })
const cliquer = async (name: string) => userEvent.click(await screen.findByRole('button', { name }))

let document: ReturnType<typeof fauxDocumentPdf>
beforeEach(() => {
  installerFauxNavigateur()
  document = fauxDocumentPdf(3)
  pdf.ouvrir.mockReset().mockImplementation(async () => document)
})

describe('E13 « Présentation du cours »', () => {
  it('première page du PDF, accès et connectés dès le début, sans rien lancer', async () => {
    const { requetes } = monter('/cours/4/presentation/7')
    expect(await screen.findByRole('img', { name: 'Page 1' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'R5.08 Qualité' })).toBeVisible()
    expect(screen.getByText('Page 1 / 3')).toBeVisible()
    expect(screen.getByRole('img', { name: /QR code/ })).toBeVisible()
    expect(screen.getByText('http://localhost:5173/rejoindre/code-acces')).toBeVisible()
    expect(screen.getByText('2 questions à poser')).toBeVisible()
    expect(bouton('Précédent')).toBeDisabled()
    // Page entière : largeur et hauteur du conteneur.
    await waitFor(() => expect(document.rendrePage).toHaveBeenCalledWith(1, expect.any(HTMLCanvasElement), 200, 100))
    expect(requetes.some((r) => r.startsWith('POST'))).toBe(false)
  })

  it('parcours complet : pages, questions à leur place, classement, dernière page ; la séance reste ouverte', async () => {
    const { requetes, seance } = monter('/cours/4/presentation/7')
    await cliquer('Suivant')
    expect(await screen.findByRole('heading', { name: 'Question 1' })).toBeVisible()
    expect(requetes).not.toContain(SUIVANTE)

    await cliquer('Lancer la question')
    await waitFor(() => expect(adresse()).toBe('/seances/7?cours=4&etape=2'))
    expect(await screen.findByRole('button', { name: 'Retour au cours' })).toBeDisabled()
    await cliquer('Clore maintenant')
    await waitFor(() => expect(bouton('Retour au cours')).toBeEnabled())
    expect(screen.queryByRole('button', { name: 'Question suivante' })).toBeNull()
    await cliquer('Retour au cours')
    expect(adresse()).toBe('/cours/4/presentation/7?etape=3')

    // Autre quiz du cours : pas de lancement, page suivante.
    expect(await screen.findByText(/fait partie d'un autre quiz \(Quiz 9\)/)).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Lancer la question' })).toBeNull()
    await cliquer('Suivant')
    expect(await screen.findByRole('img', { name: 'Page 2' })).toBeInTheDocument()

    await cliquer('Suivant')
    await cliquer('Lancer la question')
    await cliquer('Clore maintenant')
    await waitFor(() => expect(bouton('Retour au cours')).toBeEnabled())
    await cliquer('Retour au cours')

    await cliquer('Afficher le classement')
    expect(adresse()).toBe('/seances/7/classement?cours=4&etape=6')
    await cliquer('Page suivante du cours')
    expect(await screen.findByRole('img', { name: 'Page 3' })).toBeInTheDocument()
    expect(screen.getByText('0 question à poser')).toBeVisible()
    expect(bouton('Suivant')).toBeDisabled()
    // Une commande par question, aucune après la dernière.
    expect(requetes.filter((r) => r === SUIVANTE)).toHaveLength(2)
    expect(seance.terminee).toBe(false)
  })

  it('flèches du clavier et télécommande ; ignorées pendant la confirmation', async () => {
    monter('/cours/4/presentation/7')
    await screen.findByText('Page 1 / 3')
    await userEvent.keyboard('{ArrowLeft}')
    expect(screen.getByText('Page 1 / 3')).toBeVisible()
    await userEvent.keyboard('{ArrowRight}')
    expect(adresse()).toBe('/cours/4/presentation/7?etape=2')
    await userEvent.keyboard('{PageDown}{PageDown}')
    expect(screen.getByText('Page 2 / 3')).toBeVisible()
    await userEvent.keyboard('{PageUp}{ArrowLeft}{ArrowLeft}')
    expect(screen.getByText('Page 1 / 3')).toBeVisible()
    await cliquer('Clore le quiz')
    await userEvent.keyboard('{ArrowRight}')
    expect(screen.getByText('Page 1 / 3')).toBeVisible()
  })

  it('question précédente non posée : pas de lancement, propose d\'y aller', async () => {
    const { requetes } = monter('/cours/4/presentation/7?etape=5')
    expect(await screen.findByText(/La question 1 n'a pas encore été posée/)).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Lancer la question' })).toBeNull()
    await cliquer('Aller à la question 1')
    expect(adresse()).toBe('/cours/4/presentation/7?etape=2')
    expect(bouton('Lancer la question')).toBeEnabled()
    expect(requetes).not.toContain(SUIVANTE)
  })

  it('question déjà posée : pas de relance ; repères cliquables', async () => {
    monter('/cours/4/presentation/7?etape=2', { position: 1 })
    expect(await screen.findByText('Cette question a déjà été posée.')).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Lancer la question' })).toBeNull()
    expect(bouton('Question 1')).toHaveAttribute('aria-current', 'page')
    await cliquer('Classement : Semestre')
    expect(adresse()).toBe('/cours/4/presentation/7?etape=6')
  })

  it('question posée entre-temps dans un autre onglet : rien n\'est lancé à sa place', async () => {
    const { requetes, seance } = monter('/cours/4/presentation/7?etape=2')
    await screen.findByRole('button', { name: 'Lancer la question' })
    seance.position = 2
    await cliquer('Lancer la question')
    expect(await screen.findByText('Cette question a déjà été posée.')).toBeVisible()
    expect(requetes).not.toContain(SUIVANTE)
  })

  it('reprise sans étape : page qui suit la dernière question posée', async () => {
    monter('/cours/4/presentation/7', { position: 2 })
    expect(await screen.findByRole('heading', { name: 'Semestre' })).toBeVisible()
  })

  it('question ouverte au rechargement : ramène à E5, avec le retour vers la page suivante', async () => {
    monter('/cours/4/presentation/7?etape=1', { position: 2, ouverte: true })
    await waitFor(() => expect(adresse()).toBe('/seances/7?cours=4&etape=5'))
  })

  it.each([
    ['quiz noté', { modeNote: true }],
    ['quiz absent du cours', { idQuiz: 77 }],
  ])('%s : E5 seul, avec « Démarrer »', async (_, etat) => {
    monter('/cours/4/presentation/7', { etat })
    expect(await screen.findByRole('button', { name: 'Démarrer' })).toBeVisible()
    expect(adresse()).toBe('/seances/7')
  })

  it('« Clore le quiz » : confirmation, puis séance terminée et retour à l\'éditeur', async () => {
    const { requetes } = monter('/cours/4/presentation/7')
    await cliquer('Clore le quiz')
    expect(requetes).not.toContain('POST /api/sessions/7/cloture')
    await cliquer('Terminer la séance')
    expect(await screen.findByText(/La séance est terminée/)).toBeVisible()
    await cliquer('Retour à l\'éditeur')
    expect(adresse()).toBe('/cours/4/editeur')
  })

  it('401 : connexion avec le retour vers la même page', async () => {
    monter('/cours/4/presentation/7?etape=4', { repondre: () => erreurJson(401, 'Vous devez être connecté.') })
    await waitFor(() => expect(adresse()).toBe(`/connexion?retour=${encodeURIComponent('/cours/4/presentation/7?etape=4')}`))
  })

  it.each([
    [403, 'Action non autorisée.'],
    [404, 'Cette séance n\'existe pas ou a été supprimée.'],
  ])('séance refusée (%i) : message du back et retour à l\'éditeur', async (statut, message) => {
    monter('/cours/4/presentation/7', {
      repondre: (r) => (r === 'GET /api/sessions/7' ? erreurJson(statut, message) : null),
    })
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(bouton('Retour à l\'éditeur')).toBeVisible()
  })

  it('PDF illisible : message, « Réessayer », et le quiz seul dans E5', async () => {
    let panne = true
    const { requetes } = monter('/cours/4/presentation/7', {
      repondre: (r) => (panne && r.endsWith('/fichier') ? erreurJson(404, 'Le fichier de ce cours a été supprimé.') : null),
    })
    expect(await screen.findByRole('alert')).toHaveTextContent('Le fichier de ce cours a été supprimé.')
    panne = false
    await cliquer('Réessayer')
    expect(await screen.findByText('Page 1 / 3')).toBeVisible()
    expect(requetes.filter((r) => r === FICHIER)).toHaveLength(2)
  })

  it('PDF illisible : « Continuer sans le cours » ouvre E5', async () => {
    monter('/cours/4/presentation/7', { repondre: (r) => (r.endsWith('/fichier') ? erreurJson(500, 'Panne') : null) })
    await cliquer('Continuer sans le cours')
    expect(adresse()).toBe('/seances/7')
  })

  it('E13 → E5 → E13 → E6 → E13 : un seul téléchargement, document gardé ouvert, pages relues sans attendre', async () => {
    const { requetes } = monter('/cours/4/presentation/7?etape=2')
    await cliquer('Lancer la question')
    await cliquer('Clore maintenant')
    await waitFor(() => expect(bouton('Retour au cours')).toBeEnabled())
    await cliquer('Retour au cours')
    await screen.findByText(/fait partie d'un autre quiz/)
    await cliquer('Classement : Semestre')
    await cliquer('Afficher le classement')
    await cliquer('Page suivante du cours')
    expect(await screen.findByRole('img', { name: 'Page 3' })).toBeInTheDocument()
    expect(requetes.filter((r) => r === FICHIER)).toHaveLength(1)
    expect(pdf.ouvrir).toHaveBeenCalledOnce()
    expect(document.fermer).not.toHaveBeenCalled()
    await waitFor(() => expect(requetes.filter((r) => r === 'GET /api/cours/4/versions/8/pages').length).toBeGreaterThan(1))
  })

  it('séance terminée depuis E5 : document fermé une fois, avant même de quitter l\'écran', async () => {
    monter('/cours/4/presentation/7?etape=2')
    await cliquer('Lancer la question')
    await cliquer('Clore le quiz')
    expect(document.fermer).not.toHaveBeenCalled()
    await cliquer('Terminer la séance')
    await waitFor(() => expect(document.fermer).toHaveBeenCalledOnce())
    await cliquer('Retour à l\'éditeur')
    expect(document.fermer).toHaveBeenCalledOnce()
  })

  it('sortie vers la connexion (401) : document fermé', async () => {
    let expiree = false
    monter('/cours/4/presentation/7?etape=2', { repondre: () => (expiree ? erreurJson(401, 'Vous devez être connecté.') : null) })
    await screen.findByRole('button', { name: 'Lancer la question' })
    expiree = true
    await cliquer('Lancer la question')
    await waitFor(() => expect(document.fermer).toHaveBeenCalledOnce())
    expect(adresse()).toMatch(/^\/connexion/)
  })

  it('nouvelle version importée pendant la séance : ancien document fermé, nouveau PDF lu', async () => {
    let version = 8
    const { requetes } = monter('/cours/4/presentation/7?etape=6', {
      repondre: (r) => {
        if (r === 'GET /api/cours/4') return reponseJson({ ...COURS, idVersion: version })
        if (r === 'GET /api/cours/4/versions/9/pages') return reponseJson(PAGES)
        return r === 'GET /api/cours/4/versions/9/fichier' ? new Response(new ArrayBuffer(8)) : null
      },
    })
    await cliquer('Afficher le classement')
    await screen.findByRole('button', { name: 'Page suivante du cours' })
    version = 9
    const ancien = document
    document = fauxDocumentPdf(3)
    await cliquer('Page suivante du cours')
    await waitFor(() => expect(requetes).toContain('GET /api/cours/4/versions/9/fichier'))
    await waitFor(() => expect(ancien.fermer).toHaveBeenCalledOnce())
    expect(await screen.findByText('Page 3 / 3')).toBeVisible()
    expect(document.fermer).not.toHaveBeenCalled()
  })

  it('E5 seul (quiz noté, passage automatique) : ni cours ni PDF lus', async () => {
    const { requetes } = monter('/seances/7')
    await screen.findByRole('button', { name: 'Démarrer' })
    expect(requetes.some((r) => r.startsWith('GET /api/cours'))).toBe(false)
    expect(pdf.ouvrir).not.toHaveBeenCalled()
  })

  it.each(['/cours/abc/presentation/7', '/cours/4/presentation/0'])('%s : message, aucun appel au back', async (chemin) => {
    const { requetes } = monter(chemin)
    expect(screen.getByRole('alert')).toBeVisible()
    await act(async () => undefined)
    expect(requetes).toEqual([])
  })
})
