import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { DEROULE_PAR_DEFAUT, questionVide } from '../domain/questionEditee.ts'
import { ApercuQuestion } from './ApercuQuestion.tsx'
import { BoutonEnregistrer } from './BoutonEnregistrer.tsx'
import { PanneauQuestion } from './PanneauQuestion.tsx'

function monter() {
  const onQuestion = vi.fn()
  const onDeroule = vi.fn()
  const question = questionVide('QCM')
  render(<PanneauQuestion question={question} deroule={DEROULE_PAR_DEFAUT} onQuestion={onQuestion} onDeroule={onDeroule} />)
  return { question, onQuestion, onDeroule }
}

describe('panneau de la question (éléments 5 à 8, 12, 15, 16)', () => {
  it('type, bonne réponse, durée et barème remontent en actions', async () => {
    const { question, onQuestion } = monter()
    await userEvent.click(screen.getByRole('radio', { name: 'Points à relier' }))
    expect(onQuestion).toHaveBeenCalledWith({ type: 'TYPE', valeur: 'POINTS_A_RELIER' })
    await userEvent.click(screen.getByRole('checkbox', { name: 'B est une bonne réponse' }))
    expect(onQuestion).toHaveBeenCalledWith({ type: 'BASCULER_CORRECTE', id: question.propositions[1].id })
    await userEvent.click(screen.getByRole('radio', { name: '45 s' }))
    expect(onQuestion).toHaveBeenCalledWith({ type: 'DUREE', valeur: 45 })
    await userEvent.click(screen.getByRole('switch', { name: 'Points partiels' }))
    expect(onQuestion).toHaveBeenCalledWith({ type: 'BASCULER_POINTS_PARTIELS' })
    expect(screen.getByLabelText('Points maximum')).toHaveValue(new Intl.NumberFormat('fr-FR').format(1000))
  })

  it('passage automatique et écran « Classement »', async () => {
    const { onDeroule } = monter()
    await userEvent.click(screen.getByRole('radio', { name: 'Auto' }))
    expect(onDeroule).toHaveBeenCalledWith({ ...DEROULE_PAR_DEFAUT, passage: 'AUTO' })
    await userEvent.click(screen.getByRole('checkbox', { name: 'Afficher l\'écran « Classement »' }))
    expect(onDeroule.mock.lastCall?.[0].ecrans[2].actif).toBe(true)
  })
})

describe('aperçu de la question (éléments 4 et 18)', () => {
  const question = {
    ...questionVide('QCM'),
    enonce: 'Quelle structure ?',
    propositions: [{ id: 1, libelle: 'Pile', correcte: false, image: null }, { id: 2, libelle: 'Table', correcte: true, image: null }],
  }
  const props = { titreQuiz: 'Quiz 1', numero: 1, total: 3, question, onChoisirImage: () => {}, onRetirerImage: () => {} }

  it('affiche l\'en-tête, les lettres et la bonne réponse ; la durée seulement si elle est connue', () => {
    const { rerender } = render(<ApercuQuestion {...props} />)
    expect(screen.getByText('Quiz 1 · Question 1 sur 3')).toBeVisible()
    expect(screen.getByText('Table').closest('li')).toHaveTextContent('B. TableBonne réponse')
    expect(screen.getByRole('button', { name: 'Retirer' })).toBeDisabled()
    expect(screen.queryByText('30 s')).toBeNull()
    rerender(<ApercuQuestion {...props} dureeSec={30} />)
    expect(screen.getByText('30 s')).toBeVisible()
  })

  it('annonce l\'erreur de l\'image, et ce qui manque à une question incomplète', () => {
    const { rerender } = render(<ApercuQuestion {...props} />)
    expect(screen.queryByRole('alert')).toBeNull()
    rerender(<ApercuQuestion {...props} erreurImage="L'image dépasse 2 Mo." />)
    expect(screen.getByRole('alert')).toHaveTextContent('L\'image dépasse 2 Mo.')
    rerender(<ApercuQuestion {...props} manques={['Cochez au moins une bonne réponse.']} />)
    expect(screen.getByText('Question incomplète')).toBeVisible()
    expect(screen.getByText('Cochez au moins une bonne réponse.')).toBeVisible()
  })

  it('image : aperçu, envoi en cours, fichier choisi et retrait', async () => {
    const onChoisirImage = vi.fn()
    const onRetirerImage = vi.fn()
    const avecImage = { ...question, image: { idImage: 31, largeur: 10, hauteur: 5 } }
    const { rerender } = render(
      <ApercuQuestion {...props} question={avecImage} urlImage="blob:31" onChoisirImage={onChoisirImage} onRetirerImage={onRetirerImage} />,
    )
    expect(screen.getByRole('img', { name: 'Image de la question' })).toHaveAttribute('src', 'blob:31')
    await userEvent.click(screen.getByRole('button', { name: 'Retirer' }))
    expect(onRetirerImage).toHaveBeenCalledTimes(1)
    const fichier = new File(['abcd'], 'schema.png', { type: 'image/png' })
    await userEvent.upload(document.querySelector('input[type="file"]') as HTMLInputElement, fichier)
    expect(onChoisirImage).toHaveBeenCalledWith(fichier)

    rerender(<ApercuQuestion {...props} question={avecImage} urlImage="blob:31" televersement />)
    expect(screen.getByText('Envoi de l\'image…')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Remplacer' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Retirer' })).toBeDisabled()
  })

  it('question déjà jouée : le bandeau du dossier ; question enregistrée : annonce polie', () => {
    const { rerender } = render(<ApercuQuestion {...props} />)
    expect(screen.queryByText(/déjà été jouée/)).toBeNull()
    rerender(<ApercuQuestion {...props} verrouillee enregistree />)
    expect(screen.getByText('Cette question a déjà été jouée : vos modifications créeront une nouvelle version, les résultats passés restent inchangés.')).toBeVisible()
    expect(screen.getByRole('status')).toHaveTextContent('Question enregistrée.')
  })
})

describe('Enregistrer (élément 10)', () => {
  it('désactivé sans modification ; alerte du navigateur tant que rien n\'est enregistré', () => {
    const { rerender } = render(<BoutonEnregistrer modifie={false} enCours={false} onEnregistrer={() => {}} />)
    expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeDisabled()
    rerender(<BoutonEnregistrer modifie enCours={false} onEnregistrer={() => {}} />)
    expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeEnabled()
    const evenement = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(evenement)
    expect(evenement.defaultPrevented).toBe(true)
  })
})

describe('aperçu : images des réponses (QUIZZARD-147)', () => {
  it('une proposition qui n\'a qu\'une image s\'affiche avec son image, place réservée à ses proportions', () => {
    const question = {
      ...questionVide('QCM'),
      enonce: 'Quel logo ?',
      propositions: [
        { id: 1, libelle: '', correcte: true, image: { idImage: 32, largeur: 600, hauteur: 400 } },
        { id: 2, libelle: 'Aucun', correcte: false, image: null },
      ],
    }
    render(
      <ApercuQuestion
        titreQuiz="Quiz 1" numero={1} total={1} question={question}
        apercusReponses={{ 32: { url: 'blob:32' } }}
        onChoisirImage={() => {}} onRetirerImage={() => {}}
      />,
    )
    const image = screen.getByRole('img', { name: 'Image de la proposition A' })
    expect(image).toHaveAttribute('src', 'blob:32')
    expect(image.parentElement).toHaveStyle({ aspectRatio: '600 / 400' })
    expect(screen.getByText('Aucun')).toBeVisible()
  })
})
