// « Après la question » (éléments 15 et 16 de E3, UC14).
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { basculerEcran, DEROULE_PAR_DEFAUT } from '../domain/questionEditee.ts'
import type { DerouleQuiz } from '../domain/questionEditee.ts'
import { PanneauDeroule } from './PanneauDeroule.tsx'

function afficher(deroule: DerouleQuiz = DEROULE_PAR_DEFAUT, props: { lectureSeule?: boolean, erreurPassage?: string, erreurEcrans?: string } = {}) {
  const onDeroule = vi.fn<(d: DerouleQuiz) => void>()
  render(<PanneauDeroule deroule={deroule} onDeroule={onDeroule} {...props} />)
  return onDeroule
}

describe('PanneauDeroule', () => {
  it('manuel : pas de délai de passage ; auto : délai modifiable', async () => {
    afficher()
    expect(screen.queryByLabelText('Passage après (s)')).toBeNull()
    const onDeroule = afficher({ ...DEROULE_PAR_DEFAUT, passage: 'AUTO', delaiPassageAutoSec: 1 })
    await userEvent.type(screen.getByLabelText('Passage après (s)'), '5')
    expect(onDeroule).toHaveBeenLastCalledWith({ ...DEROULE_PAR_DEFAUT, passage: 'AUTO', delaiPassageAutoSec: 15 })
  })

  it('délai d\'un écran actif modifiable ; écran inactif : « désactivé »', async () => {
    const onDeroule = afficher()
    expect(screen.getByText('désactivé')).toBeInTheDocument()
    const champ = screen.getByRole('textbox', { name: /écran « Répartition »/ })
    expect(champ).toHaveValue('3')
    await userEvent.type(champ, '0')
    expect(onDeroule.mock.lastCall?.[0].ecrans.find((e) => e.type === 'REPARTITION')?.delaiSec).toBe(30)
  })

  it('activer « Classement » : ajouté après la répartition, 3 s plus tard', async () => {
    const onDeroule = afficher()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Afficher l\'écran « Classement »' }))
    expect(onDeroule.mock.lastCall?.[0].ecrans.map((e) => [e.type, e.actif, e.delaiSec]))
      .toEqual([['BONNE_REPONSE', true, 0], ['REPARTITION', true, 3], ['CLASSEMENT', true, 6]])
  })

  it('poignée : glisser « Classement » sur « Bonne réponse » le place en premier pendant le glisser', () => {
    const onDeroule = afficher(basculerEcran(DEROULE_PAR_DEFAUT, 'CLASSEMENT'))
    const poignee = screen.getByRole('button', { name: /Déplacer l'écran « Classement »/ })
    const ligne = poignee.closest('li') as HTMLElement
    const cible = screen.getByRole('button', { name: /Déplacer l'écran « Bonne réponse »/ }).closest('li') as HTMLElement
    fireEvent.pointerDown(poignee)
    expect(ligne).toHaveAttribute('draggable', 'true')
    fireEvent.dragStart(ligne, { dataTransfer: { setData: vi.fn(), effectAllowed: '' } })
    fireEvent.dragEnter(cible)
    expect(onDeroule.mock.lastCall?.[0].ecrans.map((e) => [e.type, e.delaiSec]))
      .toEqual([['CLASSEMENT', 0], ['BONNE_REPONSE', 3], ['REPARTITION', 6]])
  })

  it('poignée au clavier : flèche bas descend l\'écran d\'un rang', async () => {
    const onDeroule = afficher()
    screen.getByRole('button', { name: /Déplacer l'écran « Bonne réponse »/ }).focus()
    await userEvent.keyboard('{ArrowDown}')
    expect(onDeroule.mock.lastCall?.[0].ecrans.map((e) => e.type)).toEqual(['REPARTITION', 'BONNE_REPONSE', 'CLASSEMENT'])
  })

  it('pas de poignée active pour un écran inactif, ni en lecture seule', () => {
    afficher()
    expect(screen.queryByRole('button', { name: /Déplacer l'écran « Classement »/ })).toBeNull()
  })

  it('erreurs affichées en alerte et reliées au champ', () => {
    afficher({ ...DEROULE_PAR_DEFAUT, passage: 'AUTO' }, { erreurPassage: 'Le délai de passage va de 3 à 60 s.', erreurEcrans: 'Écrans invalides.' })
    expect(screen.getByLabelText('Passage après (s)')).toHaveAccessibleDescription('Le délai de passage va de 3 à 60 s.')
    expect(screen.getAllByRole('alert').map((a) => a.textContent)).toEqual(['Le délai de passage va de 3 à 60 s.', 'Écrans invalides.'])
  })

  it('lecture seule (quiz en séance) : rien de modifiable', () => {
    afficher({ ...DEROULE_PAR_DEFAUT, passage: 'AUTO' }, { lectureSeule: true })
    expect(screen.getByRole('radio', { name: 'Auto' })).toBeDisabled()
    expect(screen.getByLabelText('Passage après (s)')).toHaveAttribute('readonly')
    expect(screen.queryByRole('textbox', { name: /écran/ })).toBeNull()
    for (const caseEcran of screen.getAllByRole('checkbox')) expect(caseEcran).toBeDisabled()
    expect(screen.queryByRole('button', { name: /Déplacer l'écran/ })).toBeNull()
  })
})
