import { describe, expect, it } from 'vitest'
import type { ResultatsSeance } from './resultat.ts'
import { participationsDeLaLigne } from './resultatsClassement.ts'
import type { SeanceDuClassement } from './resultatsClassement.ts'

const seance = (idSession: number) => ({ idSession }) as SeanceDuClassement
const resultats = (...participants: [pseudonyme: string, total: number, identite: string | null][]) => ({
  questions: [], participants: participants.map(([pseudonyme, total, identite]) => ({ pseudonyme, total, identite })),
}) as unknown as ResultatsSeance
const ligne = (pseudonyme: string, scoreTotal: number, nombreSeances: number) => ({ rang: 1, pseudonyme, scoreTotal, nombreSeances })
const seances = [seance(1), seance(2)]
const totaux = (p: ReturnType<typeof participationsDeLaLigne>) => p?.map(({ participant }) => participant.total) ?? null

describe('participationsDeLaLigne : même reconnaissance des personnes que le back', () => {
  it('quiz noté : l\'identifiant LDAP, même si le pseudonyme change', () => {
    const lus = { 1: resultats(['Alice', 1000, 'Alice L (alice.l)']), 2: resultats(['Lili', 500, 'ALICE.L']) }
    expect(totaux(participationsDeLaLigne(ligne('Lili', 1500, 2), seances, lus))).toEqual([1000, 500])
  })

  it('deux comptes de même pseudonyme restent distincts', () => {
    const lus = { 1: resultats(['Max', 1000, 'Max A (max.a)']), 2: resultats(['Max', 500, 'Max B (max.b)']) }
    expect(totaux(participationsDeLaLigne(ligne('Max', 500, 1), seances, lus))).toEqual([500])
  })

  it('homonymes impossibles à départager : aucun détail', () => {
    const lus = { 1: resultats(['Max', 500, 'Max A (max.a)']), 2: resultats(['Max', 500, 'Max B (max.b)']) }
    expect(participationsDeLaLigne(ligne('Max', 500, 1), seances, lus)).toBeNull()
  })

  it('total différent de celui du classement (score corrigé entre-temps) : aucun détail', () => {
    expect(participationsDeLaLigne(ligne('Bob', 900, 1), seances, { 1: resultats(['Bob', 800, null]) })).toBeNull()
  })
})
