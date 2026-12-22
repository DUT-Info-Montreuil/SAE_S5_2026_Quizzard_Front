// E9 « Résultat et classement » : charte §1, §9 (E9-1 à E9-4) et §10 (rang de l'étudiant seul) ; UC9, cas d'erreur.
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { lireErreurEnvoi } from '../domain/erreursReponse.ts'
import type { RangConnu, ResultatQuestion } from '../domain/question.ts'
import { EcranResultat } from './EcranResultat.tsx'
import type { EcranE9 } from './EcranResultat.tsx'

function afficher(ecran: EcranE9, onRejoindre = () => {}, rang: RangConnu | null = null) {
  return render(<EcranResultat ecran={ecran} rang={rang} onRejoindre={onRejoindre} onRecharger={() => {}} />)
}

const resultat: ResultatQuestion = { points: 875, scoreTotal: 1200, rang: 3, nombreParticipants: 24, evolution: 2 }
const ATTENTE_E9_4 = /prochaine question/i

describe('E9 : chaque état', () => {
  it('CONFIRMEE : « Réponse enregistrée » puis attente', () => {
    afficher({ nom: 'CONFIRMEE', idQuestion: 1 })
    expect(screen.getByText('Réponse enregistrée')).toBeInTheDocument()
    expect(screen.getByText(ATTENTE_E9_4)).toBeInTheDocument()
  })

  it('TEMPS_ECOULE : confirmation à l\'expiration du temps, sans « Réponse enregistrée »', () => {
    afficher({ nom: 'TEMPS_ECOULE', idQuestion: 1 })
    expect(screen.getByText(/temps écoulé/i)).toBeInTheDocument()
    expect(screen.queryByText('Réponse enregistrée')).not.toBeInTheDocument()
  })

  it.each([
    ['QUESTION_CLOSE', 'Cette session est terminée.'],
    ['HORS_DELAI', 'Temps écoulé : réponse non prise en compte.'],
    ['DEJA_REPONDU', 'Tu as déjà répondu.'],
  ])('REFUSEE %s : message exact de l\'UC9', (code, message) => {
    afficher({ nom: 'REFUSEE', idQuestion: 1, erreur: lireErreurEnvoi({ statut: 409, code, error: null }, true) })
    expect(screen.getByRole('alert')).toHaveTextContent(message)
  })

  it('SESSION_EXPIREE : message exact et bouton « Rejoindre » vers E7, sans attente', async () => {
    const onRejoindre = vi.fn()
    afficher(
      { nom: 'SESSION_EXPIREE', erreur: lireErreurEnvoi({ statut: 401, code: 'JETON_INVALIDE', error: null }, true) },
      onRejoindre,
    )
    expect(screen.getByRole('alert')).toHaveTextContent('Ta session a expiré, rejoins le quiz à nouveau.')
    expect(screen.queryByText(ATTENTE_E9_4)).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Rejoindre' }))
    expect(onRejoindre).toHaveBeenCalledTimes(1)
  })

  it('ATTENTE : lancement du quiz, ou prochaine question une fois le quiz commencé (QUIZZARD-179)', () => {
    afficher({ nom: 'ATTENTE' })
    expect(screen.getByRole('status')).toHaveTextContent('En attente du lancement du quiz…')
    cleanup()
    render(<EcranResultat ecran={{ nom: 'ATTENTE' }} commence onRejoindre={() => {}} onRecharger={() => {}} />)
    expect(screen.getByRole('status')).toHaveTextContent('En attente de la prochaine question…')
  })

  it('SEANCE_CLOSE : plus d\'attente de question', () => {
    afficher({ nom: 'SEANCE_CLOSE' })
    expect(screen.queryByText(ATTENTE_E9_4)).not.toBeInTheDocument()
  })

  it('RESULTAT : points de la question, score total, rang sur le nombre de participants', () => {
    afficher({ nom: 'RESULTAT', resultat })
    expect(screen.getByText(/\+\s?875/)).toBeInTheDocument()
    expect(screen.getByText(/Score total : 1\s?200 pts/)).toBeInTheDocument()
    expect(screen.getByText('3')).toBeInTheDocument()
    expect(screen.getByText(/\/ 24/)).toBeInTheDocument()
  })
})

describe('E9 : évolution du rang, toujours doublée d\'un symbole', () => {
  it.each([
    [2, 'hausse', /2 places gagnées/],
    [-1, 'baisse', /1 place perdue/],
    [0, 'egalite', /inchangé/i],
  ])('évolution %i : symbole %s et texte', (evolution, symbole, texte) => {
    afficher({ nom: 'RESULTAT', resultat: { ...resultat, evolution } })
    const evolutionLue = screen.getByText(texte).closest('.carte-rang-evolution')!
    expect(evolutionLue).toHaveAttribute('data-sens', symbole)
    expect(evolutionLue.querySelector('svg')).not.toBeNull()
  })
})

describe('E9 : jamais le classement complet', () => {
  it('seul le rang de l\'étudiant est affiché, même si le message contient d\'autres participants', () => {
    const avecClassement = {
      ...resultat,
      classement: [{ pseudonyme: 'Zébulon', rang: 1 }, { pseudonyme: 'Pollux', rang: 2 }],
    } as ResultatQuestion
    afficher({ nom: 'RESULTAT', resultat: avecClassement })
    expect(screen.queryByText(/Zébulon|Pollux/)).not.toBeInTheDocument()
    expect(screen.queryAllByRole('listitem')).toHaveLength(0)
  })
})

describe('E9 : dernier rang connu (UC12)', () => {
  const rang: RangConnu = { position: 2, rang: 5, nombreParticipants: 24, evolution: -1, points: 300, scoreTotal: 900 }
  const RANG_A_VENIR = 'Ton rang s\'affichera après la première question.'

  it('aucune question close : message du dossier UC12 à la place du rang', () => {
    afficher({ nom: 'ATTENTE' }, () => {}, { ...rang, rang: null })
    expect(screen.getByText(RANG_A_VENIR)).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('En attente du lancement du quiz…')
    expect(screen.queryByText('Ton rang')).not.toBeInTheDocument()
  })

  it('en attente de la question suivante : le dernier rang reste affiché', () => {
    afficher({ nom: 'CONFIRMEE', idQuestion: 3 }, () => {}, rang)
    expect(screen.getByText('5')).toBeInTheDocument()
    expect(screen.getByText(/\/ 24/)).toBeInTheDocument()
    expect(screen.getByText(/1 place perdue/)).toBeInTheDocument()
  })

  it('séance close : « Le quiz est terminé. » et le dernier rang reçu est gardé', () => {
    afficher({ nom: 'SEANCE_CLOSE' }, () => {}, rang)
    expect(screen.getByText('Le quiz est terminé.')).toBeInTheDocument()
    expect(screen.getByText('5')).toBeInTheDocument()
    expect(screen.queryByText(RANG_A_VENIR)).not.toBeInTheDocument()
  })

  it('session expirée : aucun rang', () => {
    afficher(
      { nom: 'SESSION_EXPIREE', erreur: lireErreurEnvoi({ statut: 401, code: 'JETON_INVALIDE', error: null }, true) },
      () => {},
      rang,
    )
    expect(screen.queryByText('Ton rang')).not.toBeInTheDocument()
  })

  it('jamais le pseudonyme ni le score des autres : seule la carte de l\'étudiant', () => {
    const { container } = afficher({ nom: 'CONFIRMEE', idQuestion: 3 }, () => {}, rang)
    expect(container.querySelectorAll('.carte-rang')).toHaveLength(1)
  })
})

describe('E9 : score total et rang dès la validation (QUIZZARD-84)', () => {
  const rang: RangConnu = { position: 2, rang: 5, nombreParticipants: 24, evolution: -1, points: 300, scoreTotal: 1900 }

  it('réponse enregistrée : score total et rang de la dernière question close, sans attendre la clôture', () => {
    afficher({ nom: 'CONFIRMEE', idQuestion: 3 }, () => {}, rang)
    expect(screen.getByText('Réponse enregistrée')).toBeInTheDocument()
    expect(screen.getByText(/^Score total : 1\s900 pts$/)).toBeInTheDocument()
    expect(screen.getByText('5')).toBeInTheDocument()
    // Jamais les points de la question encore ouverte : ils diraient si la réponse est juste.
    expect(screen.queryByText(/^\+/)).not.toBeInTheDocument()
  })

  it('temps écoulé et attente : score total affiché aussi', () => {
    afficher({ nom: 'TEMPS_ECOULE', idQuestion: 3 }, () => {}, rang)
    expect(screen.getByText(/^Score total :/)).toBeInTheDocument()
  })

  it('aucune question close : ni score total ni rang', () => {
    afficher({ nom: 'CONFIRMEE', idQuestion: 3 }, () => {}, { ...rang, rang: null })
    expect(screen.queryByText(/^Score total :/)).not.toBeInTheDocument()
  })

  it('rang relu par l\'état, sans évolution : l\'évolution n\'est pas affichée', () => {
    const { container } = afficher({ nom: 'CONFIRMEE', idQuestion: 3 }, () => {}, { ...rang, evolution: null })
    expect(screen.getByText('5')).toBeInTheDocument()
    expect(container.querySelector('.carte-rang-evolution')).toBeNull()
  })

  it('résultat d\'une question : une seule ligne « Score total », celle de la carte du résultat', () => {
    afficher({ nom: 'RESULTAT', resultat }, () => {}, rang)
    expect(screen.getAllByText(/^Score total :/)).toHaveLength(1)
  })
})


describe('E9 : bonne réponse composée d\'une image (QUIZZARD-157)', () => {
  const image = { largeur: 600, hauteur: 400 }

  it('proposition image seule : miniature affichée sur la route publique de la séance, aucune ligne vide', () => {
    render(
      <EcranResultat
        ecran={{ nom: 'RESULTAT', resultat: { ...resultat, bonneReponse: [''] } }}
        bonneReponse={[{ genre: 'PROPOSITION', proposition: { idProposition: 12, libelle: '', image }, lettre: 'B' }]}
        adresseImage={(cible) => `/images/${cible.genre === 'PROPOSITION' ? cible.idProposition : 0}`}
        onRejoindre={() => {}}
        onRecharger={() => {}}
      />,
    )
    const miniature = screen.getByRole('img', { name: 'Image de la réponse B' })
    expect(miniature).toHaveAttribute('src', '/images/12')
    const items = screen.getAllByRole('listitem')
    expect(items).toHaveLength(1)
  })

  it('paire avec un élément image seule : miniature et texte de l\'autre élément', () => {
    render(
      <EcranResultat
        ecran={{ nom: 'RESULTAT', resultat }}
        bonneReponse={[{
          genre: 'PAIRE', gauche: { id: 1, libelle: '', image }, droite: { id: 101, libelle: 'Fonctionnel' },
          rangGauche: 1, rangDroite: 1,
        }]}
        adresseImage={() => '/images/1'}
        onRejoindre={() => {}}
        onRecharger={() => {}}
      />,
    )
    expect(screen.getByRole('img', { name: 'Image de l\'élément 1 à gauche' })).toBeInTheDocument()
    expect(screen.getByRole('listitem')).toHaveTextContent('Fonctionnel')
  })

  it('sans bonne réponse calculée : texte du résultat, sans libellé vide', () => {
    afficher({ nom: 'RESULTAT', resultat: { ...resultat, bonneReponse: ['', 'Table de hachage'] } })
    const items = screen.getAllByRole('listitem')
    expect(items).toHaveLength(1)
    expect(items[0]).toHaveTextContent('Table de hachage')
  })
})
