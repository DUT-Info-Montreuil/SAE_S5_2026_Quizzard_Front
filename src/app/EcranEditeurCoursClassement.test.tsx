// Assemblage de E3 et UC11 : la liste des classements du dialogue vient de `classement` par `app` (plan UC11, D6) ; un
// classement choisi est inséré par `POST …/versions/{idVersion}/pages` avec le repère de texte, et la page s'affiche.
// Faux `fetch` et fausse API de l'éditeur, aucun serveur ; faux document PDF.
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import type { ApiEditeurCours } from '../features/cours/application/useEditeurCours.ts'
import type { Cours, PageInseree } from '../features/cours/domain/cours.ts'
import { fauxDocumentPdf, installerFauxNavigateur } from '../test/fauxNavigateur.ts'
import { RouteurDeTest } from '../test/RouteurDeTest.tsx'
import { EcranEditeurCours } from './EcranEditeurCours.tsx'

const COURS: Cours = { idCours: 7, titre: 'Réseaux', archive: false, version: { idVersion: 3, numero: 2, nbPages: 4 } }
const PAGE_CLASSEMENT: PageInseree = {
  idPage: 9, numeroPage: 0, ordre: 0, type: 'CLASSEMENT', titreQuiz: null, idClassement: 2, nomClassement: 'Cumul des quiz 1 et 2',
}

function fausseApi(): ApiEditeurCours {
  return {
    lireCours: async () => COURS,
    lirePagesInserees: async () => [],
    lireQuizDuCours: async () => [],
    lireFichierPdf: async () => new ArrayBuffer(8),
    insererPageQuiz: vi.fn(),
    insererPageClassement: vi.fn(async () => ({
      resultat: 'REUSSIE' as const,
      reponse: { idPage: 9, idClassement: 2, nomClassement: 'Cumul des quiz 1 et 2', numeroPage: 0, ordre: 0, pages: [PAGE_CLASSEMENT] },
    })),
    retirerPage: vi.fn(),
    deplacerPage: vi.fn(),
    archiverQuestion: vi.fn(),
  }
}

function monter(api: ApiEditeurCours, chargerClassements?: Parameters<typeof EcranEditeurCours>[0]['chargerClassements']) {
  installerFauxNavigateur()
  render(
    <RouteurDeTest initialEntries={['/cours/7/editeur']}>
      <Routes>
        <Route
          path="/cours/:idCours/editeur"
          element={
            <EcranEditeurCours
              idCours={7}
              options={{ api, ouvrirPdf: async () => fauxDocumentPdf(4, async (n) => `Texte de la page ${n}`) }}
              chargerClassements={chargerClassements}
            />
          }
        />
        <Route path="/classements" element={<p>Mes classements (E4)</p>} />
      </Routes>
    </RouteurDeTest>,
  )
}

describe('EcranEditeurCours, classements (UC11)', () => {
  it('insère un classement choisi dans le dialogue : repère de texte, page affichée et sélectionnée', async () => {
    const api = fausseApi()
    const charger = vi.fn(async () => [{ idClassement: 1, nom: 'Classement du semestre' }, { idClassement: 2, nom: 'Cumul des quiz 1 et 2' }])
    monter(api, charger)
    // « + » après la page 1 du PDF : emplacement (1, 0).
    await userEvent.click(await screen.findByRole('button', { name: 'Insérer une page après la page 1' }))
    const dialogue = screen.getByRole('dialog', { hidden: true })
    await userEvent.click(within(dialogue).getByRole('radio', { name: 'Page de classement', hidden: true }))
    await userEvent.click(await within(dialogue).findByRole('radio', { name: 'Cumul des quiz 1 et 2', hidden: true }))
    await userEvent.click(within(dialogue).getByRole('button', { name: 'Insérer', hidden: true }))

    await waitFor(() => expect(api.insererPageClassement).toHaveBeenCalledOnce())
    expect(api.insererPageClassement).toHaveBeenCalledWith(
      7,
      { idVersion: 3, emplacement: { numeroPage: 1, ordre: 0 }, idClassement: 2, repereTexte: 'Texte de la page 1' },
      expect.any(AbortSignal),
    )
    expect(api.insererPageQuiz).not.toHaveBeenCalled()
    const apercu = await screen.findByRole('region', { name: 'Aperçu de la page' })
    await waitFor(() => expect(apercu).toHaveTextContent('Cumul des quiz 1 et 2'))
    expect(apercu).toHaveTextContent('Page de classement')
  })

  it('aucun classement : « Aucun classement » et lien vers « Mes classements » (E4)', async () => {
    monter(fausseApi(), async () => [])
    await userEvent.click(await screen.findByRole('button', { name: 'Insérer une page après la page 1' }))
    const dialogue = screen.getByRole('dialog', { hidden: true })
    await userEvent.click(within(dialogue).getByRole('radio', { name: 'Page de classement', hidden: true }))
    expect(await within(dialogue).findByText('Aucun classement')).toBeInTheDocument()
    await userEvent.click(within(dialogue).getByRole('link', { name: 'Mes classements', hidden: true }))
    expect(await screen.findByText('Mes classements (E4)')).toBeInTheDocument()
  })

  it('par défaut, la liste vient de `GET /api/classements` (feature classement)', async () => {
    const faux = vi.fn<typeof fetch>(async (url) => new Response(
      String(url).endsWith('/api/classements') ? JSON.stringify([{ idClassement: 4, nom: 'Semestre 5', nbQuiz: 2, nbCours: 1 }]) : '{}',
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    ))
    vi.stubGlobal('fetch', faux)
    monter(fausseApi())
    await userEvent.click(await screen.findByRole('button', { name: 'Insérer une page après la page 1' }))
    const dialogue = screen.getByRole('dialog', { hidden: true })
    await userEvent.click(within(dialogue).getByRole('radio', { name: 'Page de classement', hidden: true }))
    expect(await within(dialogue).findByRole('radio', { name: 'Semestre 5', hidden: true })).toBeInTheDocument()
    expect(faux.mock.calls.map(([url]) => new URL(String(url)).pathname)).toContain('/api/classements')
  })
})
