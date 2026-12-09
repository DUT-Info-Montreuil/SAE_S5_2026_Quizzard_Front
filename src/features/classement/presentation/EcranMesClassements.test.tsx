// E4 « Mes classements » (UC10, maquette E4) : liste, « Nouveau classement », création et erreurs. Faux back.
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { ErreurHttp } from '../../../shared/http/ErreurHttp.ts'
import type { ApiMesClassements, ChargeurQuizParCours } from '../application/useMesClassements.ts'
import type { ClassementListe } from '../domain/nouveauClassement.ts'
import { MESSAGES_CREATION, typeSelonNombre } from '../domain/nouveauClassement.ts'
import { EcranMesClassements } from './EcranMesClassements.tsx'

const COURS = [
  { idCours: 1, titre: 'CM 1 Programmation avancée', quiz: [{ idQuiz: 10, titre: 'Quiz 1' }, { idQuiz: 11, titre: 'Quiz 2' }] },
  { idCours: 2, titre: 'TD 3 Structures de données', quiz: [{ idQuiz: 20, titre: 'Quiz 1' }] },
]

function afficher({ liste = [], api = {}, chargerQuiz }: {
  liste?: ClassementListe[]
  api?: Partial<ApiMesClassements>
  chargerQuiz?: ChargeurQuizParCours
} = {}) {
  const fausseApi: ApiMesClassements = {
    listerMesClassements: vi.fn(async () => liste),
    creerClassement: vi.fn(async (nom: string, idQuiz: readonly number[]) =>
      ({ idClassement: 9, nom, type: typeSelonNombre(idQuiz.length), nbQuiz: idQuiz.length, nbCours: 2 })),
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
  })

  it('409 : message sous le nom, formulaire conservé', async () => {
    afficher({
      api: {
        creerClassement: async () => {
          throw new ErreurHttp(409, { error: 'x', request_id: 'r', code: 'CLASSEMENT_NOM_DEJA_UTILISE' })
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
