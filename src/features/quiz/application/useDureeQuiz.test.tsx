// Durée par défaut du quiz sélectionné dans E3 (dossier UC5, cas d'erreur du PUT). Faux back.
import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ErreurHttp } from '../../../shared/http/ErreurHttp.ts'
import { MESSAGES_DUREE } from '../domain/dureeQuiz.ts'
import { MESSAGES_USE_DUREE, useDureeQuiz } from './useDureeQuiz.ts'
import type { ApiDureeQuiz } from './useDureeQuiz.ts'

const lue = (dureeParDefautSec = 20, modifiable = true) => ({ idQuiz: 4, dureeParDefautSec, modifiable, questions: [] })

async function monter(definir: ApiDureeQuiz['definirDuree'], lire: ApiDureeQuiz['lireDuree'] = async () => lue()) {
  const api: ApiDureeQuiz = { lireDuree: vi.fn(lire), definirDuree: vi.fn(definir) }
  const rendu = renderHook(({ id }) => useDureeQuiz(id, api), { initialProps: { id: 4 as number | null } })
  await waitFor(() => expect(rendu.result.current.statut).not.toBe('CHARGEMENT'))
  return { ...rendu, api }
}

describe('useDureeQuiz', () => {
  it('hors bornes : erreur sous le champ, aucun envoi ; dans les bornes : PUT et valeur du back', async () => {
    const { result, api } = await monter(async (_id, d) => lue(d))
    act(() => result.current.modifier(601))
    expect(result.current.erreurChamp).toBe(MESSAGES_DUREE.invalide)
    act(() => result.current.enregistrer())
    expect(api.definirDuree).not.toHaveBeenCalled()
    act(() => result.current.modifier(600))
    act(() => result.current.enregistrer())
    await waitFor(() => expect(result.current.modifie).toBe(false))
    expect(result.current.valeur).toBe(600)
  })

  it('modifiable faux : lecture seule, modification ignorée', async () => {
    const { result } = await monter(vi.fn(), async () => lue(30, false))
    act(() => result.current.modifier(40))
    expect(result.current).toMatchObject({ lectureSeule: true, valeur: 30, modifie: false })
  })

  it('409 QUIZ_EN_SEANCE : lecture seule et message ; 422 : sous le champ', async () => {
    const { result } = await monter(async () => {
      throw new ErreurHttp(409, { error: MESSAGES_DUREE.enSeance, request_id: 'r', code: 'QUIZ_EN_SEANCE' })
    })
    act(() => result.current.modifier(30))
    act(() => result.current.enregistrer())
    await waitFor(() => expect(result.current.lectureSeule).toBe(true))
    expect(result.current.message).toBe(MESSAGES_DUREE.enSeance)

    const { result: autre } = await monter(async () => {
      throw new ErreurHttp(422, { error: 'x', request_id: 'r', code: 'DUREE_INVALIDE', champs: { dureeParDefautSec: MESSAGES_DUREE.invalide } })
    })
    act(() => autre.current.modifier(30))
    act(() => autre.current.enregistrer())
    await waitFor(() => expect(autre.current.erreurChamp).toBe(MESSAGES_DUREE.invalide))
    expect(autre.current.message).toBeNull()
  })

  it('lecture impossible (serveur muet) : ERREUR avec message local', async () => {
    const { result } = await monter(vi.fn(), async () => { throw new TypeError('Failed to fetch') })
    expect(result.current).toMatchObject({ statut: 'ERREUR', message: MESSAGES_USE_DUREE.pasDeReponse })
  })
})
