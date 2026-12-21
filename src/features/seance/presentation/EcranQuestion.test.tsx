// E8 « Question » : charte §1 et §9 (E8-1 à E8-5) ; plan UC9, D8, D9, D13, D15.
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { installerFauxDialogue } from '../../../test/fauxNavigateur.ts'
import { questionARelier, questionQcm } from '../../../test/fabriques.ts'
import type { CibleImageSeance } from '../api/imagesSeance.ts'
import type { Lien, Question, ReponseSaisie } from '../domain/question.ts'
import { saisieVide } from '../domain/question.ts'
import { EcranQuestion } from './EcranQuestion.tsx'

interface Options {
  saisie?: ReponseSaisie
  tempsRestantMs?: number
  envoiEnCours?: boolean
  onValider?: () => void
  onChangerSaisie?: (saisie: ReponseSaisie) => void
}

/** Adresse factice d'une image de la séance (QUIZZARD-148) : la cible se lit dans l'adresse. */
const adresse = (cible: CibleImageSeance) => `/image/${JSON.stringify(cible)}`

function afficher(question: Question, options: Options = {}) {
  return render(
    <EcranQuestion
      question={question}
      saisie={options.saisie ?? saisieVide(question)}
      onChangerSaisie={options.onChangerSaisie ?? (() => {})}
      tempsRestantMs={options.tempsRestantMs ?? 15_000}
      envoiEnCours={options.envoiEnCours ?? false}
      erreur={null}
      arriveeEnCours={false}
      onValider={options.onValider ?? (() => {})}
      adresseImage={adresse}
    />,
  )
}

const valider = () => screen.getByRole('button', { name: 'Valider ma réponse' })
const choix12: ReponseSaisie = { type: 'QCM', propositions: [12] }

describe('E8 : bouton Valider', () => {
  it('désactivé si la réponse est incomplète', () => {
    afficher(questionQcm())
    expect(valider()).toBeDisabled()
  })

  it('actif si la réponse est complète et qu\'il reste du temps', () => {
    afficher(questionQcm(), { saisie: choix12 })
    expect(valider()).toBeEnabled()
  })

  it('désactivé à 0 s', () => {
    afficher(questionQcm(), { saisie: choix12, tempsRestantMs: 0 })
    expect(valider()).toBeDisabled()
  })

  it('désactivé pendant l\'envoi, et la réponse n\'est plus modifiable', () => {
    afficher(questionQcm(), { saisie: choix12, envoiEnCours: true })
    expect(valider()).toBeDisabled()
    for (const option of screen.getAllByRole('radio')) expect(option).toBeDisabled()
  })

  it('un clic appelle onValider', async () => {
    const onValider = vi.fn()
    afficher(questionQcm(), { saisie: choix12, onValider })
    await userEvent.click(valider())
    expect(onValider).toHaveBeenCalledTimes(1)
  })
})

describe('E8 : affichage', () => {
  it('lettres A à D affichées pour chaque proposition', () => {
    afficher(questionQcm())
    for (const lettre of ['A', 'B', 'C', 'D']) expect(screen.getByText(lettre)).toBeInTheDocument()
  })

  it('énoncé affiché', () => {
    afficher(questionQcm())
    expect(screen.getByRole('heading', { name: questionQcm().enonce })).toBeInTheDocument()
  })

  it('nombre de secondes affiché (pas seulement la couleur)', () => {
    afficher(questionQcm(), { tempsRestantMs: 15_000 })
    expect(screen.getByRole('timer')).toHaveAccessibleName('15 secondes restantes')
    expect(screen.getByRole('timer')).toHaveTextContent('0:15')
  })

  it('image affichée sous l\'énoncé si elle existe, avec un texte alternatif et sa place réservée (QUIZZARD-148)', () => {
    afficher(questionQcm({ image: { largeur: 1200, hauteur: 800 } }))
    const image = screen.getByRole('img', { name: 'Image de la question' })
    expect(image).toHaveAttribute('src', adresse({ genre: 'QUESTION' }))
    expect(image.parentElement).toHaveStyle({ aspectRatio: '1200 / 800' })
  })

  it('image introuvable (404 hors de la question courante) : masquée', () => {
    afficher(questionQcm({ image: { largeur: 1200, hauteur: 800 } }))
    fireEvent.error(screen.getByRole('img', { name: 'Image de la question' }))
    expect(screen.queryByRole('img', { name: 'Image de la question' })).toBeNull()
  })

  it('images des propositions et des éléments à relier ; libellé vide = image seule, nommée par son texte', () => {
    const { unmount } = afficher(questionQcm({
      propositions: [
        { idProposition: 41, libelle: '', image: { largeur: 600, hauteur: 400 } },
        { idProposition: 42, libelle: 'SMTP' },
      ],
    }))
    expect(screen.getByRole('img', { name: 'Image de la réponse A' }))
      .toHaveAttribute('src', adresse({ genre: 'PROPOSITION', idProposition: 41 }))
    expect(screen.getByRole('radio', { name: /Réponse A/ })).toBeInTheDocument()
    unmount()
    afficher(questionARelier({
      elementsGauche: [{ id: 1, libelle: '', image: { largeur: 300, hauteur: 300 } }, { id: 2, libelle: 'TCP' }],
      elementsDroite: [{ id: 1, libelle: 'Couche 4' }, { id: 2, libelle: '', image: { largeur: 300, hauteur: 200 } }],
    }))
    expect(screen.getByRole('img', { name: 'Image de l\'élément 1 à gauche' }))
      .toHaveAttribute('src', adresse({ genre: 'ELEMENT', cote: 'gauche', id: 1 }))
    expect(screen.getByRole('img', { name: 'Image de l\'élément 2 à droite' }))
      .toHaveAttribute('src', adresse({ genre: 'ELEMENT', cote: 'droite', id: 2 }))
    expect(screen.getByRole('button', { name: '1. Image de l\'élément 1 à gauche' })).toBeInTheDocument()
  })

  it('« Agrandir » ouvre l\'image en grand sans choisir la réponse, et un clic revient à la question (QUIZZARD-189)', async () => {
    installerFauxDialogue()
    // Le navigateur émet « close » à la fermeture ; le faux dialogue de jsdom, pas toujours.
    vi.spyOn(HTMLDialogElement.prototype, 'close').mockImplementation(function (this: HTMLDialogElement) {
      this.removeAttribute('open')
      fireEvent(this, new Event('close'))
    })
    const onChangerSaisie = vi.fn()
    afficher(questionQcm({
      propositions: [
        { idProposition: 41, libelle: 'LDAP', image: { largeur: 600, hauteur: 400 } },
        { idProposition: 42, libelle: 'SMTP' },
      ],
    }), { onChangerSaisie })
    await userEvent.click(screen.getByRole('button', { name: 'Agrandir : Image de la réponse A' }))
    const grand = screen.getByRole('dialog', { name: 'Image de la réponse A' })
    expect(grand.querySelector('img')).toHaveAttribute('src', adresse({ genre: 'PROPOSITION', idProposition: 41 }))
    await userEvent.click(screen.getByRole('button', { name: 'Fermer l\'image' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(onChangerSaisie).not.toHaveBeenCalled()
    expect(screen.queryByRole('button', { name: 'Agrandir : Image de la réponse B' })).toBeNull()
  })

  it('aucune image si le champ est absent', () => {
    afficher(questionQcm())
    // Seule image de l'écran : le logo de l'IUT.
    expect(screen.getAllByRole('img').map((image) => image.getAttribute('alt'))).toEqual(['IUT de Montreuil'])
  })

  it('QCM sans choixMultiple : boutons radio (un seul choix)', () => {
    afficher(questionQcm())
    expect(screen.getAllByRole('radio')).toHaveLength(4)
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
  })

  it('QCM avec choixMultiple : cases à cocher', () => {
    afficher(questionQcm({ choixMultiple: true }))
    expect(screen.getAllByRole('checkbox')).toHaveLength(4)
  })
})

describe('E8 : points à relier, un élément n\'est relié qu\'une fois', () => {
  function RelierAvecEtat({ surChangement }: { surChangement: (liens: Lien[]) => void }) {
    const question = questionARelier()
    const [saisie, setSaisie] = useState<ReponseSaisie>(saisieVide(question))
    return (
      <EcranQuestion
        question={question}
        saisie={saisie}
        onChangerSaisie={(nouvelle) => {
          if (nouvelle.type === 'POINTS_A_RELIER') surChangement(nouvelle.liens)
          setSaisie(nouvelle)
        }}
        tempsRestantMs={20_000}
        envoiEnCours={false}
        erreur={null}
        arriveeEnCours={false}
        onValider={() => {}}
      />
    )
  }

  const uniques = (valeurs: number[]) => new Set(valeurs).size === valeurs.length

  it('toucher à gauche puis à droite relie ; un élément déjà relié n\'est jamais relié une seconde fois', async () => {
    const historique: Lien[][] = []
    render(<RelierAvecEtat surChangement={(liens) => historique.push(liens)} />)
    const bouton = (nom: RegExp) => screen.getByRole('button', { name: nom })

    await userEvent.click(bouton(/^1\. Haskell/))
    await userEvent.click(bouton(/^Fonctionnel/))
    expect(historique.at(-1)).toEqual([{ gauche: 1, droite: 101 }])

    // Java vers le même élément de droite : il ne peut pas être relié deux fois.
    await userEvent.click(bouton(/^2\. Java/))
    await userEvent.click(bouton(/^Fonctionnel/))

    for (const liens of historique) {
      expect(uniques(liens.map((l) => l.gauche))).toBe(true)
      expect(uniques(liens.map((l) => l.droite))).toBe(true)
    }
  })

  it('Valider s\'active quand chaque élément est relié', async () => {
    render(<RelierAvecEtat surChangement={() => {}} />)
    const bouton = (nom: RegExp) => screen.getByRole('button', { name: nom })
    expect(valider()).toBeDisabled()

    await userEvent.click(bouton(/^1\. Haskell/))
    await userEvent.click(bouton(/^Fonctionnel/))
    await userEvent.click(bouton(/^2\. Java/))
    await userEvent.click(bouton(/^Objet/))
    expect(valider()).toBeEnabled()
  })
})
