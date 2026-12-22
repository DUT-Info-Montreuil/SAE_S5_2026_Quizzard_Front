// E4 « Mes classements » (UC10, maquette E4) : liste, détail (QUIZZARD-164), « Nouveau classement », création,
// modification et suppression (QUIZZARD-165), erreurs. Faux back.
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { ErreurHttp } from '../../../shared/http/ErreurHttp.ts'
import { installerFauxDialogue } from '../../../test/fauxNavigateur.ts'
import { MESSAGES_LISTE } from '../application/useMesClassements.ts'
import type { ApiMesClassements } from '../application/useMesClassements.ts'
import type { DetailClassement } from '../domain/detailClassement.ts'
import { MESSAGES_MODIFICATION } from '../domain/modificationClassement.ts'
import type { ClassementListe } from '../domain/nouveauClassement.ts'
import { MESSAGES_CREATION, typeSelonNombre } from '../domain/nouveauClassement.ts'
import { EcranMesClassements } from './EcranMesClassements.tsx'

const COURS = [
  {
    idCours: 1, titre: 'CM 1 Programmation avancée', archive: false,
    quiz: [{ idQuiz: 10, titre: 'Quiz 1', archive: false }, { idQuiz: 11, titre: 'Quiz 2', archive: false }],
  },
  { idCours: 2, titre: 'TD 3 Structures de données', archive: false, quiz: [{ idQuiz: 20, titre: 'Quiz 1', archive: false }] },
]

/**
 * Détail renvoyé par le faux back : deux quiz de deux cours, dont un archivé absent des cours lus (`COURS`), ex aequo au
 * rang 2.
 */
function detailDe(idClassement: number, nom: string): DetailClassement {
  return {
    idClassement, nom, type: 'CUMULE', nbQuiz: 2, nbCours: 2, nombreParticipants: 3,
    quiz: [
      { idQuiz: 10, titre: 'Quiz 1', archive: false, idCours: 1, titreCours: 'CM 1 Programmation avancée', nombreSeances: 2 },
      { idQuiz: 30, titre: 'Quiz archivé', archive: true, idCours: 2, titreCours: 'TD 3 Structures de données', nombreSeances: 1 },
    ],
    lignes: [
      { rang: 1, pseudonyme: 'Lili', scoreTotal: 2400, nombreSeances: 3 },
      { rang: 2, pseudonyme: 'Max', scoreTotal: 1800, nombreSeances: 2 },
      { rang: 2, pseudonyme: 'Noé', scoreTotal: 1800, nombreSeances: 3 },
    ],
  }
}

function afficher({ liste = [], api = {} }: {
  liste?: ClassementListe[]
  api?: Partial<ApiMesClassements>
} = {}) {
  const fausseApi: ApiMesClassements = {
    listerMesClassements: vi.fn(async () => liste),
    creerClassement: vi.fn(async (nom: string, idQuiz: readonly number[]) =>
      ({ idClassement: 9, nom, type: typeSelonNombre(idQuiz.length), nbQuiz: idQuiz.length, nbCours: 2 })),
    consulterClassement: vi.fn(async (id: number) =>
      detailDe(id, liste.find((c) => c.idClassement === id)?.nom ?? 'Semestre 5')),
    modifierClassement: vi.fn(async (id: number, nom: string, idQuiz: readonly number[]) => ({
      ...detailDe(id, nom),
      type: typeSelonNombre(idQuiz.length),
      nbQuiz: idQuiz.length,
      nbCours: 1,
      lignes: [{ rang: 1, pseudonyme: 'Max', scoreTotal: 900, nombreSeances: 1 }],
    })),
    supprimerClassement: vi.fn(async () => {}),
    listerQuizReliables: vi.fn(async () => COURS),
    ...api,
  }
  const onNonConnecte = vi.fn()
  render(
    <MemoryRouter>
      <EcranMesClassements api={fausseApi} onNonConnecte={onNonConnecte} />
    </MemoryRouter>,
  )
  return { api: fausseApi, charger: fausseApi.listerQuizReliables, onNonConnecte }
}

beforeAll(installerFauxDialogue)

describe('E4 « Mes classements »', () => {
  it('liste vide : « Aucun classement pour l\'instant. » ; quiz lus seulement à « Nouveau classement »', async () => {
    const { charger } = afficher()
    expect(await screen.findByText('Aucun classement pour l\'instant.')).toBeVisible()
    expect(charger).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: /Nouveau classement/ }))
    expect(await screen.findByRole('group', { name: 'CM 1 Programmation avancée' })).toBeVisible()
    expect(charger).toHaveBeenCalledOnce()
  })

  it('liste : nom, nombre de quiz et de cours ; sélection', async () => {
    afficher({ liste: [{ idClassement: 1, nom: 'Semestre 5', nbQuiz: 3, nbCours: 2 }] })
    const element = await screen.findByRole('button', { name: /Semestre 5/ })
    expect(element).toHaveTextContent('3 quiz · 2 cours')
    await userEvent.click(element)
    expect(element).toHaveAttribute('aria-current', 'true')
    expect(screen.getByRole('heading', { level: 1, name: 'Semestre 5' })).toBeVisible()
  })

  it('détail : formulaire pré-rempli, quiz archivé coché, lien vers les résultats (E10Bis)', async () => {
    const { api } = afficher({ liste: [{ idClassement: 1, nom: 'Semestre 5', nbQuiz: 2, nbCours: 2 }] })
    await userEvent.click(await screen.findByRole('button', { name: /Semestre 5/ }))
    expect(api.consulterClassement).toHaveBeenCalledWith(1, expect.any(AbortSignal))
    expect(await screen.findByRole('link', { name: 'Voir les résultats' })).toHaveAttribute('href', '/classements/1/resultats')
    // Le classement total est sur E10Bis (QUIZZARD-223).
    expect(screen.queryByRole('table')).toBeNull()
    expect(screen.getByText('2 quiz · 2 cours · 3 participants')).toBeVisible()

    const formulaire = screen.getByRole('form', { name: 'Modifier le classement' })
    expect(within(formulaire).getByLabelText('Nom du classement')).toHaveValue('Semestre 5')
    const cm = await within(formulaire).findByRole('group', { name: 'CM 1 Programmation avancée' })
    expect(within(cm).getByRole('checkbox', { name: /^Quiz 1/ })).toBeChecked()
    expect(within(cm).getByRole('checkbox', { name: /^Quiz 1/ })).toHaveAccessibleName(/2 séances closes/)
    expect(within(cm).getByRole('checkbox', { name: 'Quiz 2' })).not.toBeChecked()
    const td = within(formulaire).getByRole('group', { name: 'TD 3 Structures de données' })
    expect(within(td).getByRole('checkbox', { name: 'Quiz 1' })).not.toBeChecked()
    expect(within(td).getByRole('checkbox', { name: /Quiz archivé/ })).toBeChecked()
    expect(within(td).getByText('(archivé)')).toBeVisible()
    expect(screen.getByText('Les scores des 2 quiz cochés sont additionnés pour 3 participants.')).toBeVisible()
    expect(within(formulaire).getByRole('button', { name: 'Enregistrer' })).toBeDisabled()
    expect(screen.getByText('Aucune modification à enregistrer.')).toBeVisible()

    // Sélection modifiée : le nombre de participants n'est plus connu avant l'enregistrement.
    await userEvent.click(within(cm).getByRole('checkbox', { name: 'Quiz 2' }))
    expect(screen.getByText('Les scores des 3 quiz cochés sont additionnés (2 cours).')).toBeVisible()
  })

  it('détail sans séance close : pas d\'erreur', async () => {
    afficher({
      liste: [{ idClassement: 1, nom: 'Partiel', nbQuiz: 1, nbCours: 1 }],
      api: {
        consulterClassement: async (id) => {
          const detail = detailDe(id, 'Partiel')
          return { ...detail, type: 'SIMPLE', nbQuiz: 1, nbCours: 1, nombreParticipants: 0, quiz: detail.quiz.slice(0, 1), lignes: [] }
        },
      },
    })
    await userEvent.click(await screen.findByRole('button', { name: /Partiel/ }))
    expect(await screen.findByText('Classement simple : le score du quiz coché.')).toBeVisible()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('détail en 404 : message du back et « Réessayer »', async () => {
    let essai = 0
    afficher({
      liste: [{ idClassement: 1, nom: 'Partiel', nbQuiz: 1, nbCours: 1 }],
      api: {
        consulterClassement: async (id) => {
          essai++
          if (essai === 1) throw new ErreurHttp(404, { error: 'Classement introuvable.', request_id: 'r-4', code: 'CLASSEMENT_INTROUVABLE' })
          return detailDe(id, 'Partiel')
        },
      },
    })
    await userEvent.click(await screen.findByRole('button', { name: /Partiel/ }))
    const alerte = await screen.findByRole('alert')
    expect(alerte).toHaveTextContent('Classement introuvable.')
    expect(alerte).toHaveTextContent('r-4')
    await userEvent.click(within(alerte).getByRole('button', { name: 'Réessayer' }))
    expect(await screen.findByRole('form', { name: 'Modifier le classement' })).toBeVisible()
  })

  it('détail en 500 : message générique ; 401 : retour à la connexion', async () => {
    const { onNonConnecte } = afficher({
      liste: [{ idClassement: 1, nom: 'Partiel', nbQuiz: 1, nbCours: 1 }, { idClassement: 2, nom: 'TD', nbQuiz: 1, nbCours: 1 }],
      api: {
        consulterClassement: async (id) => {
          throw new ErreurHttp(id === 1 ? 500 : 401, { error: 'Erreur interne.', request_id: 'r' })
        },
      },
    })
    await userEvent.click(await screen.findByRole('button', { name: /Partiel/ }))
    expect(await screen.findByRole('alert')).toHaveTextContent(MESSAGES_LISTE.detail)
    await userEvent.click(screen.getByRole('button', { name: /TD/ }))
    await waitFor(() => expect(onNonConnecte).toHaveBeenCalledOnce())
  })

  it('modifie : renommer, relier et délier des quiz → PUT, liste et classement recalculés', async () => {
    const { api } = afficher({
      liste: [{ idClassement: 1, nom: 'Semestre 5', nbQuiz: 2, nbCours: 2 }, { idClassement: 2, nom: 'TD 3', nbQuiz: 1, nbCours: 1 }],
    })
    await userEvent.click(await screen.findByRole('button', { name: /Semestre 5/ }))
    const formulaire = await screen.findByRole('form', { name: 'Modifier le classement' })
    const nom = within(formulaire).getByLabelText('Nom du classement')
    await userEvent.clear(nom)
    await userEvent.type(nom, 'Algo S5')
    await userEvent.click(await within(formulaire).findByRole('checkbox', { name: 'Quiz 2' }))
    await userEvent.click(within(formulaire).getByRole('checkbox', { name: /Quiz archivé/ }))
    await userEvent.click(within(formulaire).getByRole('button', { name: 'Enregistrer' }))

    expect(api.modifierClassement).toHaveBeenCalledWith(1, 'Algo S5', [10, 11], expect.any(AbortSignal))
    expect(await screen.findByText('Classement « Algo S5 » enregistré.')).toBeVisible()
    expect(screen.getByRole('heading', { level: 1, name: 'Algo S5' })).toBeVisible()
    const noms = within(screen.getByRole('navigation')).getAllByRole('button', { name: /quiz ·/ }).map((b) => b.textContent)
    expect(noms).toEqual(['Algo S52 quiz · 1 cours', 'TD 31 quiz · 1 cours'])
    expect(within(formulaire).getByRole('button', { name: 'Enregistrer' })).toBeDisabled()
  })

  it('modifie : délier tous les quiz est refusé ; 409 sous le nom', async () => {
    const { api } = afficher({
      liste: [{ idClassement: 1, nom: 'Semestre 5', nbQuiz: 2, nbCours: 2 }],
      api: {
        modifierClassement: vi.fn(async () => {
          throw new ErreurHttp(409, { error: 'x', request_id: 'r', code: 'NOM_CLASSEMENT_DEJA_UTILISE' })
        }),
      },
    })
    await userEvent.click(await screen.findByRole('button', { name: /Semestre 5/ }))
    const formulaire = await screen.findByRole('form', { name: 'Modifier le classement' })
    const enregistrer = within(formulaire).getByRole('button', { name: 'Enregistrer' })
    const cm = await within(formulaire).findByRole('group', { name: 'CM 1 Programmation avancée' })
    await userEvent.click(within(cm).getByRole('checkbox', { name: /^Quiz 1/ }))
    await userEvent.click(within(formulaire).getByRole('checkbox', { name: /Quiz archivé/ }))
    expect(enregistrer).toBeDisabled()
    expect(screen.getByText('Cochez au moins un quiz.')).toBeVisible()

    await userEvent.click(within(cm).getByRole('checkbox', { name: /^Quiz 1/ }))
    await userEvent.clear(within(formulaire).getByLabelText('Nom du classement'))
    await userEvent.type(within(formulaire).getByLabelText('Nom du classement'), 'TD 3')
    await userEvent.click(enregistrer)
    expect(api.modifierClassement).toHaveBeenCalledWith(1, 'TD 3', [10], expect.any(AbortSignal))
    expect(await screen.findByText(MESSAGES_CREATION.nomDejaUtilise)).toBeVisible()
    expect(within(formulaire).getByLabelText('Nom du classement')).toHaveValue('TD 3')
  })

  it('supprime après confirmation : DELETE, retiré de la liste ; « Annuler » ne supprime rien', async () => {
    const { api } = afficher({
      liste: [{ idClassement: 1, nom: 'Semestre 5', nbQuiz: 2, nbCours: 2 }, { idClassement: 2, nom: 'TD 3', nbQuiz: 1, nbCours: 1 }],
    })
    await userEvent.click(await screen.findByRole('button', { name: /Semestre 5/ }))
    await userEvent.click(await screen.findByRole('button', { name: 'Supprimer le classement' }))
    let dialogue = screen.getByRole('dialog', { name: 'Supprimer ce classement ?' })
    expect(dialogue).toHaveAccessibleDescription(/pages insérées dans vos cours/)
    expect(within(dialogue).getByRole('button', { name: 'Annuler' })).toHaveFocus()
    await userEvent.click(within(dialogue).getByRole('button', { name: 'Annuler' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(api.supprimerClassement).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('button', { name: 'Supprimer le classement' }))
    dialogue = screen.getByRole('dialog', { name: 'Supprimer ce classement ?' })
    await userEvent.click(within(dialogue).getByRole('button', { name: 'Supprimer' }))
    expect(api.supprimerClassement).toHaveBeenCalledWith(1, expect.any(AbortSignal))
    expect(await screen.findByText('Classement « Semestre 5 » supprimé.')).toBeVisible()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByRole('button', { name: /Semestre 5/ })).toBeNull()
    expect(screen.getByText('Choisissez un classement ou créez-en un.')).toBeVisible()
  })

  it('suppression en échec : message et référence dans la confirmation, classement gardé', async () => {
    afficher({
      liste: [{ idClassement: 1, nom: 'Semestre 5', nbQuiz: 2, nbCours: 2 }],
      api: { supprimerClassement: async () => { throw new ErreurHttp(500, { error: 'Erreur interne.', request_id: 'r-7' }) } },
    })
    await userEvent.click(await screen.findByRole('button', { name: /Semestre 5/ }))
    await userEvent.click(await screen.findByRole('button', { name: 'Supprimer le classement' }))
    const dialogue = screen.getByRole('dialog')
    await userEvent.click(within(dialogue).getByRole('button', { name: 'Supprimer' }))
    const alerte = await within(dialogue).findByRole('alert')
    expect(alerte).toHaveTextContent(MESSAGES_MODIFICATION.echecSuppression)
    expect(alerte).toHaveTextContent('r-7')
    expect(within(screen.getByRole('navigation')).getByRole('button', { name: /Semestre 5/ })).toBeVisible()
  })

  it('crée un classement cumulé : bandeau, envoi, ajout à la liste et sélection', async () => {
    const { api } = afficher({ liste: [{ idClassement: 1, nom: 'TD 3', nbQuiz: 1, nbCours: 1 }] })
    await userEvent.click(await screen.findByRole('button', { name: /Nouveau classement/ }))
    const enregistrer = screen.getByRole('button', { name: 'Enregistrer' })
    expect(enregistrer).toBeDisabled()

    await userEvent.type(screen.getByLabelText('Nom du classement'), '  Semestre 5  ')
    expect(enregistrer).toBeDisabled()
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Quiz 2' }))
    expect(screen.getByText('Classement simple : le score du quiz coché.')).toBeVisible()
    const td = screen.getByRole('group', { name: 'TD 3 Structures de données' })
    await userEvent.click(within(td).getByRole('checkbox', { name: 'Quiz 1' }))
    expect(screen.getByText('Les scores des 2 quiz cochés sont additionnés (2 cours).')).toBeVisible()

    await userEvent.click(enregistrer)
    expect(api.creerClassement).toHaveBeenCalledWith('Semestre 5', [11, 20], expect.any(AbortSignal))
    expect(await screen.findByText('Classement « Semestre 5 » créé.')).toBeVisible()
    const noms = within(screen.getByRole('navigation')).getAllByRole('button', { name: /quiz ·/ }).map((b) => b.textContent)
    expect(noms[0]).toContain('Semestre 5')
    expect(screen.getByRole('button', { name: /Semestre 5/ })).toHaveAttribute('aria-current', 'true')
    expect(api.consulterClassement).toHaveBeenCalledWith(9, expect.any(AbortSignal))
    expect(await screen.findByRole('form', { name: 'Modifier le classement' })).toBeVisible()
  })

  it('quiz et cours archivés proposés et marqués « (archivé) », reliables (QUIZZARD-168)', async () => {
    const { api } = afficher({
      api: {
        listerQuizReliables: async () => [
          { idCours: 1, titre: 'CM 1', archive: false, quiz: [{ idQuiz: 10, titre: 'Quiz 1', archive: true }, { idQuiz: 11, titre: 'Quiz 2', archive: false }] },
          { idCours: 5, titre: 'Ancien cours', archive: true, quiz: [{ idQuiz: 50, titre: 'Quiz A', archive: false, nombreParticipants: 32 }] },
        ],
      },
    })
    await userEvent.click(await screen.findByRole('button', { name: /Nouveau classement/ }))
    expect(await screen.findByRole('checkbox', { name: 'Quiz 1 (archivé)' })).toBeEnabled()
    expect(screen.getByRole('checkbox', { name: 'Quiz 2' })).toBeEnabled()
    const ancien = screen.getByRole('group', { name: 'Ancien cours (archivé)' })
    await userEvent.click(within(ancien).getByRole('checkbox', { name: /^Quiz A ?32 participants$/ }))
    await userEvent.type(screen.getByLabelText('Nom du classement'), 'Historique')
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    expect(api.creerClassement).toHaveBeenCalledWith('Historique', [50], expect.any(AbortSignal))
  })

  it('409 : message sous le nom, formulaire conservé', async () => {
    afficher({
      api: {
        creerClassement: async () => {
          throw new ErreurHttp(409, { error: 'x', request_id: 'r', code: 'NOM_CLASSEMENT_DEJA_UTILISE' })
        },
      },
    })
    await userEvent.click(await screen.findByRole('button', { name: /Nouveau classement/ }))
    await userEvent.type(screen.getByLabelText('Nom du classement'), 'Partiel')
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Quiz 2' }))
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    expect(await screen.findByText(MESSAGES_CREATION.nomDejaUtilise)).toBeVisible()
    expect(screen.getByLabelText('Nom du classement')).toHaveValue('Partiel')
    expect(screen.getByLabelText('Nom du classement')).toHaveAccessibleDescription(MESSAGES_CREATION.nomDejaUtilise)
  })

  it('409 : message et bandeau disparaissent dès que le nom change (QUIZZARD-170)', async () => {
    afficher({
      liste: [{ idClassement: 1, nom: 'Semestre 5', nbQuiz: 2, nbCours: 2 }],
      api: {
        modifierClassement: async () => {
          throw new ErreurHttp(409, { error: 'x', request_id: 'r', code: 'NOM_CLASSEMENT_DEJA_UTILISE' })
        },
      },
    })
    await userEvent.click(await screen.findByRole('button', { name: /Semestre 5/ }))
    const nom = await screen.findByLabelText('Nom du classement')
    await userEvent.type(nom, ' bis')
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    expect(await screen.findByText(MESSAGES_CREATION.nomDejaUtilise)).toBeVisible()
    await userEvent.type(nom, 'x')
    expect(screen.queryByText(MESSAGES_CREATION.nomDejaUtilise)).toBeNull()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it.each(['création', 'modification'])('404 QUIZ_INTROUVABLE à la %s : liste relue, quiz disparu retiré, nom gardé (QUIZZARD-167)', async (cas) => {
    let refuse = false
    const refuser = async () => {
      refuse = true
      throw new ErreurHttp(404, { error: 'x', request_id: 'r-9', code: 'QUIZ_INTROUVABLE' })
    }
    const { charger } = afficher({
      liste: [{ idClassement: 1, nom: 'Semestre 5', nbQuiz: 2, nbCours: 2 }],
      api: {
        creerClassement: refuser,
        modifierClassement: refuser,
        listerQuizReliables: vi.fn(async () => refuse ? [{ ...COURS[0], quiz: COURS[0].quiz.slice(1) }, COURS[1]] : COURS),
      },
    })
    await userEvent.click(await screen.findByRole('button', { name: cas === 'création' ? /Nouveau classement/ : /Semestre 5/ }))
    const nom = await screen.findByLabelText('Nom du classement')
    await userEvent.type(nom, 'Partiel')
    const saisi = (nom as HTMLInputElement).value
    const cm = () => within(screen.getByRole('group', { name: 'CM 1 Programmation avancée' }))
    await screen.findByRole('group', { name: 'CM 1 Programmation avancée' })
    if (cas === 'création') await userEvent.click(cm().getByRole('checkbox', { name: 'Quiz 1' }))
    await userEvent.click(cm().getByRole('checkbox', { name: 'Quiz 2' }))
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(MESSAGES_CREATION.quizIntrouvable)
    await waitFor(() => expect(cm().queryByRole('checkbox', { name: /^Quiz 1/ })).toBeNull())
    expect(charger).toHaveBeenCalledTimes(2)
    expect(cm().getByRole('checkbox', { name: 'Quiz 2' })).toBeChecked()
    expect(nom).toHaveValue(saisi)
    expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeEnabled()
  })

  it('404 QUIZ_INTROUVABLE : alerte avec la référence', async () => {
    afficher({
      api: { creerClassement: async () => { throw new ErreurHttp(404, { error: 'x', request_id: 'r-9', code: 'QUIZ_INTROUVABLE' }) } },
    })
    await userEvent.click(await screen.findByRole('button', { name: /Nouveau classement/ }))
    await userEvent.type(screen.getByLabelText('Nom du classement'), 'Partiel')
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Quiz 2' }))
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    const alerte = await screen.findByRole('alert')
    expect(alerte).toHaveTextContent(MESSAGES_CREATION.quizIntrouvable)
    expect(alerte).toHaveTextContent('r-9')
  })

  it('aucun quiz dans les cours : message ; lecture en échec : « Réessayer »', async () => {
    let essai = 0
    afficher({
      api: {
        listerQuizReliables: async () => {
          essai++
          if (essai === 1) throw new ErreurHttp(500, { error: 'Panne.', request_id: 'r' })
          return []
        },
      },
    })
    await userEvent.click(await screen.findByRole('button', { name: /Nouveau classement/ }))
    await userEvent.click(within(await screen.findByRole('alert')).getByRole('button', { name: 'Réessayer' }))
    expect(await screen.findByText(/Aucun quiz dans vos cours/)).toBeVisible()
  })

  it('401 à la lecture de la liste : retour à la connexion', async () => {
    const { onNonConnecte } = afficher({
      api: { listerMesClassements: async () => { throw new ErreurHttp(401, { error: 'x', request_id: 'r' }) } },
    })
    await waitFor(() => expect(onNonConnecte).toHaveBeenCalledOnce())
  })
})
