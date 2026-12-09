// Pop-ins qui ne décalent pas l'en-tête et disparaissent seules (QUIZZARD-64).
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DUREE_POP_IN_MS, PopIn, ZonePopIns } from './PopIn.tsx'

afterEach(() => vi.useRealTimers())

describe('PopIn', () => {
  it('succès : role="status", fermée après le délai', () => {
    vi.useFakeTimers()
    const onFermer = vi.fn()
    render(<ZonePopIns><PopIn ton="succes" onFermer={onFermer}><p>Importé</p></PopIn></ZonePopIns>)
    expect(screen.getByRole('status')).toHaveTextContent('Importé')
    act(() => vi.advanceTimersByTime(DUREE_POP_IN_MS - 1))
    expect(onFermer).not.toHaveBeenCalled()
    act(() => vi.advanceTimersByTime(1))
    expect(onFermer).toHaveBeenCalledOnce()
  })

  it('erreur : role="alert" ; durée null : jamais fermée seule', () => {
    vi.useFakeTimers()
    const onFermer = vi.fn()
    render(<PopIn ton="erreur" dureeMs={null} onFermer={onFermer}><p>Échec</p></PopIn>)
    expect(screen.getByRole('alert')).toHaveTextContent('Échec')
    act(() => vi.advanceTimersByTime(DUREE_POP_IN_MS * 10))
    expect(onFermer).not.toHaveBeenCalled()
  })

  it('« Fermer la notification » ; sans onFermer, pas de bouton', async () => {
    const onFermer = vi.fn()
    const { rerender } = render(<PopIn ton="info" onFermer={onFermer}><p>Info</p></PopIn>)
    await userEvent.click(screen.getByRole('button', { name: 'Fermer la notification' }))
    expect(onFermer).toHaveBeenCalledOnce()
    rerender(<PopIn ton="info"><p>Info</p></PopIn>)
    expect(screen.queryByRole('button')).toBeNull()
  })
})
