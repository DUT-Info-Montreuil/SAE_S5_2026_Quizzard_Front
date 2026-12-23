// Assemblage de E3 (plan UC3, D5 et B5) : un 401 mène à l'écran de connexion avec le retour vers l'éditeur ;
// identifiant de cours invalide → « Cours introuvable. » sans appel au back. Faux `fetch`, aucun serveur.
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes, useLocation } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import type { ApiEditeurCours } from '../features/cours/application/useEditeurCours.ts'
import type { Cours, PageInseree } from '../features/cours/domain/cours.ts'
import type { ApiDeroule } from '../features/quiz/application/useDeroule.ts'
import type { ApiDureeQuiz } from '../features/quiz/application/useDureeQuiz.ts'
import { DEROULE_EDITE_PAR_DEFAUT } from '../features/quiz/domain/deroule.ts'
import type { DerouleEdite } from '../features/quiz/domain/deroule.ts'
import { ErreurHttp } from '../shared/http/ErreurHttp.ts'
import { fauxDocumentPdf, installerFauxNavigateur } from '../test/fauxNavigateur.ts'
import { RouteurDeTest } from '../test/RouteurDeTest.tsx'
import { EcranEditeurCours } from './EcranEditeurCours.tsx'
import { RouteEditeur } from './RouteEditeur.tsx'

function Connexion() {
  const { pathname, search } = useLocation()
  return <p>connexion : {pathname + search}</p>
}

describe('EcranEditeurCours', () => {
  it('401 au chargement → /connexion?retour=/cours/7/editeur', async () => {
    const faux = vi.fn<typeof fetch>(async () =>
      new Response(JSON.stringify({ error: 'Non authentifié', request_id: 'r' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      }))
    vi.stubGlobal('fetch', faux)
    render(
      <RouteurDeTest initialEntries={['/cours/7/editeur']}>
        <Routes>
          <Route path="/cours/:idCours/editeur" element={<EcranEditeurCours idCours={7} />} />
          <Route path="/connexion" element={<Connexion />} />
        </Routes>
      </RouteurDeTest>,
    )
    expect(await screen.findByText(`connexion : /connexion?retour=${encodeURIComponent('/cours/7/editeur')}`)).toBeInTheDocument()
    expect(new URL(String(faux.mock.calls[0][0])).pathname).toBe('/api/cours/7')
  })
})

describe('retour vers « Mes cours » (QUIZZARD-142)', () => {
  function MesCours() {
    return <p>écran : Mes cours</p>
  }

  it('« ← Mes cours » ramène à /cours, même quand le cours ne se charge pas', async () => {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>(async () =>
      new Response(JSON.stringify({ error: 'Panne', request_id: 'r' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      })))
    render(
      <RouteurDeTest initialEntries={['/cours/7/editeur']}>
        <Routes>
          <Route path="/cours/:idCours/editeur" element={<EcranEditeurCours idCours={7} />} />
          <Route path="/cours" element={<MesCours />} />
        </Routes>
      </RouteurDeTest>,
    )
    await userEvent.click(await screen.findByRole('link', { name: 'Mes cours' }))
    expect(screen.getByText('écran : Mes cours')).toBeInTheDocument()
  })

  it('identifiant invalide : « Cours introuvable. » avec le retour', () => {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>())
    render(
      <RouteurDeTest initialEntries={['/cours/abc/editeur']}>
        <Routes>
          <Route path="/cours/:idCours/editeur" element={<RouteEditeur />} />
        </Routes>
      </RouteurDeTest>,
    )
    expect(screen.getByRole('link', { name: 'Mes cours' })).toHaveAttribute('href', '/cours')
  })
})

describe('RouteEditeur', () => {
  it.each(['abc', '0', '-3', '1.5'])('identifiant %j : « Cours introuvable. », aucun appel au back', (id) => {
    const faux = vi.fn<typeof fetch>()
    vi.stubGlobal('fetch', faux)
    render(
      <RouteurDeTest initialEntries={[`/cours/${id}/editeur`]}>
        <Routes>
          <Route path="/cours/:idCours/editeur" element={<RouteEditeur />} />
        </Routes>
      </RouteurDeTest>,
    )
    expect(screen.getByRole('alert')).toHaveTextContent('Cours introuvable.')
    expect(faux).not.toHaveBeenCalled()
  })
})

describe('EcranEditeurCours, élément 11 « Lancer la présentation » (UC7)', () => {
  function Seance() {
    const { pathname, state } = useLocation()
    return <p>séance : {pathname} depuis {(state as { retour: string }).retour}</p>
  }

  // Séance lancée pour le quiz 41 du cours (QUIZZARD-181) : E13 si non noté et en passage manuel, sinon E5.
  function Presentation() {
    return <p>présentation : {useLocation().pathname}</p>
  }

  it.each([
    ['non noté, passage manuel : présentation du cours', { idQuiz: 41, modeNote: false }, 'MANUEL', 'présentation : /cours/7/presentation/9'],
    ['non noté, passage automatique : E5', { idQuiz: 41, modeNote: false }, 'AUTO', 'séance : /seances/9 depuis /cours/7/editeur'],
    ['noté : E5', { idQuiz: 41, modeNote: true }, 'MANUEL', 'séance : /seances/9 depuis /cours/7/editeur'],
    ['quiz d\'un autre cours : E5', { idQuiz: 99, modeNote: false }, 'MANUEL', 'séance : /seances/9 depuis /cours/7/editeur'],
    ['déroulé illisible : E5', { idQuiz: 41, modeNote: false }, null, 'séance : /seances/9 depuis /cours/7/editeur'],
  ] as const)('lance le quiz de la page sélectionnée ; %s', async (_, seance, passage, attendu) => {
    installerFauxNavigateur()
    const cours: Cours = { idCours: 7, titre: 'Réseaux', archive: false, version: { idVersion: 3, numero: 2, nbPages: 4 } }
    const pages: PageInseree[] = [
      { idPage: 1, numeroPage: 1, ordre: 0, type: 'QUIZ', titreQuiz: 'Quiz 1', idQuiz: 40 },
      { idPage: 2, numeroPage: 2, ordre: 0, type: 'QUIZ', titreQuiz: 'Quiz 2', idQuiz: 41 },
    ]
    const api: ApiEditeurCours = {
      lireCours: async () => cours,
      lirePagesInserees: async () => pages,
      lireQuizDuCours: async () => [{ idQuiz: 40, titre: 'Quiz 1' }, { idQuiz: 41, titre: 'Quiz 2' }],
      lireFichierPdf: async () => new ArrayBuffer(8),
      insererPageQuiz: vi.fn(),
      insererPageClassement: vi.fn(),
      retirerPage: vi.fn(),
      deplacerPage: vi.fn(),
      archiverQuestion: vi.fn(),
    }
    const faux = vi.fn<typeof fetch>(async (url) => new Response(
      String(url).endsWith('/api/auth/csrf') ? '{}' : JSON.stringify({ idSession: 9, ...seance }),
      { status: String(url).endsWith('/api/auth/csrf') ? 404 : 201, headers: { 'Content-Type': 'application/json' } },
    ))
    vi.stubGlobal('fetch', faux)
    const apiDeroule: ApiDeroule = {
      lireDeroule: async () => {
        if (passage === null) throw new Error('illisible')
        return { deroule: { ...DEROULE_EDITE_PAR_DEFAUT, passage }, modifiable: true, modeModifie: false }
      },
      enregistrerDeroule: vi.fn(),
    }
    render(
      <RouteurDeTest initialEntries={['/cours/7/editeur']}>
        <Routes>
          <Route
            path="/cours/:idCours/editeur"
            element={<EcranEditeurCours idCours={7} options={{ api, ouvrirPdf: async () => fauxDocumentPdf(4) }} apiDeroule={apiDeroule} />}
          />
          <Route path="/seances/:idSession" element={<Seance />} />
          <Route path="/cours/:idCours/presentation/:idSession" element={<Presentation />} />
        </Routes>
      </RouteurDeTest>,
    )

    const liste = await screen.findByRole('combobox', { name: 'Quiz à lancer' })
    expect(liste).toHaveValue('40')
    // Sélection de la seconde page de quiz : plus de liste, c'est son quiz qui est lancé.
    await userEvent.click(screen.getAllByRole('button', { name: /Page de quiz/ })[1])
    expect(screen.queryByRole('combobox')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Lancer la présentation' }))

    expect(await screen.findByText(attendu)).toBeInTheDocument()
    const lancement = faux.mock.calls.find(([url]) => String(url).endsWith('/sessions'))
    expect(new URL(String(lancement?.[0])).pathname).toBe('/api/quiz/41/sessions')
  })
})

describe('EcranEditeurCours, déroulé du quiz (UC14, éléments 14 à 17)', () => {
  const cours: Cours = { idCours: 7, titre: 'Réseaux', archive: false, version: { idVersion: 3, numero: 2, nbPages: 4 } }
  const pages: PageInseree[] = [{ idPage: 1, numeroPage: 2, ordre: 0, type: 'QUIZ', titreQuiz: 'Quiz 1', idQuiz: 40, idQuestion: 21 }]
  const api: ApiEditeurCours = {
    lireCours: async () => cours,
    lirePagesInserees: async () => pages,
    lireQuizDuCours: async () => [{ idQuiz: 40, titre: 'Quiz 1' }],
    lireFichierPdf: async () => new ArrayBuffer(8),
    insererPageQuiz: vi.fn(),
    insererPageClassement: vi.fn(),
    retirerPage: vi.fn(),
    deplacerPage: vi.fn(),
    archiverQuestion: vi.fn(),
  }

  const dureeLue = (modifiable = true) => ({ idQuiz: 40, dureeParDefautSec: 20, modifiable, questions: [] })

  function monter(apiDeroule: ApiDeroule, apiDuree: ApiDureeQuiz = {
    lireDuree: async () => dureeLue(), definirDuree: async (_id, d) => ({ ...dureeLue(), dureeParDefautSec: d }),
  }) {
    installerFauxNavigateur()
    vi.stubGlobal('fetch', vi.fn<typeof fetch>(async () => new Response('{}', { status: 404 })))
    render(
      <RouteurDeTest initialEntries={['/cours/7/editeur']}>
        <Routes>
          <Route
            path="/cours/:idCours/editeur"
            element={<EcranEditeurCours idCours={7} options={{ api, ouvrirPdf: async () => fauxDocumentPdf(4) }} apiDeroule={apiDeroule} apiDuree={apiDuree} />}
          />
        </Routes>
      </RouteurDeTest>,
    )
  }

  it('page de quiz sélectionnée : mode et écrans de sa question, enregistrés par « Enregistrer »', async () => {
    const apiDeroule: ApiDeroule = {
      lireDeroule: vi.fn(async () => ({ deroule: DEROULE_EDITE_PAR_DEFAUT, modeModifie: false, modifiable: true })),
      enregistrerDeroule: vi.fn(async (_id: number, deroule: DerouleEdite) => ({ deroule, modeModifie: true, modifiable: true })),
    }
    monter(apiDeroule)
    await userEvent.click(await screen.findByRole('button', { name: /Page de quiz/ }))

    expect(await screen.findByText('entre la page 2 et la page 3')).toBeInTheDocument()
    expect(apiDeroule.lireDeroule).toHaveBeenCalledWith(40, expect.any(AbortSignal))
    await userEvent.click(screen.getByRole('radio', { name: /Noté/ }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Afficher l\'écran « Classement »' }))
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))

    expect(await screen.findByText('Déroulé enregistré.')).toBeInTheDocument()
    const [idQuiz, envoye] = vi.mocked(apiDeroule.enregistrerDeroule).mock.calls[0]
    expect(idQuiz).toBe(40)
    expect(envoye.note).toBe(true)
    expect(envoye.ecransParQuestion[21].filter((e) => e.actif).map((e) => e.type)).toEqual(['BONNE_REPONSE', 'REPARTITION', 'CLASSEMENT'])
  })

  it('séance en cours (`modifiable` faux) : éléments 14 à 17 grisés dès l\'ouverture (QUIZZARD-172)', async () => {
    monter({
      lireDeroule: async () => ({ deroule: DEROULE_EDITE_PAR_DEFAUT, modeModifie: false, modifiable: false }),
      enregistrerDeroule: vi.fn(),
    }, { lireDuree: async () => dureeLue(false), definirDuree: vi.fn() })
    await userEvent.click(await screen.findByRole('button', { name: /Page de quiz/ }))
    for (const nom of [/^Noté/, 'Non noté', 'Manuel', 'Auto', 'Mon écran', 'Aussi sur téléphones']) {
      expect(await screen.findByRole('radio', { name: nom })).toBeDisabled()
    }
    for (const ecran of screen.getAllByRole('checkbox', { name: /^Afficher l'écran/ })) expect(ecran).toBeDisabled()
    expect(screen.queryByRole('button', { name: /^Déplacer l'écran/ })).toBeNull()
    expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeDisabled()
  })

  it('409 QUIZ_EN_SEANCE : éléments 14 à 17 désactivés, message du back', async () => {
    const message = 'Ce quiz est en cours de séance : réessayez après sa clôture.'
    const apiDeroule: ApiDeroule = {
      lireDeroule: async () => ({ deroule: DEROULE_EDITE_PAR_DEFAUT, modeModifie: false, modifiable: true }),
      enregistrerDeroule: async () => { throw new ErreurHttp(409, { error: message, request_id: 'r', code: 'QUIZ_EN_SEANCE' }) },
    }
    monter(apiDeroule, { lireDuree: async () => dureeLue(false), definirDuree: vi.fn() })
    await userEvent.click(await screen.findByRole('button', { name: /Page de quiz/ }))
    await userEvent.click(await screen.findByRole('radio', { name: 'Auto' }))
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))

    expect(await screen.findByText(message)).toHaveAttribute('role', 'alert')
    expect(screen.getByRole('radio', { name: /Noté/ })).toBeDisabled()
    expect(screen.getByRole('radio', { name: 'Manuel' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeDisabled()
  })
})

describe('EcranEditeurCours, durée par défaut du quiz (UC5)', () => {
  const cours: Cours = { idCours: 7, titre: 'Réseaux', archive: false, version: { idVersion: 3, numero: 2, nbPages: 4 } }
  const pages: PageInseree[] = [{ idPage: 1, numeroPage: 2, ordre: 0, type: 'QUIZ', titreQuiz: 'Quiz 1', idQuiz: 40, idQuestion: 21 }]
  const api: ApiEditeurCours = {
    lireCours: async () => cours,
    lirePagesInserees: async () => pages,
    lireQuizDuCours: async () => [{ idQuiz: 40, titre: 'Quiz 1' }],
    lireFichierPdf: async () => new ArrayBuffer(8),
    insererPageQuiz: vi.fn(),
    insererPageClassement: vi.fn(),
    retirerPage: vi.fn(),
    deplacerPage: vi.fn(),
    archiverQuestion: vi.fn(),
  }
  const apiDeroule: ApiDeroule = {
    lireDeroule: async () => ({ deroule: DEROULE_EDITE_PAR_DEFAUT, modeModifie: false, modifiable: true }),
    enregistrerDeroule: vi.fn(),
  }

  function monter(apiDuree: ApiDureeQuiz) {
    installerFauxNavigateur()
    vi.stubGlobal('fetch', vi.fn<typeof fetch>(async () => new Response('{}', { status: 404 })))
    render(
      <RouteurDeTest initialEntries={['/cours/7/editeur']}>
        <Routes>
          <Route
            path="/cours/:idCours/editeur"
            element={<EcranEditeurCours idCours={7} options={{ api, ouvrirPdf: async () => fauxDocumentPdf(4) }} apiDeroule={apiDeroule} apiDuree={apiDuree} />}
          />
        </Routes>
      </RouteurDeTest>,
    )
  }

  it('durée lue, modifiée, enregistrée seule par « Enregistrer » (le déroulé inchangé n\'est pas envoyé)', async () => {
    const apiDuree: ApiDureeQuiz = {
      lireDuree: vi.fn(async () => ({ idQuiz: 40, dureeParDefautSec: 20, modifiable: true, questions: [] })),
      definirDuree: vi.fn(async (_id: number, d: number) => ({ idQuiz: 40, dureeParDefautSec: d, modifiable: true, questions: [] })),
    }
    monter(apiDuree)
    await userEvent.click(await screen.findByRole('button', { name: /Page de quiz/ }))
    const champ = await screen.findByLabelText('Temps par question')
    expect(champ).toHaveValue('20')
    await userEvent.clear(champ)
    await userEvent.type(champ, '5')
    expect(screen.getByText('La durée va de 10 s à 10 min.')).toHaveAttribute('role', 'alert')
    await userEvent.type(champ, '0')
    expect(screen.queryByText('La durée va de 10 s à 10 min.')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))

    await waitFor(() => expect(apiDuree.definirDuree).toHaveBeenCalledWith(40, 50, expect.any(AbortSignal)))
    expect(apiDeroule.enregistrerDeroule).not.toHaveBeenCalled()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeDisabled())
  })

  it('séance en cours (modifiable faux) : champ en lecture seule', async () => {
    monter({ lireDuree: async () => ({ idQuiz: 40, dureeParDefautSec: 30, modifiable: false, questions: [] }), definirDuree: vi.fn() })
    await userEvent.click(await screen.findByRole('button', { name: /Page de quiz/ }))
    expect(await screen.findByLabelText('Temps par question')).toHaveAttribute('readonly')
  })
})
