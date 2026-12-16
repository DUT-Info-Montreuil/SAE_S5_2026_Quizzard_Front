// Quiz par cours pour E4 (UC10) : routes de cours existantes. Faux `fetch`, aucun serveur.
import { describe, expect, it, vi } from 'vitest'
import { chargerQuizParCours } from './chargerQuizParCours.ts'

const json = (corps: unknown) => new Response(JSON.stringify(corps), { status: 200, headers: { 'Content-Type': 'application/json' } })
const cours = (idCours: number, titre: string, nbQuiz: number) =>
  ({ idCours, titre, numeroVersion: 1, nbPages: 4, nbQuiz, dateModification: '2026-12-01T10:00:00Z' })

describe('chargerQuizParCours', () => {
  it('cours sans quiz ignorés ; quiz déduits des pages de la dernière version', async () => {
    const faux = vi.fn<typeof fetch>(async (url) => {
      const chemin = new URL(String(url)).pathname
      if (chemin === '/api/cours') return json([cours(1, 'CM1', 2), cours(2, 'Vide', 0)])
      if (chemin === '/api/cours/1') return json({ ...cours(1, 'CM1', 2), idVersion: 7 })
      if (chemin === '/api/cours/1/versions/7/pages') {
        return json([
          { idPage: 1, numeroPage: 1, ordre: 0, type: 'QUIZ', idQuestion: 5, idQuiz: 10, titreQuiz: 'Quiz 1' },
          { idPage: 2, numeroPage: 2, ordre: 0, type: 'QUIZ', idQuestion: 6, idQuiz: 10, titreQuiz: 'Quiz 1' },
          { idPage: 3, numeroPage: 3, ordre: 0, type: 'QUIZ', idQuestion: 7, idQuiz: 11, titreQuiz: 'Quiz 2' },
        ])
      }
      return new Response('{}', { status: 404 })
    })
    vi.stubGlobal('fetch', faux)
    expect(await chargerQuizParCours(new AbortController().signal)).toEqual([
      { idCours: 1, titre: 'CM1', quiz: [{ idQuiz: 10, titre: 'Quiz 1' }, { idQuiz: 11, titre: 'Quiz 2' }] },
    ])
    expect(faux.mock.calls.map(([u]) => new URL(String(u)).pathname)).not.toContain('/api/cours/2')
  })
})
