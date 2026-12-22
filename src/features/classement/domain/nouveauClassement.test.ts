// Règles de saisie et cas d'erreur du dossier UC10.
import { describe, expect, it } from 'vitest'
import {
  ajouterALaListe, creationPossible, lireErreurCreation, MESSAGES_CREATION, nombreDeCours, typeSelonNombre,
} from './nouveauClassement.ts'

describe('nouveau classement', () => {
  it('simple avec un quiz, cumulé avec plusieurs', () => {
    expect(typeSelonNombre(1)).toBe('SIMPLE')
    expect(typeSelonNombre(3)).toBe('CUMULE')
  })

  it('« Enregistrer » : nom rempli (espaces retirés, 150 caractères au plus) et 1 à 200 quiz cochés', () => {
    expect(creationPossible('Partiel', [1])).toBe(true)
    expect(creationPossible('   ', [1])).toBe(false)
    expect(creationPossible('Partiel', [])).toBe(false)
    expect(creationPossible(` ${'a'.repeat(150)} `, [1])).toBe(true)
    expect(creationPossible('a'.repeat(151), [1])).toBe(false)
    expect(creationPossible('Partiel', Array.from({ length: 200 }, (_, i) => i))).toBe(true)
    expect(creationPossible('Partiel', Array.from({ length: 201 }, (_, i) => i))).toBe(false)
  })

  it('nombre de cours touchés par les quiz cochés', () => {
    const cours = [
      { idCours: 1, titre: 'CM1', archive: false, quiz: [{ idQuiz: 10, titre: 'Quiz 1', archive: false }, { idQuiz: 11, titre: 'Quiz 2', archive: false }] },
      { idCours: 2, titre: 'TD3', archive: false, quiz: [{ idQuiz: 20, titre: 'Quiz 1', archive: false }] },
    ]
    expect(nombreDeCours(cours, [10, 11])).toBe(1)
    expect(nombreDeCours(cours, [10, 20])).toBe(2)
  })

  it('le classement créé rejoint la liste, triée par nom', () => {
    const liste = [{ idClassement: 1, nom: 'TD 3', nbQuiz: 1, nbCours: 1 }]
    expect(ajouterALaListe(liste, { idClassement: 2, nom: 'Révisions', nbQuiz: 2, nbCours: 1 }).map((c) => c.nom))
      .toEqual(['Révisions', 'TD 3'])
  })
})

describe('lireErreurCreation', () => {
  const erreur = (statut: number, champs?: Record<string, string>) => ({ statut, champs, request_id: 'r-1' })

  it.each([
    [404, MESSAGES_CREATION.quizIntrouvable],
    [500, MESSAGES_CREATION.echec],
    [403, MESSAGES_CREATION.nonAutorise],
  ])('%i : « %s »', (statut, message) => {
    expect(lireErreurCreation(erreur(statut))).toMatchObject({ message, requestId: 'r-1', sessionExpiree: false })
  })

  it('409 : message rattaché au champ « nom »', () => {
    expect(lireErreurCreation(erreur(409)).champs).toEqual({ nom: MESSAGES_CREATION.nomDejaUtilise })
  })

  it('400 : message général et messages par champ du back', () => {
    expect(lireErreurCreation(erreur(400, { nom: 'Nom obligatoire.' })))
      .toMatchObject({ message: MESSAGES_CREATION.requeteInvalide, champs: { nom: 'Nom obligatoire.' } })
  })

  it('422 NOM_CLASSEMENT_INVALIDE : message sous le nom', () => {
    expect(lireErreurCreation({ statut: 422, code: 'NOM_CLASSEMENT_INVALIDE', request_id: 'r' }))
      .toMatchObject({ message: MESSAGES_CREATION.nomInvalide, champs: { nom: MESSAGES_CREATION.nomInvalide } })
  })

  it('422 CLASSEMENT_SANS_QUIZ : message sous les quiz', () => {
    expect(lireErreurCreation({ statut: 422, code: 'CLASSEMENT_SANS_QUIZ', request_id: 'r' }))
      .toMatchObject({ message: MESSAGES_CREATION.sansQuiz, champs: { idQuiz: MESSAGES_CREATION.sansQuiz } })
  })

  it('401 : session expirée ; pas de réponse : message local', () => {
    expect(lireErreurCreation(erreur(401)).sessionExpiree).toBe(true)
    expect(lireErreurCreation(null)).toMatchObject({ message: MESSAGES_CREATION.pasDeReponse, requestId: null })
  })
})
