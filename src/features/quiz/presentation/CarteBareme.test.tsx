import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { BAREME_PAR_DEFAUT } from '../domain/bareme.ts'
import type { BaremeEnregistre, ErreursBareme } from '../domain/bareme.ts'
import { questionVide, reduireQuestion } from '../domain/questionEditee.ts'
import type { ActionBareme, QuestionEditee } from '../domain/questionEditee.ts'
import { CarteBareme } from './CarteBareme.tsx'
import { LIBELLES_QUIZ as L } from './libellesQuiz.ts'

const enregistre = (surcharge: Partial<BaremeEnregistre> = {}): BaremeEnregistre => ({
  idQuestion: 12, bareme: BAREME_PAR_DEFAUT, dureeEffectiveSec: 20, pointsMinimumJuste: 500, modifiable: true, ...surcharge,
})

/** La carte pilotée par le vrai reducer du domaine, comme dans l'éditeur. */
function Banc({ initial = questionVide('QCM'), bareme, erreurs, desactive, onAction }: {
  initial?: QuestionEditee
  bareme?: BaremeEnregistre
  erreurs?: ErreursBareme
  desactive?: boolean
  onAction?(a: ActionBareme, q: QuestionEditee): void
}) {
  const [q, setQ] = useState(initial)
  return (
    <CarteBareme
      question={q}
      bareme={bareme}
      erreurs={erreurs}
      desactive={desactive}
      onAction={(a) => {
        const suivante = reduireQuestion(q, a)
        setQ(suivante)
        onAction?.(a, suivante)
      }}
    />
  )
}

const points = () => screen.getByRole('textbox', { name: 'Points maximum' })
const duree = () => screen.getByRole('textbox', { name: 'Durée maximale' })

describe('points maximum et interrupteurs (élément 12)', () => {
  it('« 1 000 » par défaut, comme la maquette ; la saisie ne garde que les chiffres', async () => {
    const onAction = vi.fn()
    render(<Banc onAction={onAction} />)
    expect(points()).toHaveValue(new Intl.NumberFormat('fr-FR').format(1000))
    await userEvent.clear(points())
    await userEvent.type(points(), '8a00')
    expect(points()).toHaveValue('800')
    expect(onAction).toHaveBeenLastCalledWith({ type: 'POINTS_MAX', valeur: 800 }, expect.anything())
  })

  it('décroissance et points partiels se basculent', async () => {
    render(<Banc />)
    const decroissance = screen.getByRole('switch', { name: 'Décroissance, moitié des points à la limite' })
    const partiels = screen.getByRole('switch', { name: 'Points partiels' })
    expect(decroissance).toBeChecked()
    expect(partiels).not.toBeChecked()
    await userEvent.click(decroissance)
    await userEvent.click(partiels)
    expect(decroissance).not.toBeChecked()
    expect(partiels).toBeChecked()
  })

  it('réponse libre : points partiels désactivés et décrits, jamais cochés', () => {
    render(<Banc initial={questionVide('REPONSE_LIBRE')} />)
    const partiels = screen.getByRole('switch', { name: 'Points partiels' })
    expect(partiels).toBeDisabled()
    expect(partiels).not.toBeChecked()
    expect(partiels).toHaveAccessibleDescription('Sans objet pour une réponse libre : tout ou rien.')
  })
})

describe('durée maximale (élément 8)', () => {
  it('vide = durée du quiz : le champ le dit, avec la valeur quand le serveur l\'a donnée', () => {
    const { unmount } = render(<Banc bareme={enregistre({ dureeEffectiveSec: 30 })} />)
    expect(duree()).toHaveValue('')
    expect(duree()).toHaveAttribute('placeholder', 'Durée du quiz (30 s)')
    unmount()
    render(<Banc bareme={enregistre({ bareme: { ...BAREME_PAR_DEFAUT, dureeSec: 45 }, dureeEffectiveSec: 45 })} initial={{ ...questionVide('QCM'), dureeSec: null }} />)
    expect(duree()).toHaveAttribute('placeholder', 'Durée du quiz')
    expect(L.dureeDuQuiz(null)).toBe('Durée du quiz')
  })

  it('saisie en secondes ; tout effacer reprend la durée du quiz', async () => {
    const onAction = vi.fn()
    render(<Banc onAction={onAction} />)
    await userEvent.type(duree(), '90')
    expect(duree()).toHaveValue('90')
    expect(onAction).toHaveBeenLastCalledWith({ type: 'DUREE', valeur: 90 }, expect.anything())
    await userEvent.clear(duree())
    expect(duree()).toHaveValue('')
    expect(onAction).toHaveBeenLastCalledWith({ type: 'DUREE', valeur: null }, expect.anything())
  })

  it('un zéro en tête est refusé ; les lettres sont ignorées', async () => {
    render(<Banc />)
    await userEvent.type(duree(), '0')
    expect(duree()).toHaveValue('')
    await userEvent.type(duree(), 'ab4')
    expect(duree()).toHaveValue('4')
  })

  it('pastilles de la maquette : 45 s remplit le champ, la pastille de la valeur est cochée', async () => {
    render(<Banc />)
    expect(screen.getByRole('radio', { name: '45 s' })).not.toBeChecked()
    await userEvent.click(screen.getByRole('radio', { name: '45 s' }))
    expect(duree()).toHaveValue('45')
    expect(screen.getByRole('radio', { name: '45 s' })).toBeChecked()
    await userEvent.clear(duree())
    await userEvent.type(duree(), '90')
    for (const nom of ['10 s', '20 s', '30 s', '45 s', '60 s']) expect(screen.getByRole('radio', { name: nom })).not.toBeChecked()
  })
})

describe('messages du dossier sous les champs', () => {
  it('chaque message est relié à son champ', () => {
    render(<Banc erreurs={{ pointsMax: 'Les points maximum vont de 0 à 2 000.', dureeSec: 'La durée va de 10 s à 10 min.' }} />)
    expect(points()).toBeInvalid()
    expect(points()).toHaveAccessibleDescription('Les points maximum vont de 0 à 2 000.')
    expect(duree()).toBeInvalid()
    expect(duree()).toHaveAccessibleDescription('La durée va de 10 s à 10 min.')
    expect(screen.getByRole('switch', { name: 'Points partiels' })).not.toBeInvalid()
  })

  it('sans erreur : champs valides', () => {
    render(<Banc erreurs={{}} />)
    expect(points()).toBeValid()
    expect(duree()).toBeValid()
  })
})

describe('quiz en séance et saisie figée', () => {
  it('quiz en séance : message du dossier, champs en lecture seule, interrupteurs et pastilles désactivés', () => {
    render(<Banc bareme={enregistre({ modifiable: false })} />)
    expect(screen.getByText('Ce quiz est en cours de séance : réessayez après sa clôture.')).toBeVisible()
    expect(points()).toHaveAttribute('readonly')
    expect(duree()).toHaveAttribute('readonly')
    expect(screen.getByRole('switch', { name: 'Décroissance, moitié des points à la limite' })).toBeDisabled()
    expect(screen.getByRole('radio', { name: '30 s' })).toBeDisabled()
  })

  it('pendant un envoi : même saisie figée, sans message de séance', () => {
    render(<Banc desactive />)
    expect(screen.queryByText(/en cours de séance/)).toBeNull()
    expect(points()).toHaveAttribute('readonly')
    expect(screen.getByRole('switch', { name: 'Points partiels' })).toBeDisabled()
  })
})

describe('libellés du barème', () => {
  const nombre = (n: number) => new Intl.NumberFormat('fr-FR').format(n)

  it('phrase de l\'aperçu : avec décroissance (dossier UC13), sans décroissance, au singulier', () => {
    expect(L.reponseJuste(1000, 500, 20)).toBe(`Réponse juste : de ${nombre(1000)} à 500 points, 20 s`)
    expect(L.reponseJuste(800, 800, 45)).toBe('Réponse juste : 800 points, 45 s')
    expect(L.reponseJuste(0, 0, 10)).toBe('Réponse juste : 0 point, 10 s')
    expect(L.reponseJuste(3, 1, 10)).toBe('Réponse juste : de 3 à 1 point, 10 s')
  })

  it('détail de la bande des pages : « QCM · 30 s », le type seul si la durée est inconnue', () => {
    expect(L.detailPage('QCM', 30)).toBe('QCM · 30 s')
    expect(L.detailPage('POINTS_A_RELIER', 20)).toBe('Relier · 20 s')
    expect(L.detailPage('REPONSE_LIBRE', null)).toBe('Libre')
  })
})
