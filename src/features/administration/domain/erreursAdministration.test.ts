// Messages d'erreur de la suppression (UC20), provisoires faute de texte dans le cahier.
import { describe, expect, it } from 'vitest'
import { ErreurHttp } from '../../../shared/http/ErreurHttp.ts'
import { lireErreurSuppression, MESSAGES_ADMINISTRATION } from './erreursAdministration.ts'

const http = (statut: number, error = 'Message du back.') => new ErreurHttp(statut, { error, request_id: 'req-1' })

describe('lireErreurSuppression', () => {
  it('panne réseau : message, aucune référence', () => {
    expect(lireErreurSuppression(null)).toEqual({
      sessionExpiree: false, introuvable: false, message: MESSAGES_ADMINISTRATION.pasDeReponse, requestId: null,
    })
  })

  it('401 : session expirée, sans message', () => {
    expect(lireErreurSuppression(http(401))).toMatchObject({ sessionExpiree: true, message: '' })
  })

  it('403 : réservé à l\'administrateur', () => {
    expect(lireErreurSuppression(http(403)).message).toBe(MESSAGES_ADMINISTRATION.nonAutorise)
  })

  it('404 : contenu disparu, avec la référence', () => {
    expect(lireErreurSuppression(http(404))).toMatchObject({
      introuvable: true, message: MESSAGES_ADMINISTRATION.introuvable, requestId: 'req-1',
    })
  })

  it('409 : message du back', () => {
    expect(lireErreurSuppression(http(409, 'Une séance est en cours.')).message).toBe('Une séance est en cours.')
  })

  it('500, ou corps illisible : message générique', () => {
    expect(lireErreurSuppression(http(500)).message).toBe(MESSAGES_ADMINISTRATION.echecSuppression)
    expect(lireErreurSuppression(new ErreurHttp(422, null)).message).toBe(MESSAGES_ADMINISTRATION.echecSuppression)
  })
})
