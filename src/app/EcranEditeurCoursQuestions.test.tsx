// Assemblage de E3 pour l'UC4 (plan UC4, B5) : le contenu des questions des pages de quiz s'affiche, s'édite et
// s'enregistre dans l'éditeur réel ; « Lancer » tient compte des questions incomplètes. Fausses API, aucun serveur.
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes, useLocation } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ApiEditeurCours } from '../features/cours/application/useEditeurCours.ts'
import type { Cours, PageInseree } from '../features/cours/domain/cours.ts'
import type { ApiContenus } from '../features/quiz/application/useContenusQuestions.ts'
import { BAREME_PAR_DEFAUT } from '../features/quiz/domain/bareme.ts'
import type { BaremeEnregistre } from '../features/quiz/domain/bareme.ts'
import type { ApiDeroule } from '../features/quiz/application/useDeroule.ts'
import type { ApiDureeQuiz } from '../features/quiz/application/useDureeQuiz.ts'
import { contenuDepuisServeur } from '../features/quiz/domain/contenuQuestion.ts'
import type { ContenuEnregistre } from '../features/quiz/domain/contenuQuestion.ts'
import { DEROULE_EDITE_PAR_DEFAUT } from '../features/quiz/domain/deroule.ts'
import { ErreurHttp } from '../shared/http/ErreurHttp.ts'
import { fauxDocumentPdf, installerFauxNavigateur } from '../test/fauxNavigateur.ts'
import { RouteurDeTest } from '../test/RouteurDeTest.tsx'
import { EcranEditeurCours } from './EcranEditeurCours.tsx'

const COURS: Cours = { idCours: 7, titre: 'Réseaux', archive: false, version: { idVersion: 3, numero: 2, nbPages: 4 } }
const PAGES: PageInseree[] = [
  { idPage: 1, numeroPage: 1, ordre: 0, type: 'QUIZ', titreQuiz: 'Quiz 1', idQuiz: 40, idQuestion: 20 },
  { idPage: 2, numeroPage: 2, ordre: 0, type: 'QUIZ', titreQuiz: 'Quiz 1', idQuiz: 40, idQuestion: 21 },
  { idPage: 3, numeroPage: 3, ordre: 0, type: 'QUIZ', titreQuiz: 'Quiz 2', idQuiz: 41, idQuestion: 22 },
]

const qcm = (idQuestion: number, enonce: string, surcharge: Partial<ContenuEnregistre> = {}): ContenuEnregistre => ({
  idQuestion,
  idQuestionRemplacee: null,
  verrouillee: false,
  contenu: contenuDepuisServeur({
    type: 'QCM',
    enonce,
    propositions: [{ libelle: 'LDAP', estCorrecte: true }, { libelle: 'SMTP', estCorrecte: false }],
    paires: [],
    motifs: [],
    image: null,
  }),
  complete: true,
  manques: [],
  pointsPartielsDesactives: false,
  ...surcharge,
})

const CONTENUS: Record<number, ContenuEnregistre> = {
  20: qcm(20, 'Quel protocole ?'),
  21: qcm(21, '', { complete: false, manques: ['Saisissez l\'énoncé de la question.'] }),
  22: qcm(22, 'Quelle couche ?'),
}

const bareme = (idQuestion: number, surcharge: Partial<BaremeEnregistre> = {}): BaremeEnregistre => ({
  idQuestion,
  bareme: BAREME_PAR_DEFAUT,
  dureeEffectiveSec: 20,
  pointsMinimumJuste: 500,
  modifiable: true,
  ...surcharge,
})

// Question 20 : durée propre de 30 s ; les autres reprennent la durée du quiz (20 s).
const BAREMES: Record<number, BaremeEnregistre> = {
  20: bareme(20, { bareme: { ...BAREME_PAR_DEFAUT, dureeSec: 30 }, dureeEffectiveSec: 30 }),
  21: bareme(21),
  22: bareme(22),
}

function fausseApiEditeur(cours: Cours = COURS) {
  const api = {
    lireCours: async () => cours,
    lirePagesInserees: vi.fn(async () => PAGES),
    lireQuizDuCours: async () => [{ idQuiz: 40, titre: 'Quiz 1' }, { idQuiz: 41, titre: 'Quiz 2' }],
    lireFichierPdf: async () => new ArrayBuffer(8),
    insererPageQuiz: vi.fn(),
    retirerPage: vi.fn(),
    deplacerPage: vi.fn(),
    archiverQuestion: vi.fn<ApiEditeurCours['archiverQuestion']>(async () => ({ resultat: 'REUSSIE', pages: null })),
  }
  // Insertion, retrait et déplacement ne servent pas ici : le type complet de l'API (qui s'enrichit, UC11) reste accepté.
  return api as typeof api & ApiEditeurCours
}

function fausseApiContenus(surcharge: Partial<ApiContenus> = {}) {
  const base = {
    lireContenu: vi.fn<ApiContenus['lireContenu']>(async (id) => CONTENUS[id]),
    enregistrerContenu: vi.fn<ApiContenus['enregistrerContenu']>(async (id) => CONTENUS[id]),
    lireBareme: vi.fn<ApiContenus['lireBareme']>(async (id) => BAREMES[id]),
    enregistrerBareme: vi.fn<ApiContenus['enregistrerBareme']>(async (id, corps) => bareme(id, {
      bareme: { pointsMax: corps.pointsMax, decroissance: corps.decroissanceTemps, pointsPartiels: corps.pointsPartiels, dureeSec: corps.dureeSec },
      dureeEffectiveSec: corps.dureeSec ?? 20,
      pointsMinimumJuste: corps.decroissanceTemps ? corps.pointsMax / 2 : corps.pointsMax,
    })),
    televerserImage: vi.fn<ApiContenus['televerserImage']>(),
    lireImage: vi.fn<ApiContenus['lireImage']>(),
    testerMotif: vi.fn<ApiContenus['testerMotif']>(),
  }
  return { ...base, ...surcharge } as typeof base
}

function Connexion() {
  const { pathname, search } = useLocation()
  return <p>connexion : {pathname + search}</p>
}

const apiDeroule: ApiDeroule = {
  lireDeroule: async () => ({ deroule: DEROULE_EDITE_PAR_DEFAUT, modeModifie: false, modifiable: true }),
  enregistrerDeroule: async (_id, deroule) => ({ deroule, modeModifie: false, modifiable: true }),
}

const apiDuree: ApiDureeQuiz = {
  lireDuree: async (idQuiz) => ({ idQuiz, dureeParDefautSec: 20, modifiable: true, questions: [] }),
  definirDuree: async (idQuiz, d) => ({ idQuiz, dureeParDefautSec: d, modifiable: true, questions: [20, 21, 22].map((idQuestion) => ({
    idQuestion, dureeSec: idQuestion === 20 ? 30 : null, dureeEffectiveSec: idQuestion === 20 ? 30 : d,
  })) }),
}

function monter(apiEditeur = fausseApiEditeur(), api = fausseApiContenus()) {
  render(
    <RouteurDeTest initialEntries={['/cours/7/editeur']}>
      <Routes>
        <Route
          path="/cours/:idCours/editeur"
          element={(
            <EcranEditeurCours
              idCours={7}
              options={{ api: apiEditeur, ouvrirPdf: async () => fauxDocumentPdf(4) }}
              contenus={{ api, urls: { creer: () => 'blob:1', liberer: () => undefined } }}
              apiDeroule={apiDeroule}
              apiDuree={apiDuree}
            />
          )}
        />
        <Route path="/connexion" element={<Connexion />} />
        <Route path="/cours" element={<p>mes cours</p>} />
        <Route path="/seances/:idSession" element={<p>séance</p>} />
      </Routes>
    </RouteurDeTest>,
  )
  return { apiEditeur, api }
}

const pagesQuiz = () => screen.getAllByRole('button', { name: /Page de quiz/ })

beforeEach(installerFauxNavigateur)

describe('E3 branché sur les questions (UC4)', () => {
  it('une page de quiz affiche sa question dans l\'aperçu et dans le panneau ; le contenu de toutes les questions est lu', async () => {
    const { api } = monter()
    await screen.findByRole('button', { name: 'Lancer la présentation' })
    await userEvent.click(pagesQuiz()[0])
    expect(await screen.findByText('Quiz 1 · Question 1 sur 2')).toBeVisible()
    expect(screen.getByText('Quel protocole ?', { selector: 'p' })).toBeVisible()
    expect(screen.getByRole('textbox', { name: 'Énoncé' })).toHaveValue('Quel protocole ?')
    expect(screen.getByRole('textbox', { name: 'Proposition A' })).toHaveValue('LDAP')
    expect(screen.getByRole('checkbox', { name: 'A est une bonne réponse' })).toBeChecked()
    await waitFor(() => expect(api.lireContenu).toHaveBeenCalledTimes(3))
    await userEvent.click(pagesQuiz()[1])
    expect(await screen.findByText('Quiz 1 · Question 2 sur 2')).toBeVisible()
    expect(screen.getByText('Saisissez l\'énoncé de la question.')).toBeVisible()
    expect(api.lireContenu).toHaveBeenCalledTimes(3)
  })

  it('« Lancer » est désactivé pour un quiz qui a une question incomplète, pas pour les autres', async () => {
    monter()
    const lancer = await screen.findByRole('button', { name: 'Lancer la présentation' })
    await userEvent.click(pagesQuiz()[0])
    await waitFor(() => expect(lancer).toBeDisabled())
    expect(screen.getByText('Une question est incomplète. Complétez-la avant de lancer.', { selector: '.pop-in p' })).toBeVisible()
    await userEvent.click(pagesQuiz()[2])
    await waitFor(() => expect(lancer).toBeEnabled())
  })

  it('« Lancer » sans page sélectionnée : le quiz choisi dans la liste est vérifié (QUIZZARD-61)', async () => {
    monter()
    const lancer = await screen.findByRole('button', { name: 'Lancer la présentation' })
    const liste = screen.getByRole('combobox', { name: 'Quiz à lancer' })
    // Quiz 1 (proposé d'abord) a une question incomplète ; Quiz 2 est complet.
    await waitFor(() => expect(lancer).toBeDisabled())
    await userEvent.selectOptions(liste, '41')
    await waitFor(() => expect(lancer).toBeEnabled())
    await userEvent.selectOptions(liste, '40')
    await waitFor(() => expect(lancer).toBeDisabled())
  })

  it('« Enregistrer » : désactivé sans modification, envoie le contenu de la page affichée, puis se désactive', async () => {
    const { api } = monter()
    await screen.findByRole('button', { name: 'Lancer la présentation' })
    await userEvent.click(pagesQuiz()[0])
    const enregistrer = await screen.findByRole('button', { name: 'Enregistrer' })
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Énoncé' })).toHaveValue('Quel protocole ?'))
    expect(enregistrer).toBeDisabled()
    await userEvent.type(screen.getByRole('textbox', { name: 'Énoncé' }), ' (LDAP)')
    expect(enregistrer).toBeEnabled()
    await userEvent.click(enregistrer)
    await waitFor(() => expect(api.enregistrerContenu).toHaveBeenCalledTimes(1))
    const [id, corps] = api.enregistrerContenu.mock.calls[0]
    expect(id).toBe(20)
    expect(corps).toMatchObject({ type: 'QCM', enonce: 'Quel protocole ? (LDAP)', idImage: null })
    await waitFor(() => expect(enregistrer).toBeDisabled())
    // La confirmation est annoncée aux lecteurs d'écran.
    expect(screen.getAllByRole('status').some((s) => s.textContent?.includes('Question enregistrée.'))).toBe(true)
  })

  it('un brouillon est gardé quand on change de page ; l\'alerte de fermeture tient compte de tous les brouillons', async () => {
    monter()
    await screen.findByRole('button', { name: 'Lancer la présentation' })
    await userEvent.click(pagesQuiz()[0])
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Énoncé' })).toHaveValue('Quel protocole ?'))
    await userEvent.type(screen.getByRole('textbox', { name: 'Énoncé' }), '!')
    await userEvent.click(pagesQuiz()[2])
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Énoncé' })).toHaveValue('Quelle couche ?'))
    // Sur l'autre page, « Enregistrer » est désactivé mais la fermeture de l'onglet est signalée.
    expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeDisabled()
    const fermeture = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(fermeture)
    expect(fermeture.defaultPrevented).toBe(true)
    await userEvent.click(pagesQuiz()[0])
    expect(screen.getByRole('textbox', { name: 'Énoncé' })).toHaveValue('Quel protocole ?!')
    expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeEnabled()
  })

  it('enregistrement refusé : message du dossier dans le panneau, brouillon conservé', async () => {
    const api = fausseApiContenus({
      enregistrerContenu: vi.fn(async () => {
        throw new ErreurHttp(409, { error: 'x', request_id: 'req-9', code: 'QUIZ_EN_SEANCE' })
      }),
    })
    monter(fausseApiEditeur(), api)
    await screen.findByRole('button', { name: 'Lancer la présentation' })
    await userEvent.click(pagesQuiz()[0])
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Énoncé' })).toHaveValue('Quel protocole ?'))
    await userEvent.type(screen.getByRole('textbox', { name: 'Énoncé' }), '!')
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    const alerte = await screen.findByRole('alert')
    expect(alerte).toHaveTextContent('Ce quiz est en cours de séance : réessayez après sa clôture.')
    expect(alerte).toHaveTextContent('Référence req-9')
    expect(screen.getByRole('textbox', { name: 'Énoncé' })).toHaveValue('Quel protocole ?!')
    expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeEnabled()
  })

  it('question verrouillée remplacée par une copie : l\'éditeur relit le cours', async () => {
    const api = fausseApiContenus({ enregistrerContenu: vi.fn(async () => qcm(41, 'Quel protocole ?!', { idQuestionRemplacee: 20 })) })
    const { apiEditeur } = monter(fausseApiEditeur(), api)
    await screen.findByRole('button', { name: 'Lancer la présentation' })
    await userEvent.click(pagesQuiz()[0])
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Énoncé' })).toHaveValue('Quel protocole ?'))
    await userEvent.type(screen.getByRole('textbox', { name: 'Énoncé' }), '!')
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    await waitFor(() => expect(apiEditeur.lirePagesInserees).toHaveBeenCalledTimes(2))
    // Rechargé : les questions sont relues (époque suivante).
    await waitFor(() => expect(api.lireContenu.mock.calls.length).toBeGreaterThanOrEqual(6))
  })

  it('401 à la lecture d\'une question : /connexion?retour=/cours/7/editeur', async () => {
    const api = fausseApiContenus({ lireContenu: vi.fn(async () => { throw new ErreurHttp(401, { error: 'Non', request_id: 'r' }) }) })
    monter(fausseApiEditeur(), api)
    expect(await screen.findByText(`connexion : /connexion?retour=${encodeURIComponent('/cours/7/editeur')}`)).toBeInTheDocument()
  })

  it('lecture d\'une question qui échoue : message et « Réessayer », sans bloquer les autres', async () => {
    let appels = 0
    const api = fausseApiContenus({
      lireContenu: vi.fn(async (id: number) => {
        if (id === 20 && appels++ === 0) throw new ErreurHttp(500, { error: 'x', request_id: 'req-3', code: 'ERREUR_SERVEUR' })
        return CONTENUS[id]
      }),
    })
    monter(fausseApiEditeur(), api)
    await screen.findByRole('button', { name: 'Lancer la présentation' })
    await userEvent.click(pagesQuiz()[0])
    const alerte = await screen.findByRole('alert')
    expect(alerte).toHaveTextContent('Le contenu de la question n\'a pas pu être chargé, réessayez.')
    await userEvent.click(within(alerte).getByRole('button', { name: 'Réessayer' }))
    expect(await screen.findByText('Quiz 1 · Question 1 sur 2')).toBeVisible()
  })

  it('cours archivé (lecture seule) : aucune question n\'est lue', async () => {
    const api = fausseApiContenus()
    monter(fausseApiEditeur({ ...COURS, archive: true }), api)
    await screen.findByText('Ce cours est archivé : il n\'est plus modifiable.')
    await userEvent.click(pagesQuiz()[0])
    expect(screen.queryByRole('textbox', { name: 'Énoncé' })).toBeNull()
    expect(api.lireContenu).not.toHaveBeenCalled()
  })

  it('page du PDF ou page sans question : rien de plus que l\'encadré de l\'UC3', async () => {
    const api = fausseApiContenus()
    monter(fausseApiEditeur(), api)
    await screen.findByRole('button', { name: 'Lancer la présentation' })
    expect(screen.queryByRole('textbox', { name: 'Énoncé' })).toBeNull()
    expect(screen.queryByText('Éléments 8, 12 et 14 à 17 : hors périmètre UC4')).toBeNull()
  })
})

describe('E3 branché sur le barème et la durée (UC13)', () => {
  const ouvrirPage = async (indice = 0) => {
    await screen.findByRole('button', { name: 'Lancer la présentation' })
    await userEvent.click(pagesQuiz()[indice])
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Énoncé' })).not.toHaveValue(''))
  }

  it('barème et durée de la question dans le panneau ; la phrase de l\'aperçu vient du serveur', async () => {
    monter()
    await ouvrirPage()
    expect(screen.getByRole('textbox', { name: 'Points maximum' })).toHaveValue(new Intl.NumberFormat('fr-FR').format(1000))
    expect(screen.getByRole('switch', { name: 'Décroissance, moitié des points à la limite' })).toBeChecked()
    expect(screen.getByRole('switch', { name: 'Points partiels' })).not.toBeChecked()
    expect(screen.getByRole('textbox', { name: 'Durée maximale' })).toHaveValue('30')
    expect(screen.getByText(/^Réponse juste : de 1.000 à 500 points, 30 s$/)).toBeVisible()
    // La durée du quiz sert aux questions sans durée propre.
    await userEvent.click(pagesQuiz()[2])
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Énoncé' })).toHaveValue('Quelle couche ?'))
    expect(screen.getByRole('textbox', { name: 'Durée maximale' })).toHaveValue('')
    expect(screen.getByRole('textbox', { name: 'Durée maximale' })).toHaveAttribute('placeholder', 'Durée du quiz (20 s)')
  })

  it('bande des pages : type et durée de chaque question lue', async () => {
    monter()
    await screen.findByRole('button', { name: 'Lancer la présentation' })
    expect(await screen.findByText('QCM · 30 s')).toBeVisible()
    expect(screen.getAllByText('QCM · 20 s')).toHaveLength(2)
  })

  it('barème seul modifié : « Enregistrer » envoie le barème, pas le contenu ; la phrase suit la réponse du serveur', async () => {
    const { api } = monter()
    await ouvrirPage()
    const points = screen.getByRole('textbox', { name: 'Points maximum' })
    await userEvent.clear(points)
    await userEvent.type(points, '800')
    await userEvent.click(screen.getByRole('switch', { name: 'Décroissance, moitié des points à la limite' }))
    // Modifié : la phrase du serveur serait périmée, elle disparaît.
    expect(screen.queryByText(/Réponse juste/)).toBeNull()
    await userEvent.click(screen.getByRole('radio', { name: '45 s' }))
    expect(screen.getByRole('textbox', { name: 'Durée maximale' })).toHaveValue('45')
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    await waitFor(() => expect(api.enregistrerBareme).toHaveBeenCalledTimes(1))
    expect(api.enregistrerBareme.mock.calls[0].slice(0, 2)).toEqual([20, {
      pointsMax: 800, decroissanceTemps: false, pointsPartiels: false, dureeSec: 45,
    }])
    expect(api.enregistrerContenu).not.toHaveBeenCalled()
    expect(await screen.findByText('Réponse juste : 800 points, 45 s')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeDisabled()
  })

  it('barème hors bornes : message du dossier sous le champ, « Enregistrer » désactivé', async () => {
    const { api } = monter()
    await ouvrirPage()
    const points = screen.getByRole('textbox', { name: 'Points maximum' })
    await userEvent.clear(points)
    await userEvent.type(points, '3000')
    expect(screen.getByText('Les points maximum vont de 0 à 2 000.')).toBeVisible()
    expect(points).toHaveAccessibleDescription('Les points maximum vont de 0 à 2 000.')
    const duree = screen.getByRole('textbox', { name: 'Durée maximale' })
    await userEvent.clear(duree)
    await userEvent.type(duree, '5')
    expect(screen.getByText('La durée va de 10 s à 10 min.')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeDisabled()
    expect(api.enregistrerBareme).not.toHaveBeenCalled()
  })

  it('refus du serveur : message du dossier dans le panneau et sous le champ', async () => {
    const api = fausseApiContenus({
      enregistrerBareme: vi.fn(async () => {
        throw new ErreurHttp(422, { error: 'x', request_id: 'req-4', code: 'DUREE_INVALIDE', champs: { dureeSec: 'x' } })
      }),
    })
    monter(fausseApiEditeur(), api)
    await ouvrirPage()
    await userEvent.click(screen.getByRole('radio', { name: '45 s' }))
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    const alerte = await screen.findByRole('alert')
    expect(alerte).toHaveTextContent('La durée va de 10 s à 10 min.')
    expect(alerte).toHaveTextContent('Référence req-4')
    expect(screen.getByRole('textbox', { name: 'Durée maximale' })).toHaveAccessibleDescription('La durée va de 10 s à 10 min.')
    expect(screen.getByRole('textbox', { name: 'Durée maximale' })).toHaveValue('45')
  })

  it('quiz en séance : barème figé avec le message du dossier', async () => {
    const api = fausseApiContenus({ lireBareme: vi.fn(async (id: number) => bareme(id, { modifiable: false })) })
    monter(fausseApiEditeur(), api)
    await ouvrirPage()
    expect(screen.getByText('Ce quiz est en cours de séance : réessayez après sa clôture.')).toBeVisible()
    expect(screen.getByRole('textbox', { name: 'Points maximum' })).toHaveAttribute('readonly')
    expect(screen.getByRole('switch', { name: 'Points partiels' })).toBeDisabled()
    expect(screen.getByRole('radio', { name: '45 s' })).toBeDisabled()
  })

  it('réponse libre : points partiels désactivés avec leur explication', async () => {
    monter()
    await ouvrirPage()
    await userEvent.click(screen.getByRole('switch', { name: 'Points partiels' }))
    expect(screen.getByRole('switch', { name: 'Points partiels' })).toBeChecked()
    await userEvent.click(screen.getByRole('radio', { name: 'Réponse libre' }))
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Changer de type' }))
    const partiels = screen.getByRole('switch', { name: 'Points partiels' })
    expect(partiels).toBeDisabled()
    expect(partiels).not.toBeChecked()
    expect(partiels).toHaveAccessibleDescription('Sans objet pour une réponse libre : tout ou rien.')
  })
})

describe('E3 : durée du quiz reportée sur ses questions (QUIZZARD-171)', () => {
  it('« Enregistrer » : la durée affichée des questions sans durée propre suit, sans recharger', async () => {
    const { api } = monter()
    await waitFor(() => expect(api.lireBareme).toHaveBeenCalledTimes(3))
    await userEvent.click((await screen.findAllByRole('button', { name: /Page de quiz/ }))[1])
    const duree = await screen.findByRole('textbox', { name: 'Durée maximale' })
    expect(duree).toHaveAttribute('placeholder', 'Durée du quiz (20 s)')
    const dureeQuiz = await screen.findByLabelText('Temps par question')
    await userEvent.clear(dureeQuiz)
    await userEvent.type(dureeQuiz, '30')
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    await waitFor(() => expect(duree).toHaveAttribute('placeholder', 'Durée du quiz (30 s)'))
    expect(pagesQuiz()[1]).toHaveTextContent('QCM · 30 s')
    expect(pagesQuiz()[0]).toHaveTextContent('QCM · 30 s')
    expect(api.lireBareme).toHaveBeenCalledTimes(3)
  })
})

describe('E3 : quitter avec des modifications non enregistrées (QUIZZARD-149)', () => {
  const QUESTION = 'Des modifications ne sont pas enregistrées. Quitter quand même ?'
  const dialogue = () => screen.queryByRole('dialog', { name: QUESTION })
  const modifier = async () => {
    await userEvent.click((await screen.findAllByRole('button', { name: /Page de quiz/ }))[0])
    await userEvent.type(await screen.findByRole('textbox', { name: 'Énoncé' }), ' bis')
  }

  it('« ← Mes cours » : confirmation ; « Rester » garde la saisie, « Quitter » part', async () => {
    monter()
    await modifier()
    await userEvent.click(screen.getByRole('link', { name: /Mes cours/ }))
    expect(dialogue()).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Rester' }))
    expect(dialogue()).toBeNull()
    expect(screen.getByRole('textbox', { name: 'Énoncé' })).toHaveValue('Quel protocole ? bis')
    await userEvent.click(screen.getByRole('link', { name: /Mes cours/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Quitter' }))
    expect(await screen.findByText('mes cours')).toBeInTheDocument()
  })

  it('sans modification : départ direct', async () => {
    monter()
    await screen.findAllByRole('button', { name: /Page de quiz/ })
    await userEvent.click(screen.getByRole('link', { name: /Mes cours/ }))
    expect(await screen.findByText('mes cours')).toBeInTheDocument()
  })

  it('« Lancer » : confirmation avant de créer la séance, une seule fois', async () => {
    const faux = vi.fn<typeof fetch>(async (url) => new Response(
      String(url).endsWith('/sessions') ? '{"idSession":9}' : '{}', { status: String(url).endsWith('/sessions') ? 201 : 404 }))
    vi.stubGlobal('fetch', faux)
    const { api } = monter(fausseApiEditeur(), fausseApiContenus({ lireContenu: vi.fn(async (id: number) => qcm(id, 'Quel protocole ?')) }))
    await waitFor(() => expect(api.lireBareme).toHaveBeenCalledTimes(3))
    await modifier()
    const lances = () => faux.mock.calls.filter(([url]) => String(url).endsWith('/sessions'))
    await userEvent.click(screen.getByRole('button', { name: 'Lancer la présentation' }))
    await userEvent.click(screen.getByRole('button', { name: 'Rester' }))
    expect(lances()).toHaveLength(0)
    await userEvent.click(screen.getByRole('button', { name: 'Lancer la présentation' }))
    await userEvent.click(screen.getByRole('button', { name: 'Quitter' }))
    expect(await screen.findByText('séance')).toBeInTheDocument()
    expect(lances()).toHaveLength(1)
  })
})

describe('E3 : image d\'une réponse (QUIZZARD-147)', () => {
  it('image choisie pour la proposition B : téléversée, puis envoyée avec « Enregistrer » sur cette proposition seulement', async () => {
    const api = fausseApiContenus({
      televerserImage: vi.fn<ApiContenus['televerserImage']>(async () => ({
        idImage: 32, largeur: 600, hauteur: 400, typeMime: 'image/png', tailleOctets: 10,
      })),
    })
    monter(fausseApiEditeur(), api)
    await screen.findByRole('button', { name: 'Lancer la présentation' })
    await userEvent.click(pagesQuiz()[0])
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Énoncé' })).toHaveValue('Quel protocole ?'))
    const ajout = screen.getByRole('button', { name: 'Ajouter une image à la proposition B' })
    const champ = ajout.previousElementSibling as HTMLInputElement
    await userEvent.upload(champ, new File([new Uint8Array([0x89, 0x50])], 'b.png', { type: 'image/png' }))
    await waitFor(() => expect(api.televerserImage).toHaveBeenCalledTimes(1))
    expect(await screen.findByRole('button', { name: 'Retirer l\'image de la proposition B' })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    await waitFor(() => expect(api.enregistrerContenu).toHaveBeenCalledTimes(1))
    const [, corps] = api.enregistrerContenu.mock.calls[0]
    expect(corps.propositions).toEqual([
      { libelle: 'LDAP', estCorrecte: true },
      { libelle: 'SMTP', estCorrecte: false, idImage: 32 },
    ])
  })
})
describe('E3 : supprimer la question d\'une page de quiz (QUIZZARD-143)', () => {
  const ouvrir = async (indice = 0) => {
    await screen.findByRole('button', { name: 'Lancer la présentation' })
    await userEvent.click(pagesQuiz()[indice])
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Énoncé' })).not.toHaveValue(''))
  }

  it('« Supprimer la question » sous l\'aperçu, sans « Retirer » (QUIZZARD-183) ; confirmé : DELETE, pages relues, éditeur vidé', async () => {
    const apiEditeur = fausseApiEditeur()
    const { api } = monter(apiEditeur)
    await ouvrir(0)
    const actions = screen.getByRole('group', { name: 'Actions sur la page de quiz' })
    expect(within(actions).queryByRole('button', { name: 'Retirer' })).toBeNull()
    apiEditeur.lirePagesInserees.mockResolvedValueOnce(PAGES.slice(1))
    await userEvent.click(within(actions).getByRole('button', { name: 'Supprimer la question' }))
    const dialogue = screen.getByRole('dialog', { hidden: true })
    await userEvent.click(within(dialogue).getByRole('button', { name: 'Supprimer', hidden: true }))

    await waitFor(() => expect(pagesQuiz()).toHaveLength(2))
    expect(apiEditeur.archiverQuestion).toHaveBeenCalledWith(20, expect.any(AbortSignal))
    expect(screen.queryByRole('textbox', { name: 'Énoncé' })).toBeNull()
    // La question supprimée n'est jamais relue (le back répondrait 404).
    expect(api.lireContenu.mock.calls.filter(([id]) => id === 20)).toHaveLength(1)
  })

  it('quiz en séance (barème non modifiable) : bouton grisé, aucun appel', async () => {
    const api = fausseApiContenus({ lireBareme: vi.fn(async (id: number) => bareme(id, { modifiable: false })) })
    const apiEditeur = fausseApiEditeur()
    monter(apiEditeur, api)
    await ouvrir(0)
    expect(screen.getByRole('button', { name: 'Supprimer la question' })).toBeDisabled()
    expect(apiEditeur.archiverQuestion).not.toHaveBeenCalled()
  })
})

