import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { installerFauxDialogue } from '../../../test/fauxNavigateur.ts'
import { contenuDepuisServeur, contenuVide, reduireContenu } from '../domain/contenuQuestion.ts'
import type { ContenuEdite } from '../domain/contenuQuestion.ts'
import { CarteContenuQuestion } from './CarteContenuQuestion.tsx'
import type { TestMotif } from './LigneMotif.tsx'

beforeAll(installerFauxDialogue)

/** La carte pilotée par le vrai reducer du domaine, comme dans l'éditeur. */
function Banc({ initial, erreurs, desactive, onTester, onContenu }: {
  initial: ContenuEdite
  erreurs?: Record<number, string>
  desactive?: boolean
  onTester?: TestMotif
  onContenu?(c: ContenuEdite): void
}) {
  const [contenu, setContenu] = useState(initial)
  return (
    <CarteContenuQuestion
      contenu={contenu}
      erreursLignes={erreurs}
      desactive={desactive}
      onTesterMotif={onTester}
      onAction={(action) => {
        const suivant = reduireContenu(contenu, action)
        setContenu(suivant)
        onContenu?.(suivant)
      }}
    />
  )
}

const qcm = () => contenuDepuisServeur({
  type: 'QCM', enonce: 'Quel protocole ?', propositions: [{ libelle: 'LDAP', estCorrecte: true }, { libelle: 'SMTP', estCorrecte: false }],
  paires: [], motifs: [], image: null,
})

describe('QCM (éléments 5, 6 et 7)', () => {
  it('énoncé, propositions et bonne réponse remontent dans le contenu', async () => {
    const onContenu = vi.fn()
    render(<Banc initial={contenuVide('QCM')} onContenu={onContenu} />)
    await userEvent.type(screen.getByRole('textbox', { name: 'Énoncé' }), 'Q ?')
    await userEvent.type(screen.getByRole('textbox', { name: 'Proposition A' }), 'LDAP')
    await userEvent.click(screen.getByRole('checkbox', { name: 'A est une bonne réponse' }))
    const dernier = onContenu.mock.lastCall?.[0] as ContenuEdite
    expect(dernier.enonce).toBe('Q ?')
    expect(dernier.propositions[0]).toMatchObject({ libelle: 'LDAP', correcte: true })
    expect(screen.getByRole('checkbox', { name: 'A est une bonne réponse' })).toBeChecked()
  })

  it('« + Proposition » s\'arrête à quatre ; « retirer » seulement au-delà de deux', async () => {
    render(<Banc initial={contenuVide('QCM')} />)
    expect(screen.queryByRole('button', { name: /Retirer la proposition/ })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: '+ Proposition' }))
    await userEvent.click(screen.getByRole('button', { name: '+ Proposition' }))
    expect(screen.getAllByRole('textbox', { name: /^Proposition / })).toHaveLength(4)
    expect(screen.queryByRole('button', { name: '+ Proposition' })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Retirer la proposition D' }))
    expect(screen.getAllByRole('textbox', { name: /^Proposition / })).toHaveLength(3)
  })

  it('longueurs du back : 1 000 caractères pour l\'énoncé, 500 pour une proposition', () => {
    render(<Banc initial={contenuVide('QCM')} />)
    expect(screen.getByRole('textbox', { name: 'Énoncé' })).toHaveAttribute('maxlength', '1000')
    expect(screen.getByRole('textbox', { name: 'Proposition A' })).toHaveAttribute('maxlength', '500')
  })

  it('message du back sous la ligne fautive, relié à son champ', () => {
    const initial = qcm()
    render(<Banc initial={initial} erreurs={{ [initial.propositions[1].id]: 'Libellé de 500 caractères au plus.' }} />)
    const champ = screen.getByRole('textbox', { name: 'Proposition B' })
    expect(champ).toBeInvalid()
    expect(champ).toHaveAccessibleDescription('Libellé de 500 caractères au plus.')
    expect(screen.getByRole('textbox', { name: 'Proposition A' })).toBeValid()
  })

  it('saisie figée : champs en lecture seule, ni ajout ni retrait', () => {
    render(<Banc initial={qcm()} desactive />)
    expect(screen.getByRole('textbox', { name: 'Énoncé' })).toHaveAttribute('readonly')
    expect(screen.getByRole('textbox', { name: 'Proposition A' })).toHaveAttribute('readonly')
    expect(screen.queryByRole('button', { name: '+ Proposition' })).toBeNull()
    expect(screen.getByRole('checkbox', { name: 'A est une bonne réponse' })).toBeDisabled()
    expect(screen.getByRole('radio', { name: 'Points à relier' })).toBeDisabled()
  })
})

describe('changement de type (confirmation du dossier UC4)', () => {
  it('sans réponse saisie : le type change aussitôt', async () => {
    render(<Banc initial={contenuVide('QCM')} />)
    await userEvent.click(screen.getByRole('radio', { name: 'Points à relier' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('textbox', { name: 'Élément 1 à gauche' })).toBeVisible()
  })

  it('avec des réponses saisies : confirmation ; « Annuler » garde tout', async () => {
    render(<Banc initial={qcm()} />)
    await userEvent.click(screen.getByRole('radio', { name: 'Réponse libre' }))
    const dialogue = screen.getByRole('dialog', { name: 'Changer de type de question ?' })
    expect(dialogue).toHaveAccessibleDescription('Les réponses déjà saisies seront effacées ; l\'énoncé et l\'image sont conservés.')
    await userEvent.click(within(dialogue).getByRole('button', { name: 'Annuler' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('radio', { name: 'QCM' })).toBeChecked()
    expect(screen.getByRole('textbox', { name: 'Proposition A' })).toHaveValue('LDAP')
  })

  it('« Changer de type » efface les réponses et garde l\'énoncé', async () => {
    render(<Banc initial={qcm()} />)
    await userEvent.click(screen.getByRole('radio', { name: 'Réponse libre' }))
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Changer de type' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('radio', { name: 'Réponse libre' })).toBeChecked()
    expect(screen.getByRole('textbox', { name: 'Énoncé' })).toHaveValue('Quel protocole ?')
    expect(screen.getByRole('textbox', { name: 'Motif 1' })).toHaveValue('')
    await userEvent.click(screen.getByRole('radio', { name: 'QCM' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('textbox', { name: 'Proposition A' })).toHaveValue('')
  })

  it('choisir le type déjà affiché ne demande rien', async () => {
    render(<Banc initial={qcm()} />)
    await userEvent.click(screen.getByRole('radio', { name: 'QCM' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})

describe('points à relier', () => {
  it('paires : saisie des deux côtés, ajout jusqu\'à dix, retrait au-delà de deux', async () => {
    render(<Banc initial={contenuVide('POINTS_A_RELIER')} />)
    await userEvent.type(screen.getByRole('textbox', { name: 'Élément 1 à gauche' }), 'Java')
    await userEvent.type(screen.getByRole('textbox', { name: 'Élément 1 à droite' }), 'Objet')
    expect(screen.getByRole('textbox', { name: 'Élément 1 à droite' })).toHaveValue('Objet')
    for (let i = 0; i < 12; i++) {
      const ajout = screen.queryByRole('button', { name: '+ Paire' })
      if (ajout) await userEvent.click(ajout)
    }
    expect(screen.getAllByRole('textbox', { name: /à gauche$/ })).toHaveLength(10)
    expect(screen.queryByRole('button', { name: '+ Paire' })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Retirer la paire 10' }))
    expect(screen.getAllByRole('textbox', { name: /à gauche$/ })).toHaveLength(9)
  })
})

describe('réponse libre : motifs (élément 13)', () => {
  const libre = () => reduireContenu(contenuVide('REPONSE_LIBRE'), { type: 'ENONCE', valeur: 'Mot-clé ?' })

  it('motif en mode « Texte » par défaut ; le mode se choisit par motif', async () => {
    const onContenu = vi.fn()
    render(<Banc initial={libre()} onContenu={onContenu} />)
    expect(screen.getByRole('radio', { name: 'Texte' })).toBeChecked()
    await userEvent.type(screen.getByRole('textbox', { name: 'Motif 1' }), 't[[cr]p')
    await userEvent.click(screen.getByRole('radio', { name: 'Expression régulière' }))
    expect((onContenu.mock.lastCall?.[0] as ContenuEdite).motifs[0]).toMatchObject({ motif: 't[cr]p', mode: 'REGEX' })
    await userEvent.click(screen.getByRole('button', { name: '+ Ajouter un motif' }))
    expect(screen.getAllByRole('textbox', { name: /^Motif / })).toHaveLength(2)
  })

  it('« Tester » : le motif, son mode et l\'exemple partent ; le résultat est annoncé puis disparaît dès que la saisie change', async () => {
    const onTester = vi.fn<TestMotif>(async () => ({ ok: true, correspond: true }))
    render(<Banc initial={libre()} onTester={onTester} />)
    expect(screen.getByRole('button', { name: 'Tester le motif 1' })).toBeDisabled()
    await userEvent.type(screen.getByRole('textbox', { name: 'Motif 1' }), 't[[cr]p')
    await userEvent.click(screen.getByRole('radio', { name: 'Expression régulière' }))
    await userEvent.click(screen.getByRole('button', { name: 'Tester le motif 1' }))
    await userEvent.type(screen.getByRole('textbox', { name: 'Exemple de réponse pour le motif 1' }), 'TCP')
    await userEvent.click(screen.getByRole('button', { name: 'Tester' }))
    expect(onTester).toHaveBeenCalledWith('t[cr]p', 'REGEX', 'TCP')
    expect(await screen.findByText('Correspond')).toBeVisible()
    await userEvent.type(screen.getByRole('textbox', { name: 'Exemple de réponse pour le motif 1' }), 'x')
    expect(screen.queryByText('Correspond')).toBeNull()
  })

  it('« Ne correspond pas » et message d\'erreur du back', async () => {
    const onTester = vi.fn<TestMotif>()
      .mockResolvedValueOnce({ ok: true, correspond: false })
      .mockResolvedValueOnce({ ok: false, message: 'Ce motif n\'est pas une expression régulière valide.' })
    render(<Banc initial={libre()} onTester={onTester} />)
    await userEvent.type(screen.getByRole('textbox', { name: 'Motif 1' }), '(')
    await userEvent.click(screen.getByRole('button', { name: 'Tester le motif 1' }))
    await userEvent.type(screen.getByRole('textbox', { name: 'Exemple de réponse pour le motif 1' }), 'a')
    await userEvent.click(screen.getByRole('button', { name: 'Tester' }))
    expect(await screen.findByText('Ne correspond pas')).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: 'Tester' }))
    expect(await screen.findByText('Ce motif n\'est pas une expression régulière valide.')).toBeVisible()
  })

  it('sans fonction de test : pas de bouton « Tester » ; message du back sous le motif fautif', () => {
    const initial = libre()
    render(<Banc initial={initial} erreurs={{ [initial.motifs[0].id]: 'Ce motif n\'est pas une expression régulière valide.' }} />)
    expect(screen.queryByRole('button', { name: /Tester/ })).toBeNull()
    expect(screen.getByRole('textbox', { name: 'Motif 1' })).toHaveAccessibleDescription('Ce motif n\'est pas une expression régulière valide.')
  })
})

describe('image d\'une réponse (QUIZZARD-147)', () => {
  const IMAGE = { idImage: 32, largeur: 600, hauteur: 400 }
  const fichier = () => new File([new Uint8Array([0x89, 0x50])], 'r.png', { type: 'image/png' })

  it('un bouton par proposition ; le fichier choisi remonte avec sa cible', async () => {
    const onChoisirImage = vi.fn()
    const c = qcm()
    const { container } = render(<CarteContenuQuestion contenu={c} onAction={vi.fn()} onChoisirImage={onChoisirImage} />)
    expect(screen.getByRole('button', { name: 'Ajouter une image à la proposition A' })).toBeInTheDocument()
    const champs = container.querySelectorAll<HTMLInputElement>('input[type="file"]')
    await userEvent.upload(champs[1], fichier())
    expect(onChoisirImage).toHaveBeenCalledWith({ genre: 'PROPOSITION', id: c.propositions[1].id }, expect.any(File))
  })

  it('avec une image : vignette et « Retirer l\'image », qui retire l\'image de cette proposition seulement', async () => {
    const onContenu = vi.fn()
    const avecImage = contenuDepuisServeur({
      type: 'QCM', enonce: 'Q', image: null, paires: [], motifs: [],
      propositions: [{ libelle: '', estCorrecte: true, image: IMAGE }, { libelle: 'SMTP', estCorrecte: false }],
    })
    render(<BancImages initial={avecImage} apercus={{ 32: { url: 'blob:32' } }} onContenu={onContenu} />)
    expect(screen.getByRole('img', { name: 'Image de la proposition A' })).toHaveAttribute('src', 'blob:32')
    await userEvent.click(screen.getByRole('button', { name: 'Retirer l\'image de la proposition A' }))
    const dernier = onContenu.mock.lastCall?.[0] as ContenuEdite
    expect(dernier.propositions.map((p) => p.image)).toEqual([null, null])
    expect(screen.getByRole('button', { name: 'Ajouter une image à la proposition A' })).toBeInTheDocument()
  })

  it('points à relier : une image à gauche et une à droite par paire ; pas d\'image pour un motif', () => {
    const { rerender } = render(<CarteContenuQuestion contenu={contenuVide('POINTS_A_RELIER')} onAction={vi.fn()} onChoisirImage={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Ajouter une image à la réponse 1 à gauche' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ajouter une image à la réponse 1 à droite' })).toBeInTheDocument()
    rerender(<CarteContenuQuestion contenu={contenuVide('REPONSE_LIBRE')} onAction={vi.fn()} onChoisirImage={vi.fn()} />)
    expect(screen.queryByRole('button', { name: /Ajouter une image/ })).toBeNull()
  })

  it('sans `onChoisirImage` : aucun bouton d\'image ; refus du fichier : message sous la réponse', () => {
    const c = qcm()
    const { rerender } = render(<CarteContenuQuestion contenu={c} onAction={vi.fn()} />)
    expect(screen.queryByRole('button', { name: /Ajouter une image/ })).toBeNull()
    rerender(
      <CarteContenuQuestion
        contenu={c}
        onAction={vi.fn()}
        onChoisirImage={vi.fn()}
        erreurImageReponse={{ cible: { genre: 'PROPOSITION', id: c.propositions[0].id }, message: 'L\'image dépasse 2 Mo.' }}
      />,
    )
    expect(screen.getByRole('alert')).toHaveTextContent('L\'image dépasse 2 Mo.')
  })
})

/** La carte pilotée par le vrai reducer, avec les images des réponses. */
function BancImages({ initial, apercus, onContenu }: {
  initial: ContenuEdite
  apercus: Record<number, { url: string }>
  onContenu(c: ContenuEdite): void
}) {
  const [contenu, setContenu] = useState(initial)
  return (
    <CarteContenuQuestion
      contenu={contenu}
      apercus={apercus}
      onChoisirImage={vi.fn()}
      onAction={(action) => {
        const suivant = reduireContenu(contenu, action)
        setContenu(suivant)
        onContenu(suivant)
      }}
    />
  )
}

