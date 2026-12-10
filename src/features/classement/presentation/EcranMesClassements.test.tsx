// E4 « Mes classements » (UC10, maquette E4) : liste, détail (QUIZZARD-164), « Nouveau classement », création et
// erreurs. Faux back.
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { ErreurHttp } from '../../../shared/http/ErreurHttp.ts'
import { MESSAGES_LISTE } from '../application/useMesClassements.ts'
import type { ApiMesClassements, ChargeurQuizParCours } from '../application/useMesClassements.ts'
import type { DetailClassement } from '../domain/detailClassement.ts'
import type { ClassementListe } from '../domain/nouveauClassement.ts'
import { MESSAGES_CREATION, typeSelonNombre } from '../domain/nouveauClassement.ts'
import { EcranMesClassements } from './EcranMesClassements.tsx'

const COURS = [
  { idCours: 1, titre: 'CM 1 Programmation avancée', quiz: [{ idQuiz: 10, titre: 'Quiz 1' }, { idQuiz: 11, titre: 'Quiz 2' }] },
  { idCours: 2, titre: 'TD 3 Structures de données', quiz: [{ idQuiz: 20, titre: 'Quiz 1' }] },
]

/** Détail renvoyé par le faux back : deux quiz de deux cours, ex aequo au rang 2. */
function detailDe(idClassement: number, nom: string): DetailClassement {
  return {
    idClassement, nom, type: 'CUMULE', nbQuiz: 2, nbCours: 2, nombreParticipants: 3,
    quiz: [
      { idQuiz: 10, titre: 'Quiz 1', archive: false, idCours: 1, titreCours: 'CM 1 Programmation avancée', nombreSeances: 2 },
      { idQuiz: 20, titre: 'Quiz 3', archive: true, idCours: 2, titreCours: 'TD 3 Structures de données', nombreSeances: 1 },
    ],
    lignes: [
      { rang: 1, pseudonyme: 'Lili', scoreTotal: 2400, nombreSeances: 3 },
      { rang: 2, pseudonyme: 'Max', scoreTotal: 1800, nombreSeances: 2 },
      { rang: 2, pseudonyme: 'Noé', scoreTotal: 1800, nombreSeances: 3 },
    ],
  }
}

function afficher({ liste = [], api = {}, chargerQuiz }: {
  liste?: ClassementListe[]
  api?: Partial<ApiMesClassements>
  chargerQuiz?: ChargeurQuizParCours
} = {}) {
  const fausseApi: ApiMesClassements = {
    listerMesClassements: vi.fn(async () => liste),
    creerClassement: vi.fn(async (nom: string, idQuiz: readonly number[]) =>
      ({ idClassement: 9, nom, type: typeSelonNombre(idQuiz.length), nbQuiz: idQuiz.length, nbCours: 2 })),
    consulterClassement: vi.fn(async (id: number) =>
      detailDe(id, liste.find((c) => c.idClassement === id)?.nom ?? 'Semestre 5')),
    ...api,
  }
  const charger = vi.fn(chargerQuiz ?? (async () => COURS))
  const onNonConnecte = vi.fn()
  render(
    <MemoryRouter>
      <EcranMesClassements api={fausseApi} chargerQuiz={charger} onNonConnecte={onNonConnecte} />
    </MemoryRouter>,
  )
  return { api: fausseApi, charger, onNonConnecte }
}

describe('E4 « Mes classements »', () => {
  it('liste vide : « Aucun classement pour l\'instant. » ; quiz lus seulement à « Nouveau classement »', async () => {
    const { charger } = afficher()
    expect(await screen.findByText('Aucun classement pour l\'instant.')).toBeVisible()
    expect(charger).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: /Nouveau classement/ }))
    expect(await screen.findByRole('group', { name: 'CM 1 Programmation avancée' })).toBeVisible()
    expect(charger).toHaveBeenCalledOnce()
  })

  it('liste : nom, nombre de quiz et de cours ; sélection', async () => {
    afficher({ liste: [{ idClassement: 1, nom: 'Semestre 5', nbQuiz: 3, nbCours: 2 }] })
    const element = await screen.findByRole('button', { name: /Semestre 5/ })
    expect(element).toHaveTextContent('3 quiz · 2 cours')
    await userEvent.click(element)
    expect(element).toHaveAttribute('aria-current', 'true')
    expect(screen.getByRole('heading', { level: 1, name: 'Semestre 5' })).toBeVisible()
  })

  it('détail : quiz reliés par cours, classement total avec ex aequo, plus de message « arrivent bientôt »', async () => {
    const { api } = afficher({ liste: [{ idClassement: 1, nom: 'Semestre 5', nbQuiz: 2, nbCours: 2 }] })
    await userEvent.click(await screen.findByRole('button', { name: /Semestre 5/ }))
    expect(api.consulterClassement).toHaveBeenCalledWith(1, expect.any(AbortSignal))
    const total = await screen.findByRole('table', { name: 'Classement total' })
    expect(screen.getByText('2 quiz · 2 cours · 3 participants')).toBeVisible()
    expect(screen.getByText('Les scores des 2 quiz reliés sont additionnés (2 cours).')).toBeVisible()

    const quiz = screen.getByRole('region', { name: 'Quiz reliés' })
    expect(within(quiz).getByRole('heading', { level: 3, name: 'CM 1 Programmation avancée' })).toBeVisible()
    expect(within(quiz).getByText('2 séances closes')).toBeVisible()
    expect(within(quiz).getByText('Archivé')).toBeVisible()

    const lignes = within(total).getAllByRole('row').slice(1).map((l) => [...l.children].map((c) => c.textContent))
    expect(lignes).toEqual([['1', 'Lili', '2400', '3'], ['2', 'Max', '1800', '2'], ['2', 'Noé', '1800', '3']])
    expect(screen.queryByText(/arrivent bientôt/)).toBeNull()
  })

  it('détail sans séance close : message, pas d\'erreur', async () => {
    afficher({
      liste: [{ idClassement: 1, nom: 'Partiel', nbQuiz: 1, nbCours: 1 }],
      api: { consulterClassement: async (id) => ({ ...detailDe(id, 'Partiel'), type: 'SIMPLE', nbQuiz: 1, nbCours: 1, nombreParticipants: 0, lignes: [] }) },
    })
    await userEvent.click(await screen.findByRole('button', { name: /Partiel/ }))
    expect(await screen.findByText(/Aucune séance close pour ces quiz/)).toBeVisible()
    expect(screen.getByText('Classement simple : le score du quiz relié.')).toBeVisible()
    expect(screen.queryByRole('table')).toBeNull()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('détail en 404 : message du back et « Réessayer »', async () => {
    let essai = 0
    afficher({
      liste: [{ idClassement: 1, nom: 'Partiel', nbQuiz: 1, nbCours: 1 }],
      api: {
        consulterClassement: async (id) => {
          essai++
          if (essai === 1) throw new ErreurHttp(404, { error: 'Classement introuvable.', request_id: 'r-4', code: 'CLASSEMENT_INTROUVABLE' })
          return detailDe(id, 'Partiel')
        },
      },
    })
    await userEvent.click(await screen.findByRole('button', { name: /Partiel/ }))
    const alerte = await screen.findByRole('alert')
    expect(alerte).toHaveTextContent('Classement introuvable.')
    expect(alerte).toHaveTextContent('r-4')
    await userEvent.click(within(alerte).getByRole('button', { name: 'Réessayer' }))
    expect(await screen.findByRole('table', { name: 'Classement total' })).toBeVisible()
  })

  it('détail en 500 : message générique ; 401 : retour à la connexion', async () => {
    const { onNonConnecte } = afficher({
      liste: [{ idClassement: 1, nom: 'Partiel', nbQuiz: 1, nbCours: 1 }, { idClassement: 2, nom: 'TD', nbQuiz: 1, nbCours: 1 }],
      api: {
        consulterClassement: async (id) => {
          throw new ErreurHttp(id === 1 ? 500 : 401, { error: 'Erreur interne.', request_id: 'r' })
        },
      },
    })
    await userEvent.click(await screen.findByRole('button', { name: /Partiel/ }))
    expect(await screen.findByRole('alert')).toHaveTextContent(MESSAGES_LISTE.detail)
    await userEvent.click(screen.getByRole('button', { name: /TD/ }))
    await waitFor(() => expect(onNonConnecte).toHaveBeenCalledOnce())
  })

  it('crée un classement cumulé : bandeau, envoi, ajout à la liste et sélection', async () => {
    const { api } = afficher({ liste: [{ idClassement: 1, nom: 'TD 3', nbQuiz: 1, nbCours: 1 }] })
    await userEvent.click(await screen.findByRole('button', { name: /Nouveau classement/ }))
    const enregistrer = screen.getByRole('button', { name: 'Enregistrer' })
    expect(enregistrer).toBeDisabled()

    await userEvent.type(screen.getByLabelText('Nom du classement'), '  Semestre 5  ')
    expect(enregistrer).toBeDisabled()
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Quiz 2' }))
    expect(screen.getByText('Classement simple : le score du quiz coché.')).toBeVisible()
    const td = screen.getByRole('group', { name: 'TD 3 Structures de données' })
    await userEvent.click(within(td).getByRole('checkbox', { name: 'Quiz 1' }))
    expect(screen.getByText('Les scores des 2 quiz cochés sont additionnés (2 cours).')).toBeVisible()

    await userEvent.click(enregistrer)
    expect(api.creerClassement).toHaveBeenCalledWith('Semestre 5', [11, 20], expect.any(AbortSignal))
    expect(await screen.findByText('Classement « Semestre 5 » créé.')).toBeVisible()
    const noms = within(screen.getByRole('navigation')).getAllByRole('button', { name: /quiz ·/ }).map((b) => b.textContent)
    expect(noms[0]).toContain('Semestre 5')
    expect(screen.getByRole('button', { name: /Semestre 5/ })).toHaveAttribute('aria-current', 'true')
    expect(api.consulterClassement).toHaveBeenCalledWith(9, expect.any(AbortSignal))
    expect(await screen.findByRole('table', { name: 'Classement total' })).toBeVisible()
  })

  it('409 : message sous le nom, formulaire conservé', async () => {
    afficher({
      api: {
        creerClassement: async () => {
          throw new ErreurHttp(409, { error: 'x', request_id: 'r', code: 'NOM_CLASSEMENT_DEJA_UTILISE' })
        },
      },
    })
    await userEvent.click(await screen.findByRole('button', { name: /Nouveau classement/ }))
    await userEvent.type(screen.getByLabelText('Nom du classement'), 'Partiel')
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Quiz 2' }))
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    expect(await screen.findByText(MESSAGES_CREATION.nomDejaUtilise)).toBeVisible()
    expect(screen.getByLabelText('Nom du classement')).toHaveValue('Partiel')
    expect(screen.getByLabelText('Nom du classement')).toHaveAccessibleDescription(MESSAGES_CREATION.nomDejaUtilise)
  })

  it('404 QUIZ_INTROUVABLE : alerte avec la référence', async () => {
    afficher({
      api: { creerClassement: async () => { throw new ErreurHttp(404, { error: 'x', request_id: 'r-9', code: 'QUIZ_INTROUVABLE' }) } },
    })
    await userEvent.click(await screen.findByRole('button', { name: /Nouveau classement/ }))
    await userEvent.type(screen.getByLabelText('Nom du classement'), 'Partiel')
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Quiz 2' }))
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    const alerte = await screen.findByRole('alert')
    expect(alerte).toHaveTextContent(MESSAGES_CREATION.quizIntrouvable)
    expect(alerte).toHaveTextContent('r-9')
  })

  it('aucun quiz dans les cours : message ; lecture en échec : « Réessayer »', async () => {
    let essai = 0
    afficher({
      chargerQuiz: async () => {
        essai++
        if (essai === 1) throw new ErreurHttp(500, { error: 'Panne.', request_id: 'r' })
        return []
      },
    })
    await userEvent.click(await screen.findByRole('button', { name: /Nouveau classement/ }))
    await userEvent.click(within(await screen.findByRole('alert')).getByRole('button', { name: 'Réessayer' }))
    expect(await screen.findByText(/Aucun quiz dans vos cours/)).toBeVisible()
  })

  it('401 à la lecture de la liste : retour à la connexion', async () => {
    const { onNonConnecte } = afficher({
      api: { listerMesClassements: async () => { throw new ErreurHttp(401, { error: 'x', request_id: 'r' }) } },
    })
    await waitFor(() => expect(onNonConnecte).toHaveBeenCalledOnce())
  })
})
