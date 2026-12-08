import { describe, expect, it } from 'vitest'
import { contenuDepuisServeur, MANQUE_BONNE_REPONSE } from '../domain/contenuQuestion.ts'
import type { ContenuEnregistre } from '../domain/contenuQuestion.ts'
import {
  brouillonModifie, completudeAffichee, estModifiee, ETAT_CONTENUS_INITIAL, quizPret, reduireContenus,
} from './etatContenus.ts'
import type { ActionContenus, EntreeContenu, EtatContenus } from './etatContenus.ts'

const enregistre = (idQuestion: number, surcharge: Partial<ContenuEnregistre> = {}): ContenuEnregistre => ({
  idQuestion,
  idQuestionRemplacee: null,
  verrouillee: false,
  contenu: contenuDepuisServeur({
    type: 'QCM',
    enonce: `Question ${idQuestion}`,
    propositions: [{ libelle: 'A', estCorrecte: true }, { libelle: 'B', estCorrecte: false }],
    paires: [],
    motifs: [],
    image: null,
  }),
  complete: true,
  manques: [],
  pointsPartielsDesactives: false,
  ...surcharge,
})

const appliquer = (...actions: ActionContenus[]) => actions.reduce(reduireContenus, ETAT_CONTENUS_INITIAL)
const pret = (etat: EtatContenus, id: number) => {
  const entree = etat.entrees[id]
  if (entree?.statut !== 'PRET') throw new Error('Entrée prête attendue')
  return entree
}

describe('lecture', () => {
  it('une lecture réussie crée le brouillon, égal au contenu du serveur', () => {
    const etat = appliquer({ type: 'CHARGEE', epoque: 0, enregistre: enregistre(1) })
    const entree = pret(etat, 1)
    expect(entree).toMatchObject({ envoi: false, televersement: false, enregistree: false, erreur: null })
    expect(estModifiee(entree)).toBe(false)
  })

  it('une réponse d\'une époque précédente est ignorée', () => {
    const apres = appliquer(
      { type: 'OUBLIER' },
      { type: 'CHARGEE', epoque: 0, enregistre: enregistre(1) },
      { type: 'LECTURE_ECHOUEE', epoque: 0, idQuestion: 2, erreur: { message: 'x', requestId: null, action: 'AUCUNE', champs: undefined } },
    )
    expect(apres.epoque).toBe(1)
    expect(apres.entrees).toEqual({})
  })

  it('« oublier » efface brouillons et aperçus', () => {
    const etat = appliquer(
      { type: 'CHARGEE', epoque: 0, enregistre: enregistre(1) },
      { type: 'APERCU', idImage: 5, apercu: { url: 'blob:1' } },
      { type: 'OUBLIER' },
    )
    expect(etat.entrees).toEqual({})
    expect(etat.apercus).toEqual({})
  })

  it('une lecture échouée garde son erreur ; « relire » la retire pour relancer la lecture', () => {
    const erreur = { message: 'Échec', requestId: 'r', action: 'AUCUNE' as const, champs: undefined }
    const echec = appliquer({ type: 'LECTURE_ECHOUEE', epoque: 0, idQuestion: 1, erreur })
    expect(echec.entrees[1]).toEqual({ statut: 'ERREUR', erreur })
    expect(reduireContenus(echec, { type: 'RELIRE', idQuestion: 1 }).entrees).toEqual({})
    // Une question lue n'est pas relue.
    const lue = appliquer({ type: 'CHARGEE', epoque: 0, enregistre: enregistre(1) })
    expect(reduireContenus(lue, { type: 'RELIRE', idQuestion: 1 })).toBe(lue)
  })
})

describe('brouillon', () => {
  const chargee = appliquer({ type: 'CHARGEE', epoque: 0, enregistre: enregistre(1) })

  it('une modification est gardée ; une erreur ou une confirmation précédente s\'efface', () => {
    const modifie = reduireContenus(chargee, { type: 'MODIFIER', idQuestion: 1, action: { type: 'ENONCE', valeur: 'Autre ?' } })
    const entree = pret(modifie, 1)
    expect(entree.courant.enonce).toBe('Autre ?')
    expect(entree.enregistre.contenu.enonce).toBe('Question 1')
    expect(estModifiee(entree)).toBe(true)
    expect(brouillonModifie(modifie)).toBe(true)
    expect(brouillonModifie(chargee)).toBe(false)
  })

  it('rien ne change pendant un envoi ou un téléversement, ni pour une question inconnue', () => {
    const modifier = { type: 'MODIFIER', idQuestion: 1, action: { type: 'ENONCE', valeur: 'x' } } as const
    const envoi = reduireContenus(chargee, { type: 'ENVOI_DEBUT', idQuestion: 1 })
    expect(reduireContenus(envoi, modifier)).toBe(envoi)
    const televersement = reduireContenus(chargee, { type: 'TELEVERSEMENT_DEBUT', idQuestion: 1 })
    expect(reduireContenus(televersement, modifier)).toBe(televersement)
    expect(reduireContenus(chargee, { ...modifier, idQuestion: 9 })).toBe(chargee)
  })

  it('enregistrée : le brouillon prend le contenu du serveur et la confirmation s\'affiche jusqu\'à la modification suivante', () => {
    const etat = appliquer(
      { type: 'CHARGEE', epoque: 0, enregistre: enregistre(1) },
      { type: 'MODIFIER', idQuestion: 1, action: { type: 'ENONCE', valeur: 'Autre ?' } },
      { type: 'ENVOI_DEBUT', idQuestion: 1 },
      { type: 'ENREGISTREE', idQuestion: 1, enregistre: enregistre(1, { contenu: contenuDepuisServeur({
        type: 'QCM', enonce: 'Autre ?', propositions: [{ libelle: 'A', estCorrecte: true }, { libelle: 'B', estCorrecte: false }],
        paires: [], motifs: [], image: null,
      }) }) },
    )
    expect(pret(etat, 1)).toMatchObject({ envoi: false, enregistree: true, erreur: null })
    expect(estModifiee(pret(etat, 1))).toBe(false)
    const encore = reduireContenus(etat, { type: 'MODIFIER', idQuestion: 1, action: { type: 'ENONCE', valeur: 'Encore ?' } })
    expect(pret(encore, 1).enregistree).toBe(false)
  })

  it('refus : le brouillon est conservé avec l\'erreur', () => {
    const erreur = { message: 'Ce quiz est en cours de séance : réessayez après sa clôture.', requestId: 'r', action: 'AUCUNE' as const, parLigne: {}, generales: [] }
    const etat = appliquer(
      { type: 'CHARGEE', epoque: 0, enregistre: enregistre(1) },
      { type: 'MODIFIER', idQuestion: 1, action: { type: 'ENONCE', valeur: 'Autre ?' } },
      { type: 'ENVOI_DEBUT', idQuestion: 1 },
      { type: 'ENREGISTREMENT_REFUSE', idQuestion: 1, erreur },
    )
    expect(pret(etat, 1)).toMatchObject({ envoi: false, erreur })
    expect(pret(etat, 1).courant.enonce).toBe('Autre ?')
    // Une modification efface l'erreur affichée.
    const corrige = reduireContenus(etat, { type: 'MODIFIER', idQuestion: 1, action: { type: 'ENONCE', valeur: 'Corrigé ?' } })
    expect(pret(corrige, 1).erreur).toBeNull()
  })
})

describe('image', () => {
  it('téléversée : dans le brouillon, avec son aperçu ; refusée : message sous l\'image', () => {
    const base = appliquer({ type: 'CHARGEE', epoque: 0, enregistre: enregistre(1) })
    const televersee = reduireContenus(
      reduireContenus(base, { type: 'TELEVERSEMENT_DEBUT', idQuestion: 1 }),
      { type: 'IMAGE_TELEVERSEE', idQuestion: 1, image: { idImage: 31, largeur: 10, hauteur: 5 }, url: 'blob:31' },
    )
    expect(pret(televersee, 1)).toMatchObject({ televersement: false })
    expect(pret(televersee, 1).courant.image).toEqual({ idImage: 31, largeur: 10, hauteur: 5 })
    expect(estModifiee(pret(televersee, 1))).toBe(true)
    expect(televersee.apercus[31]).toEqual({ url: 'blob:31' })

    const refusee = reduireContenus(
      reduireContenus(base, { type: 'TELEVERSEMENT_DEBUT', idQuestion: 1 }),
      { type: 'IMAGE_REFUSEE', idQuestion: 1, message: 'L\'image dépasse 2 Mo.' },
    )
    expect(pret(refusee, 1)).toMatchObject({ televersement: false, erreurImage: 'L\'image dépasse 2 Mo.' })
    expect(pret(refusee, 1).courant.image).toBeNull()
  })
})

describe('lectures dérivées', () => {
  const incomplete = enregistre(2, { complete: false, manques: [MANQUE_BONNE_REPONSE] })

  it('un quiz n\'est « pas prêt » que si une de ses questions est connue incomplète côté serveur', () => {
    const etat = appliquer(
      { type: 'CHARGEE', epoque: 0, enregistre: enregistre(1) },
      { type: 'CHARGEE', epoque: 0, enregistre: incomplete },
      { type: 'LECTURE_ECHOUEE', epoque: 0, idQuestion: 3, erreur: { message: 'x', requestId: null, action: 'AUCUNE', champs: undefined } },
    )
    expect(quizPret(etat, [1])).toBe(true)
    expect(quizPret(etat, [1, 2])).toBe(false)
    // Lecture échouée ou pas encore faite : inconnue, donc non bloquante (le 422 QUIZ_INCOMPLET du back fait foi).
    expect(quizPret(etat, [1, 3, 4])).toBe(true)
  })

  it('complétude affichée : celle du back si rien n\'est modifié, celle du front pour une saisie', () => {
    const etat = appliquer({ type: 'CHARGEE', epoque: 0, enregistre: incomplete })
    const entree = pret(etat, 2) as Extract<EntreeContenu, { statut: 'PRET' }>
    expect(completudeAffichee(entree)).toEqual({ complete: false, manques: [MANQUE_BONNE_REPONSE] })
    const saisie = reduireContenus(etat, { type: 'MODIFIER', idQuestion: 2, action: { type: 'ENONCE', valeur: '' } })
    expect(completudeAffichee(pret(saisie, 2)).manques).toContain('Saisissez l\'énoncé de la question.')
  })
})
