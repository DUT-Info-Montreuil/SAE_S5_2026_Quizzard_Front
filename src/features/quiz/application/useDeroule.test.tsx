// Déroulé du quiz sélectionné dans E3 (dossier UC14, cas d'erreur du PUT). Faux back, aucun serveur.
import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ErreurHttp } from '../../../shared/http/ErreurHttp.ts'
import type { DerouleLu } from '../api/derouleApi.ts'
import { CHAMP_DELAI_PASSAGE, champEcrans, DEROULE_EDITE_PAR_DEFAUT, MESSAGES_DEROULE } from '../domain/deroule.ts'
import type { DerouleEdite } from '../domain/deroule.ts'
import { DEROULE_PAR_DEFAUT } from '../domain/questionEditee.ts'
import { MESSAGES_USE_DEROULE, useDeroule } from './useDeroule.ts'
import type { ApiDeroule } from './useDeroule.ts'

const lu = (deroule: DerouleEdite = DEROULE_EDITE_PAR_DEFAUT, modeModifie = false): DerouleLu => ({ deroule, modeModifie, modifiable: true })

function fausseApi(enregistrer?: ApiDeroule['enregistrerDeroule']): ApiDeroule {
  return {
    lireDeroule: vi.fn(async () => lu()),
    enregistrerDeroule: vi.fn(enregistrer ?? (async (_id, deroule) => lu(deroule, true))),
  }
}

async function monter(api: ApiDeroule, idQuiz: number | null = 4) {
  const rendu = renderHook(({ id }) => useDeroule(id, api), { initialProps: { id: idQuiz } })
  if (idQuiz !== null) await waitFor(() => expect(rendu.result.current.statut).toBe('PRET'))
  return rendu
}

const enAuto = (delai: number): DerouleEdite => ({ ...DEROULE_EDITE_PAR_DEFAUT, passage: 'AUTO', delaiPassageAutoSec: delai })

describe('useDeroule', () => {
  it('aucun quiz sélectionné : INACTIF, aucune lecture', async () => {
    const api = fausseApi()
    const { result } = await monter(api, null)
    expect(result.current.statut).toBe('INACTIF')
    expect(api.lireDeroule).not.toHaveBeenCalled()
  })

  it('changement de quiz : nouvelle lecture, modifications de l\'ancien quiz oubliées', async () => {
    const api = fausseApi()
    const { result, rerender } = await monter(api)
    act(() => result.current.modifier(enAuto(20)))
    expect(result.current.modifie).toBe(true)
    rerender({ id: 5 })
    await waitFor(() => expect(result.current.statut).toBe('PRET'))
    expect(api.lireDeroule).toHaveBeenLastCalledWith(5, expect.any(AbortSignal))
    expect(result.current.modifie).toBe(false)
    expect(result.current.deroule).toEqual(DEROULE_EDITE_PAR_DEFAUT)
  })

  it('modifiable faux à la lecture : lecture seule sans attendre le 409, modification ignorée (QUIZZARD-172)', async () => {
    const api = { ...fausseApi(), lireDeroule: async () => ({ ...lu(), modifiable: false }) }
    const { result } = await monter(api)
    expect(result.current.lectureSeule).toBe(true)
    expect(result.current.message).toBeNull()
    act(() => result.current.modifier(enAuto(20)))
    expect(result.current.modifie).toBe(false)
  })

  it('modification vérifiée aussitôt ; enregistrement refusé localement sans appel au back', async () => {
    const api = fausseApi()
    const { result } = await monter(api)
    act(() => result.current.modifier(enAuto(2)))
    expect(result.current.champs).toEqual({ [CHAMP_DELAI_PASSAGE]: MESSAGES_DEROULE.delaiPassage })
    act(() => result.current.enregistrer())
    expect(api.enregistrerDeroule).not.toHaveBeenCalled()
  })

  it('enregistrement réussi : déroulé du back, plus de modification en attente, confirmation', async () => {
    const api = fausseApi()
    const { result } = await monter(api)
    act(() => result.current.modifier(enAuto(20)))
    act(() => result.current.enregistrer())
    expect(result.current.enregistrement).toBe(true)
    await waitFor(() => expect(result.current.enregistrement).toBe(false))
    expect(api.enregistrerDeroule).toHaveBeenCalledWith(4, enAuto(20), expect.any(AbortSignal))
    expect(result.current).toMatchObject({ modifie: false, message: MESSAGES_USE_DEROULE.enregistre, deroule: enAuto(20) })
  })

  it('409 QUIZ_EN_SEANCE : lecture seule et message du back ; plus aucune modification', async () => {
    const message = 'Ce quiz est en cours de séance : réessayez après sa clôture.'
    const api = fausseApi(async () => {
      throw new ErreurHttp(409, { error: message, request_id: 'r', code: 'QUIZ_EN_SEANCE' })
    })
    const { result } = await monter(api)
    act(() => result.current.modifier(enAuto(20)))
    act(() => result.current.enregistrer())
    await waitFor(() => expect(result.current.lectureSeule).toBe(true))
    expect(result.current.message).toBe(message)
    act(() => result.current.modifier(enAuto(30)))
    expect(result.current.deroule).toEqual(enAuto(20))
  })

  it('422 : champs du back rattachés à la question, message du back', async () => {
    const message = 'Écrans intermédiaires invalides : vérifiez l\'ordre et les délais.'
    const api = fausseApi(async () => {
      throw new ErreurHttp(422, {
        error: message, request_id: 'r', code: 'ECRANS_INVALIDES',
        champs: { 'ecransParQuestion[0].ecrans[1].delaiApresClotureSec': message },
      })
    })
    const { result } = await monter(api)
    act(() => result.current.modifier({ ...DEROULE_EDITE_PAR_DEFAUT, ecransParQuestion: { 21: DEROULE_PAR_DEFAUT.ecrans } }))
    act(() => result.current.enregistrer())
    await waitFor(() => expect(result.current.message).toBe(message))
    expect(result.current.champs).toEqual({ [champEcrans(21)]: message })
    expect(result.current.modifie).toBe(true)
  })

  it('serveur muet : message local ; lecture en erreur : statut ERREUR', async () => {
    const api = fausseApi(async () => { throw new TypeError('Failed to fetch') })
    const { result } = await monter(api)
    act(() => result.current.modifier(enAuto(20)))
    act(() => result.current.enregistrer())
    await waitFor(() => expect(result.current.message).toBe(MESSAGES_USE_DEROULE.pasDeReponse))

    const enPanne: ApiDeroule = { ...api, lireDeroule: async () => { throw new ErreurHttp(404, { error: 'Quiz introuvable : rechargez l\'éditeur.', request_id: 'r' }) } }
    const { result: lecture } = renderHook(() => useDeroule(9, enPanne))
    await waitFor(() => expect(lecture.current.statut).toBe('ERREUR'))
    expect(lecture.current.message).toBe('Quiz introuvable : rechargez l\'éditeur.')
  })
})
