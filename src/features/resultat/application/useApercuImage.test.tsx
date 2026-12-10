// Aperçu d'une image des résultats (QUIZZARD-147) : lu en binaire, URL d'objet libérée au démontage.
import { renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useApercuImage } from './useApercuImage.ts'

describe('useApercuImage', () => {
  it('lit l\'image par son identifiant, rend l\'URL d\'objet, la libère au démontage', async () => {
    const lire = vi.fn(async () => new ArrayBuffer(4))
    const creerUrl = vi.fn(() => 'blob:32')
    const libererUrl = vi.fn()
    const { result, unmount } = renderHook(() => useApercuImage(32, { lire, creerUrl, libererUrl }))
    expect(result.current).toBeNull()
    await waitFor(() => expect(result.current).toBe('blob:32'))
    expect(lire).toHaveBeenCalledWith(32, expect.any(AbortSignal))
    unmount()
    expect(libererUrl).toHaveBeenCalledWith('blob:32')
  })

  it('lecture en échec : pas d\'URL, aucune URL créée', async () => {
    const lire = vi.fn(async () => { throw new Error('404') })
    const creerUrl = vi.fn(() => 'blob:x')
    const { result } = renderHook(() => useApercuImage(32, { lire, creerUrl }))
    await waitFor(() => expect(lire).toHaveBeenCalled())
    expect(result.current).toBeNull()
    expect(creerUrl).not.toHaveBeenCalled()
  })
})
