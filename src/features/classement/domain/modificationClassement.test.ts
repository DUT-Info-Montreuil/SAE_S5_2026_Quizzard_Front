// Modifier et supprimer un classement (QUIZZARD-165) : formulaire pré-rempli, quiz archivés gardés, erreurs.
import { describe, expect, it } from 'vitest'
import type { DetailClassement } from './detailClassement.ts'
import {
  aDesModifications,
  coursAvecQuizRelies,
  lireErreurModification,
  lireErreurSuppression,
  MESSAGES_MODIFICATION,
  modificationPossible,
  remplacerDansLaListe,
  retirerDeLaListe,
  valeursDe,
} from './modificationClassement.ts'
import { MESSAGES_CREATION } from './nouveauClassement.ts'

const DETAIL: DetailClassement = {
  idClassement: 1, nom: 'Semestre 5', type: 'CUMULE', nbQuiz: 2, nbCours: 2, nombreParticipants: 0, lignes: [],
  quiz: [
    { idQuiz: 10, titre: 'Quiz 1', archive: false, idCours: 1, titreCours: 'CM', nombreSeances: 1 },
    { idQuiz: 30, titre: 'Quiz archivé', archive: true, idCours: 2, titreCours: 'TD', nombreSeances: 2 },
  ],
}

describe('modificationClassement', () => {
  it('valeurs du formulaire : nom et quiz reliés', () => {
    expect(valeursDe(DETAIL)).toEqual({ nom: 'Semestre 5', coches: [10, 30] })
  })

  it('modifications : nom (espaces retirés), quiz ajoutés ou retirés, ordre indifférent', () => {
    expect(aDesModifications(DETAIL, '  Semestre 5 ', [30, 10])).toBe(false)
    expect(aDesModifications(DETAIL, 'Semestre 6', [10, 30])).toBe(true)
    expect(aDesModifications(DETAIL, 'Semestre 5', [10])).toBe(true)
    expect(aDesModifications(DETAIL, 'Semestre 5', [10, 30, 11])).toBe(true)
    expect(aDesModifications(DETAIL, 'Semestre 5', [10, 11])).toBe(true)
  })

  it('« Enregistrer » : valide et modifié ; délier tous les quiz est refusé', () => {
    expect(modificationPossible(DETAIL, 'Semestre 5', [10, 30])).toBe(false)
    expect(modificationPossible(DETAIL, 'Semestre 5', [])).toBe(false)
    expect(modificationPossible(DETAIL, '   ', [10])).toBe(false)
    expect(modificationPossible(DETAIL, 'Semestre 5', [10])).toBe(true)
  })

  it('quiz relié absent des cours lus (archivé) : ajouté à son cours, ou dans un nouveau groupe', () => {
    const cours = [{ idCours: 1, titre: 'CM', archive: false, quiz: [{ idQuiz: 10, titre: 'Quiz 1', archive: false }, { idQuiz: 11, titre: 'Quiz 2', archive: false }] }]
    expect(coursAvecQuizRelies(cours, DETAIL.quiz)).toEqual([
      ...cours,
      { idCours: 2, titre: 'TD', archive: false, quiz: [{ idQuiz: 30, titre: 'Quiz archivé', archive: true }] },
    ])
    const avecTd = [...cours, { idCours: 2, titre: 'TD', archive: false, quiz: [{ idQuiz: 20, titre: 'Quiz 1', archive: false }] }]
    expect(coursAvecQuizRelies(avecTd, DETAIL.quiz)[1]?.quiz.map((q) => q.idQuiz)).toEqual([20, 30])
    expect(cours[0]?.quiz).toHaveLength(2)
  })

  it('liste : classement modifié remplacé et retrié par nom ; classement supprimé retiré', () => {
    const liste = [{ idClassement: 1, nom: 'A', nbQuiz: 1, nbCours: 1 }, { idClassement: 2, nom: 'B', nbQuiz: 1, nbCours: 1 }]
    expect(remplacerDansLaListe(liste, { idClassement: 1, nom: 'C', nbQuiz: 2, nbCours: 1 }).map((c) => c.nom)).toEqual(['B', 'C'])
    expect(retirerDeLaListe(liste, 1)).toEqual([liste[1]])
  })

  it('erreurs de PUT : 409 sous le nom, 404 du classement, 500 générique', () => {
    expect(lireErreurModification({ statut: 409, code: 'NOM_CLASSEMENT_DEJA_UTILISE', request_id: 'r' }).champs.nom)
      .toBe(MESSAGES_CREATION.nomDejaUtilise)
    expect(lireErreurModification({ statut: 404, code: 'CLASSEMENT_INTROUVABLE', request_id: 'r' }).message)
      .toBe(MESSAGES_MODIFICATION.classementIntrouvable)
    expect(lireErreurModification({ statut: 404, code: 'QUIZ_INTROUVABLE', request_id: 'r' }).message)
      .toBe(MESSAGES_CREATION.quizIntrouvable)
    expect(lireErreurModification({ statut: 500, request_id: 'r' }).message).toBe(MESSAGES_MODIFICATION.echecModification)
    expect(lireErreurModification({ statut: 401, request_id: 'r' }).sessionExpiree).toBe(true)
  })

  it('erreurs de DELETE', () => {
    expect(lireErreurSuppression({ statut: 404, request_id: 'r' }).message).toBe(MESSAGES_MODIFICATION.classementIntrouvable)
    expect(lireErreurSuppression({ statut: 403, request_id: 'r' }).message).toBe(MESSAGES_CREATION.nonAutorise)
    expect(lireErreurSuppression({ statut: 500, request_id: 'r-5' })).toMatchObject({
      message: MESSAGES_MODIFICATION.echecSuppression, requestId: 'r-5',
    })
    expect(lireErreurSuppression(null).message).toBe(MESSAGES_CREATION.pasDeReponse)
  })
})
