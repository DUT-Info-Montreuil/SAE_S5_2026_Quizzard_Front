// Page « Mention d'information » (QUIZZARD-79) : contenu du cahier des charges, §4.4 ; durées du back.
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PageMentionInformation } from './PageMentionInformation.tsx'

describe('Mention d\'information', () => {
  it('titre et les quatre contenus demandés : finalité, base légale, durée de conservation, contact', () => {
    render(<PageMentionInformation />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Mention d\'information')
    const sections = screen.getAllByRole('heading', { level: 2 }).map((titre) => titre.textContent)
    expect(sections).toEqual(
      ['Finalité', 'Base légale', 'Données conservées', 'Durée de conservation', 'Tes droits', 'Contact'],
    )
  })

  it('durées de conservation du back (docs/DATABASE.md §5) : 3 mois, 12 mois, 6 mois', () => {
    render(<PageMentionInformation />)
    expect(screen.getByText('Quiz non noté : 3 mois.')).toBeInTheDocument()
    expect(screen.getByText(/^Quiz noté : 12 mois/)).toBeInTheDocument()
    expect(screen.getByText('Journaux de connexion : 6 mois.')).toBeInTheDocument()
  })

  it('logo de l\'IUT et aucun lien externe', () => {
    const { container } = render(<PageMentionInformation />)
    expect(screen.getByRole('img', { name: 'IUT de Montreuil' })).toBeInTheDocument()
    expect(container.querySelector('a')).toBeNull()
  })
})
