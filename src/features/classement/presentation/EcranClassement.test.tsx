// Écran projeté E6 « Classement » (UC11) : cahier des charges §5.2.6 (éléments 1 à 5), plan UC11, D15, D16, D18 et D19.
// Composant de présentation : le classement est donné en propriété ; aucun réseau.
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ClassementAffiche, LigneClassement } from '../domain/classement.ts'
import { EcranClassement } from './EcranClassement.tsx'

const ligne = (rang: number, pseudonyme: string, score = 5000 - rang * 100, evolution = 0): LigneClassement =>
  ({ cle: pseudonyme, rang, pseudonyme, score, evolution })

const LIGNES = [
  ligne(1, 'Capybara', 4820, 0),
  ligne(2, 'Octet42', 4655, 2),
  ligne(3, 'PixelPanda', 4410, -1),
  ligne(4, 'Lambda_', 4102, 0),
  ligne(5, 'NullPointer', 3980, 3),
  ligne(6, 'Zébulon', 3764, -2),
]

const classement = (plus: Partial<ClassementAffiche> = {}): ClassementAffiche =>
  ({ titre: 'Quiz 1 + Quiz 2', cumule: true, nombreParticipants: 32, position: 2, lignes: LIGNES, ...plus })

function afficher(c: ClassementAffiche = classement(), props: { connexionPerdue?: boolean } = {}) {
  const onPageSuivante = vi.fn()
  render(<EcranClassement classement={c} onPageSuivante={onPageSuivante} {...props} />)
  return { onPageSuivante }
}

const podium = () => screen.getByRole('region', { name: 'Podium' })
const suite = () => screen.getByRole('region', { name: 'Suite du classement' })

beforeEach(() => {
  vi.stubGlobal('matchMedia', undefined)
})

describe('élément 1 : titre', () => {
  it('« Classement cumulé » avec le quiz classé et le nombre de participants', () => {
    afficher()
    expect(screen.getByRole('heading', { level: 1, name: 'Classement cumulé' })).toBeInTheDocument()
    expect(screen.getByText('Quiz 1 + Quiz 2 · 32 participants')).toBeInTheDocument()
  })

  it('« Classement simple » quand il ne porte pas sur plusieurs quiz', () => {
    afficher(classement({ cumule: false, titre: 'Quiz réseaux', nombreParticipants: 1 }))
    expect(screen.getByRole('heading', { level: 1, name: 'Classement simple' })).toBeInTheDocument()
    expect(screen.getByText('Quiz réseaux · 1 participant')).toBeInTheDocument()
  })
})

describe('élément 2 : podium', () => {
  it('les trois premiers : pseudonyme, score et pastille d\'initiale, dans l\'ordre des rangs', () => {
    afficher()
    const places = within(podium()).getAllByRole('listitem')
    expect(places).toHaveLength(3)
    const lire = (li: HTMLElement) => [
      li.querySelector('.visuellement-cache')!.textContent,
      li.querySelector('.podium-pseudo')!.textContent,
      li.querySelector('.podium-score')!.textContent,
    ]
    expect(lire(places[0])).toEqual(['Place 1 : ', 'Capybara', expect.stringMatching(/^4\s820 pts$/)])
    expect(lire(places[1])).toEqual(['Place 2 : ', 'Octet42', expect.stringMatching(/^4\s655 pts$/)])
    expect(lire(places[2])).toEqual(['Place 3 : ', 'PixelPanda', expect.stringMatching(/^4\s410 pts$/)])
    expect(places.map((p) => p.getAttribute('data-place'))).toEqual(['1', '2', '3'])
    expect(places[0].querySelector('.podium-avatar')).toHaveTextContent('C')
    expect(places[1].querySelector('.podium-avatar')).toHaveTextContent('O')
  })

  it('moins de trois participants : places vides non affichées', () => {
    afficher(classement({ lignes: [ligne(1, 'Alice'), ligne(2, 'Bob')], nombreParticipants: 2 }))
    expect(within(podium()).getAllByRole('listitem')).toHaveLength(2)
    expect(within(suite()).queryAllByRole('listitem')).toHaveLength(0)
  })

  it('chaque participant du podium a une clé stable : le CSS et FLIP l\'animent vers sa nouvelle place', () => {
    afficher()
    expect(within(podium()).getAllByRole('listitem').map((p) => p.getAttribute('data-cle'))).toEqual(['Capybara', 'Octet42', 'PixelPanda'])
  })

  it('pastille : première lettre entière, même pour un émoji', () => {
    afficher(classement({ lignes: [ligne(1, '🦦Loutre')], nombreParticipants: 1 }))
    expect(podium().querySelector('.podium-avatar')).toHaveTextContent('🦦')
  })
})

describe('élément 3 : évolution, symbole et nombre en plus de la couleur', () => {
  it('hausse, baisse, égalité : un symbole et le nombre de places écrit', () => {
    afficher()
    const octet = within(podium()).getByText('Octet42').closest('li')!
    expect(octet.querySelector('.classement-evolution')).toHaveAttribute('data-sens', 'hausse')
    expect(octet).toHaveTextContent(/2 places gagnées$/)
    expect(octet.querySelector('.classement-evolution svg')).not.toBeNull()
    expect(within(octet).getByText('2')).toBeInTheDocument()
    const panda = within(podium()).getByText('PixelPanda').closest('li')!
    expect(panda.querySelector('.classement-evolution')).toHaveAttribute('data-sens', 'baisse')
    expect(panda).toHaveTextContent(/1 place perdue$/)
    expect(panda.querySelector('.classement-evolution svg')).not.toBeNull()
    const lambda = within(suite()).getByText('Lambda_').closest('li')!
    expect(lambda.querySelector('.classement-evolution')).toHaveAttribute('data-sens', 'egalite')
    expect(lambda.querySelector('.classement-evolution svg')).not.toBeNull()
  })

  it('texte lu par les lecteurs d\'écran : « 3 places gagnées », « 2 places perdues », « Rang inchangé »', () => {
    afficher()
    expect(within(suite()).getByText('3 places gagnées')).toBeInTheDocument()
    expect(within(suite()).getByText('2 places perdues')).toBeInTheDocument()
    expect(within(suite()).getByText('Rang inchangé')).toBeInTheDocument()
    expect(within(podium()).getByText('1 place perdue')).toBeInTheDocument()
  })

  it('le symbole est masqué aux lecteurs d\'écran (le texte le remplace)', () => {
    afficher()
    const evolution = within(suite()).getByText('3 places gagnées').closest('.classement-evolution')!
    expect(evolution.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    expect(within(evolution as HTMLElement).getByText('3')).toHaveAttribute('aria-hidden', 'true')
  })
})

describe('élément 4 : suite du classement', () => {
  it('du 4ᵉ rang au dernier : rang, pseudonyme, score', () => {
    afficher()
    const lignes = within(suite()).getAllByRole('listitem')
    expect(lignes.map((l) => l.textContent)).toEqual([
      expect.stringMatching(/^4Lambda_4\s102/),
      expect.stringMatching(/^5NullPointer3\s980/),
      expect.stringMatching(/^6Zébulon3\s764/),
    ])
  })

  it('zone défilante atteignable au clavier, nommée', () => {
    afficher()
    expect(suite()).toHaveAttribute('tabindex', '0')
    suite().focus()
    expect(suite()).toHaveFocus()
  })

  it('300 participants : toutes les lignes sont rendues, sans défilement automatique', () => {
    const lignes = Array.from({ length: 300 }, (_, i) => ligne(i + 1, `Étudiant_${i + 1}`, 10_000 - i))
    const defilement = vi.fn()
    Element.prototype.scrollTo = defilement
    afficher(classement({ lignes, nombreParticipants: 300 }))
    expect(within(suite()).getAllByRole('listitem')).toHaveLength(297)
    expect(defilement).not.toHaveBeenCalled()
  })

  it('l\'ordre du DOM est l\'ordre des rangs, même si le back envoie dans le désordre', () => {
    afficher(classement({ lignes: [ligne(5, 'E'), ligne(4, 'D'), ligne(1, 'A'), ligne(3, 'C'), ligne(2, 'B')], nombreParticipants: 5 }))
    expect(within(podium()).getAllByRole('listitem').map((l) => l.getAttribute('data-cle'))).toEqual(['A', 'B', 'C'])
    expect(within(suite()).getAllByRole('listitem').map((l) => l.getAttribute('data-cle'))).toEqual(['D', 'E'])
  })

  it('ex æquo : le rang reçu est affiché tel quel, sans départage', () => {
    afficher(classement({ lignes: [ligne(1, 'A'), ligne(2, 'B'), ligne(3, 'C'), ligne(4, 'D'), ligne(4, 'E')], nombreParticipants: 5 }))
    expect(within(suite()).getAllByRole('listitem').map((l) => l.querySelector('.suite-rang')!.textContent)).toEqual(['4', '4'])
  })
})

describe('élément 5 : « Page suivante du cours »', () => {
  it('un bouton qui reprend la présentation', async () => {
    const { onPageSuivante } = afficher()
    await userEvent.click(screen.getByRole('button', { name: 'Page suivante du cours' }))
    expect(onPageSuivante).toHaveBeenCalledOnce()
  })

  it('logo de l\'IUT embarqué, aucune ressource externe', () => {
    const { container } = render(<EcranClassement classement={classement()} onPageSuivante={vi.fn()} />)
    expect(screen.getAllByRole('img', { name: 'IUT de Montreuil' }).length).toBeGreaterThan(0)
    expect(container.querySelector('img[src^="http"], link[href^="http"]')).toBeNull()
  })
})

describe('états', () => {
  it('avant la première clôture : classement vide, message, ni podium ni suite, bouton conservé', () => {
    afficher(classement({ position: 0, lignes: [], nombreParticipants: 12 }))
    expect(screen.getByText('Le classement s\'affichera après la première question.')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Podium' })).toBeNull()
    expect(screen.queryByRole('region', { name: 'Suite du classement' })).toBeNull()
    expect(screen.getByText('Quiz 1 + Quiz 2 · 12 participants')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Page suivante du cours' })).toBeInTheDocument()
  })

  it('sans participant : « Aucun participant pour l\'instant » (fiche UC11, point 8)', () => {
    afficher(classement({ position: 0, lignes: [], nombreParticipants: 0 }))
    expect(screen.getByText('Aucun participant pour l\'instant')).toBeInTheDocument()
    expect(screen.queryByText('Le classement s\'affichera après la première question.')).toBeNull()
    expect(screen.queryByRole('region', { name: 'Podium' })).toBeNull()
  })

  it('connexion perdue : bandeau discret en role="alert"', () => {
    afficher(classement(), { connexionPerdue: true })
    expect(screen.getByRole('alert')).toHaveTextContent('Connexion perdue, reconnexion en cours…')
  })

  it('connexion rétablie : pas de bandeau', () => {
    afficher()
    expect(screen.queryByRole('alert')).toBeNull()
  })
})

describe('accessibilité et confidentialité', () => {
  it('annonce polie : le trio de tête et le nombre de participants, pas chaque ligne', () => {
    afficher()
    const annonce = screen.getAllByRole('status').find((e) => e.getAttribute('aria-live') === 'polite')!
    expect(annonce).toHaveTextContent('Premier : Capybara. Deuxième : Octet42. Troisième : PixelPanda. 32 participants.')
    expect(annonce).not.toHaveTextContent('Zébulon')
  })

  it('aucune identité : seuls les pseudonymes et les scores sont affichés', () => {
    const { container } = render(<EcranClassement classement={classement()} onPageSuivante={vi.fn()} />)
    const texte = container.textContent ?? ''
    expect(texte).toContain('Capybara')
    expect(texte).not.toMatch(/@|\bnom\b|prénom|email/i)
  })
})
