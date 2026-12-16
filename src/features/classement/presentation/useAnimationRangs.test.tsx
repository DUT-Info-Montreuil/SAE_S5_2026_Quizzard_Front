// Animation de montée et de descente (E6-2 et E6-4, plan UC11, D16) : technique FLIP. jsdom ne fait pas de mise en page ni
// ne fournit `Element.animate` : positions et animation sont simulées.
import { render } from '@testing-library/react'
import { useRef } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAnimationRangs } from './useAnimationRangs.ts'

/** Positions simulées (`top`, `left`) de chaque élément, par `data-cle` ; le conteneur est à (0, 0). */
let positions: Record<string, { top: number, left: number }> = {}
const animer = vi.fn<(images: object[], options: { duration: number }) => void>()
/** `data-cle` de l'élément sur lequel `animate` a été appelé (n-ième appel). */
const cleAppel = (i: number) => (animer.mock.contexts[i] as HTMLElement).dataset.cle

function Liste({ cles }: { cles: string[] }) {
  const racine = useRef<HTMLUListElement>(null)
  useAnimationRangs(racine)
  return <ul ref={racine} style={{ '--duree-classement': '700ms' } as React.CSSProperties}>{cles.map((c) => <li key={c} data-cle={c} />)}</ul>
}

beforeEach(() => {
  positions = {}
  animer.mockReset()
  Element.prototype.animate = animer as unknown as Element['animate']
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const p = positions[(this as HTMLElement).dataset?.cle ?? ''] ?? { top: 0, left: 0 }
    return { top: p.top, left: p.left, x: p.left, y: p.top, right: p.left, bottom: p.top, width: 0, height: 0, toJSON: () => ({}) }
  })
})
afterEach(() => {
  // @ts-expect-error retire la fausse méthode de jsdom
  delete Element.prototype.animate
})

describe('useAnimationRangs', () => {
  it('premier rendu : aucune animation', () => {
    positions = { A: { top: 0, left: 0 }, B: { top: 96, left: 0 } }
    render(<Liste cles={['A', 'B']} />)
    expect(animer).not.toHaveBeenCalled()
  })

  it('un élément qui change de place glisse de son ancienne place vers la nouvelle, en 700 ms (moins d\'une seconde)', () => {
    positions = { A: { top: 0, left: 0 }, B: { top: 96, left: 0 }, C: { top: 192, left: 0 } }
    const vue = render(<Liste cles={['A', 'B', 'C']} />)
    // C monte à la place de B, B descend : la mise en page change avec l'ordre.
    positions = { A: { top: 0, left: 0 }, C: { top: 96, left: 0 }, B: { top: 192, left: 0 } }
    vue.rerender(<Liste cles={['A', 'C', 'B']} />)
    expect(animer).toHaveBeenCalledTimes(2)
    // C : ancienne place 192, nouvelle 96 → part de +96 px (en dessous) et revient à 0.
    const [imagesC, optionsC] = animer.mock.calls.find((_, i) => cleAppel(i) === 'C')!
    expect(imagesC).toEqual([{ transform: 'translate(0px, 96px)' }, { transform: 'translate(0, 0)' }])
    expect(optionsC).toMatchObject({ duration: 700 })
    expect(optionsC.duration).toBeLessThan(1000)
    const [imagesB] = animer.mock.calls.find((_, i) => cleAppel(i) === 'B')!
    expect(imagesB[0]).toEqual({ transform: 'translate(0px, -96px)' })
  })

  it('un élément qui n\'a pas bougé n\'est pas animé', () => {
    positions = { A: { top: 0, left: 0 }, B: { top: 96, left: 0 } }
    const vue = render(<Liste cles={['A', 'B']} />)
    vue.rerender(<Liste cles={['A', 'B']} />)
    expect(animer).not.toHaveBeenCalled()
  })

  it('un nouvel élément apparaît en fondu (pas de glissement) ; ceux qui restent glissent', () => {
    positions = { A: { top: 0, left: 0 }, B: { top: 96, left: 0 } }
    const vue = render(<Liste cles={['A', 'B']} />)
    positions = { N: { top: 0, left: 0 }, A: { top: 96, left: 0 }, B: { top: 192, left: 0 } }
    vue.rerender(<Liste cles={['N', 'A', 'B']} />)
    const parCle = (cle: string) => animer.mock.calls.filter((_, i) => cleAppel(i) === cle)
    expect(parCle('N')).toHaveLength(1)
    expect(parCle('N')[0][0]).toEqual([{ opacity: 0 }, { opacity: 1 }])
    expect(parCle('N')[0][1].duration).toBeLessThan(1000)
    expect(parCle('A')[0][0][0]).toEqual({ transform: 'translate(0px, -96px)' })
    expect(parCle('B')[0][0][0]).toEqual({ transform: 'translate(0px, -96px)' })
  })

  it('ligne hors de l\'écran avant et après : pas animée (300 lignes, personne ne la voit bouger)', () => {
    positions = { A: { top: 0, left: 0 }, Z: { top: 20_000, left: 0 } }
    const vue = render(<Liste cles={['A', 'Z']} />)
    positions = { A: { top: 96, left: 0 }, Z: { top: 20_096, left: 0 } }
    vue.rerender(<Liste cles={['A', 'Z']} />)
    expect(animer.mock.calls.map((_, i) => cleAppel(i))).toEqual(['A'])
  })

  it('déplacement horizontal (podium) : translate en x et en y', () => {
    positions = { A: { top: 100, left: 0 } }
    const vue = render(<Liste cles={['A']} />)
    positions = { A: { top: 40, left: 300 } }
    vue.rerender(<Liste cles={['A']} />)
    expect(animer.mock.calls[0][0][0]).toEqual({ transform: 'translate(-300px, 60px)' })
  })

  it('moins de mouvement (durée 0 dans le CSS) : aucun glissement, fondu court à l\'apparition', () => {
    function Calme({ cles }: { cles: string[] }) {
      const racine = useRef<HTMLUListElement>(null)
      useAnimationRangs(racine)
      return (
        <ul ref={racine} style={{ '--duree-classement': '0ms', '--duree-fondu': '150ms' } as React.CSSProperties}>
          {cles.map((c) => <li key={c} data-cle={c} />)}
        </ul>
      )
    }
    positions = { A: { top: 0, left: 0 }, B: { top: 96, left: 0 } }
    const vue = render(<Calme cles={['A', 'B']} />)
    positions = { B: { top: 0, left: 0 }, A: { top: 96, left: 0 }, N: { top: 192, left: 0 } }
    vue.rerender(<Calme cles={['B', 'A', 'N']} />)
    expect(animer).toHaveBeenCalledOnce()
    expect(animer.mock.calls[0][0]).toEqual([{ opacity: 0 }, { opacity: 1 }])
    expect(animer.mock.calls[0][1].duration).toBe(150)
  })

  it('navigateur sans Element.animate : aucune erreur', () => {
    // @ts-expect-error retire la fausse méthode
    delete Element.prototype.animate
    positions = { A: { top: 0, left: 0 } }
    const vue = render(<Liste cles={['A']} />)
    positions = { A: { top: 50, left: 0 } }
    expect(() => vue.rerender(<Liste cles={['A']} />)).not.toThrow()
  })
})
