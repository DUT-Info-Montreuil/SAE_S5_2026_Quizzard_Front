import { describe, expect, it } from 'vitest'
import { BAREME_PAR_DEFAUT } from '../domain/bareme.ts'
import type { BaremeEnregistre } from '../domain/bareme.ts'
import { contenuDepuisServeur, MANQUE_BONNE_REPONSE } from '../domain/contenuQuestion.ts'
import type { ContenuEnregistre } from '../domain/contenuQuestion.ts'
import {
  baremeEstModifie, brouillonModifie, completudeAffichee, contenuEstModifie, estModifiee, ETAT_CONTENUS_INITIAL, quizPret,
  reduireContenus,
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

const bareme = (idQuestion: number, surcharge: Partial<BaremeEnregistre> = {}): BaremeEnregistre => ({
  idQuestion,
  bareme: BAREME_PAR_DEFAUT,
  dureeEffectiveSec: 20,
  pointsMinimumJuste: 500,
  modifiable: true,
  ...surcharge,
})

const charger = (id: number, c: Partial<ContenuEnregistre> = {}, b: Partial<BaremeEnregistre> = {}): ActionContenus =>
  ({ type: 'CHARGEE', epoque: 0, enregistre: enregistre(id, c), bareme: bareme(id, b) })

const appliquer = (...actions: ActionContenus[]) => actions.reduce(reduireContenus, ETAT_CONTENUS_INITIAL)
const pret = (etat: EtatContenus, id: number) => {
  const entree = etat.entrees[id]
  if (entree?.statut !== 'PRET') throw new Error('Entrée prête attendue')
  return entree
}
const modifier = (idQuestion: number, action: Extract<ActionContenus, { type: 'MODIFIER' }>['action']): ActionContenus =>
  ({ type: 'MODIFIER', idQuestion, action })

describe('lecture', () => {
  it('une lecture réussie crée le brouillon : le contenu et le barème du serveur', () => {
    const etat = appliquer(charger(1, {}, { bareme: { pointsMax: 800, decroissance: false, pointsPartiels: true, dureeSec: 30 } }))
    const entree = pret(etat, 1)
    expect(entree).toMatchObject({ envoi: false, televersement: false, enregistree: false, erreur: null })
    expect(entree.courant).toMatchObject({ enonce: 'Question 1', pointsMax: 800, decroissance: false, pointsPartiels: true, dureeSec: 30 })
    expect(estModifiee(entree)).toBe(false)
  })

  it('une réponse d\'une époque précédente est ignorée', () => {
    const apres = appliquer(
      { type: 'OUBLIER' },
      charger(1),
      { type: 'LECTURE_ECHOUEE', epoque: 0, idQuestion: 2, erreur: { message: 'x', requestId: null, action: 'AUCUNE', champs: undefined } },
    )
    expect(apres.epoque).toBe(1)
    expect(apres.entrees).toEqual({})
  })

  it('« oublier » efface brouillons et aperçus', () => {
    const etat = appliquer(charger(1), { type: 'APERCU', idImage: 5, apercu: { url: 'blob:1' } }, { type: 'OUBLIER' })
    expect(etat.entrees).toEqual({})
    expect(etat.apercus).toEqual({})
  })

  it('une lecture échouée garde son erreur ; « relire » la retire pour relancer la lecture', () => {
    const erreur = { message: 'Échec', requestId: 'r', action: 'AUCUNE' as const, champs: undefined }
    const echec = appliquer({ type: 'LECTURE_ECHOUEE', epoque: 0, idQuestion: 1, erreur })
    expect(echec.entrees[1]).toEqual({ statut: 'ERREUR', erreur })
    expect(reduireContenus(echec, { type: 'RELIRE', idQuestion: 1 }).entrees).toEqual({})
    // Une question lue n'est pas relue.
    const lue = appliquer(charger(1))
    expect(reduireContenus(lue, { type: 'RELIRE', idQuestion: 1 })).toBe(lue)
  })
})

describe('brouillon', () => {
  const chargee = appliquer(charger(1))

  it('une modification du contenu est gardée ; le contenu du serveur n\'est pas touché', () => {
    const modifie = reduireContenus(chargee, modifier(1, { type: 'ENONCE', valeur: 'Autre ?' }))
    const entree = pret(modifie, 1)
    expect(entree.courant.enonce).toBe('Autre ?')
    expect(entree.enregistre.contenu.enonce).toBe('Question 1')
    expect(contenuEstModifie(entree)).toBe(true)
    expect(baremeEstModifie(entree)).toBe(false)
    expect(brouillonModifie(modifie)).toBe(true)
    expect(brouillonModifie(chargee)).toBe(false)
  })

  it('une modification du barème est gardée et rend la question « modifiée » sans toucher au contenu', () => {
    const modifie = reduireContenus(chargee, modifier(1, { type: 'POINTS_MAX', valeur: 500 }))
    const entree = pret(modifie, 1)
    expect(entree.courant.pointsMax).toBe(500)
    expect(baremeEstModifie(entree)).toBe(true)
    expect(contenuEstModifie(entree)).toBe(false)
    expect(estModifiee(entree)).toBe(true)
    // Revenir à la valeur du serveur : plus de modification.
    expect(estModifiee(pret(reduireContenus(modifie, modifier(1, { type: 'POINTS_MAX', valeur: 1000 })), 1))).toBe(false)
  })

  it('quiz en séance : le barème ne change pas, le contenu oui', () => {
    const enSeance = appliquer(charger(1, {}, { modifiable: false }))
    expect(reduireContenus(enSeance, modifier(1, { type: 'POINTS_MAX', valeur: 500 }))).toBe(enSeance)
    expect(reduireContenus(enSeance, modifier(1, { type: 'DUREE', valeur: 30 }))).toBe(enSeance)
    expect(reduireContenus(enSeance, modifier(1, { type: 'BASCULER_DECROISSANCE' }))).toBe(enSeance)
    expect(reduireContenus(enSeance, modifier(1, { type: 'BASCULER_POINTS_PARTIELS' }))).toBe(enSeance)
    expect(pret(reduireContenus(enSeance, modifier(1, { type: 'ENONCE', valeur: 'x' })), 1).courant.enonce).toBe('x')
  })

  it('rien ne change pendant un envoi ou un téléversement, ni pour une question inconnue', () => {
    const action = modifier(1, { type: 'ENONCE', valeur: 'x' })
    const envoi = reduireContenus(chargee, { type: 'ENVOI_DEBUT', idQuestion: 1 })
    expect(reduireContenus(envoi, action)).toBe(envoi)
    const televersement = reduireContenus(chargee, { type: 'TELEVERSEMENT_DEBUT', idQuestion: 1 })
    expect(reduireContenus(televersement, action)).toBe(televersement)
    expect(reduireContenus(chargee, modifier(9, { type: 'ENONCE', valeur: 'x' }))).toBe(chargee)
  })

  it('réponse libre : les points partiels repassent à faux dans le brouillon', () => {
    const avecPartiels = appliquer(charger(1, {}, { bareme: { ...BAREME_PAR_DEFAUT, pointsPartiels: true } }))
    const libre = reduireContenus(avecPartiels, modifier(1, { type: 'TYPE', valeur: 'REPONSE_LIBRE' }))
    expect(pret(libre, 1).courant.pointsPartiels).toBe(false)
  })
})

describe('enregistrement en deux temps (plan UC13, D2)', () => {
  const contenuAutre = enregistre(1, { contenu: contenuDepuisServeur({
    type: 'QCM', enonce: 'Autre ?', propositions: [{ libelle: 'A', estCorrecte: true }, { libelle: 'B', estCorrecte: false }],
    paires: [], motifs: [], image: null,
  }) })

  const enCours = () => appliquer(
    charger(1),
    modifier(1, { type: 'ENONCE', valeur: 'Autre ?' }),
    modifier(1, { type: 'POINTS_MAX', valeur: 500 }),
    { type: 'ENVOI_DEBUT', idQuestion: 1 },
  )

  it('le contenu enregistré remplace celui du brouillon, sans toucher au barème en cours d\'édition', () => {
    const etat = reduireContenus(enCours(), { type: 'CONTENU_ENREGISTRE', idQuestion: 1, enregistre: contenuAutre })
    const entree = pret(etat, 1)
    expect(contenuEstModifie(entree)).toBe(false)
    expect(entree.courant.pointsMax).toBe(500)
    expect(baremeEstModifie(entree)).toBe(true)
    // L'envoi continue : le barème part ensuite.
    expect(entree.envoi).toBe(true)
  })

  it('le barème enregistré met à jour le serveur et le brouillon', () => {
    const etat = reduireContenus(
      reduireContenus(enCours(), { type: 'CONTENU_ENREGISTRE', idQuestion: 1, enregistre: contenuAutre }),
      { type: 'BAREME_ENREGISTRE', idQuestion: 1, bareme: bareme(1, { bareme: { ...BAREME_PAR_DEFAUT, pointsMax: 500 }, pointsMinimumJuste: 250 }) },
    )
    const entree = pret(etat, 1)
    expect(entree.bareme.pointsMinimumJuste).toBe(250)
    expect(baremeEstModifie(entree)).toBe(false)
    expect(estModifiee(entree)).toBe(false)
  })

  it('terminé : plus d\'envoi, confirmation affichée jusqu\'à la modification suivante', () => {
    const fini = reduireContenus(enCours(), { type: 'ENREGISTREMENT_TERMINE', idQuestion: 1 })
    expect(pret(fini, 1)).toMatchObject({ envoi: false, enregistree: true, erreur: null })
    const encore = reduireContenus(fini, modifier(1, { type: 'ENONCE', valeur: 'Encore ?' }))
    expect(pret(encore, 1).enregistree).toBe(false)
  })

  it('refus : le brouillon est conservé avec l\'erreur, qui s\'efface à la modification suivante', () => {
    const erreur = {
      message: 'Les points maximum vont de 0 à 2 000.', requestId: 'r', action: 'AUCUNE' as const, parLigne: {}, generales: [],
      champsBareme: { pointsMax: 'Les points maximum vont de 0 à 2 000.' },
    }
    const etat = reduireContenus(enCours(), { type: 'ENREGISTREMENT_REFUSE', idQuestion: 1, erreur })
    expect(pret(etat, 1)).toMatchObject({ envoi: false, erreur })
    expect(pret(etat, 1).courant).toMatchObject({ enonce: 'Autre ?', pointsMax: 500 })
    expect(pret(reduireContenus(etat, modifier(1, { type: 'POINTS_MAX', valeur: 600 })), 1).erreur).toBeNull()
  })
})

describe('image', () => {
  it('téléversée : dans le brouillon, avec son aperçu ; refusée : message sous l\'image', () => {
    const base = appliquer(charger(1))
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
  const incomplete: Partial<ContenuEnregistre> = { complete: false, manques: [MANQUE_BONNE_REPONSE] }

  it('un quiz n\'est « pas prêt » que si une de ses questions est connue incomplète côté serveur', () => {
    const etat = appliquer(
      charger(1),
      charger(2, incomplete),
      { type: 'LECTURE_ECHOUEE', epoque: 0, idQuestion: 3, erreur: { message: 'x', requestId: null, action: 'AUCUNE', champs: undefined } },
    )
    expect(quizPret(etat, [1])).toBe(true)
    expect(quizPret(etat, [1, 2])).toBe(false)
    // Lecture échouée ou pas encore faite : inconnue, donc non bloquante (le 422 QUIZ_INCOMPLET du back fait foi).
    expect(quizPret(etat, [1, 3, 4])).toBe(true)
  })

  it('complétude affichée : celle du back si le contenu n\'est pas modifié, celle du front pour une saisie', () => {
    const etat = appliquer(charger(2, incomplete))
    const entree = pret(etat, 2) as Extract<EntreeContenu, { statut: 'PRET' }>
    expect(completudeAffichee(entree)).toEqual({ complete: false, manques: [MANQUE_BONNE_REPONSE] })
    // Un changement de barème seul ne touche pas à la complétude du contenu.
    const barème = reduireContenus(etat, modifier(2, { type: 'POINTS_MAX', valeur: 10 }))
    expect(completudeAffichee(pret(barème, 2))).toEqual({ complete: false, manques: [MANQUE_BONNE_REPONSE] })
    const saisie = reduireContenus(etat, modifier(2, { type: 'ENONCE', valeur: '' }))
    expect(completudeAffichee(pret(saisie, 2)).manques).toContain('Saisissez l\'énoncé de la question.')
  })
})

describe('image d\'une réponse (QUIZZARD-147)', () => {
  const IMAGE = { idImage: 32, largeur: 600, hauteur: 400 }

  it('téléversée pour une proposition : posée sur cette proposition, aperçu gardé ; l\'image de la question ne change pas', () => {
    const etat = appliquer(charger(20), { type: 'TELEVERSEMENT_DEBUT', idQuestion: 20 })
    const id = pret(etat, 20).courant.propositions[0].id
    const cible = { genre: 'PROPOSITION', id } as const
    const apres = reduireContenus(etat, { type: 'IMAGE_TELEVERSEE', idQuestion: 20, image: IMAGE, url: 'blob:32', cible })
    const entree = pret(apres, 20)
    expect(entree.courant.propositions[0].image).toEqual(IMAGE)
    expect(entree.courant.propositions[1].image).toBeNull()
    expect(entree.courant.image).toEqual(pret(etat, 20).courant.image)
    expect(entree.televersement).toBe(false)
    expect(apres.apercus[32]).toEqual({ url: 'blob:32' })
  })

  it('fichier refusé pour une réponse : message rattaché à cette réponse, pas à l\'image de la question', () => {
    const cible = { genre: 'PAIRE', id: 7, cote: 'droite' } as const
    const etat = appliquer(charger(20), { type: 'IMAGE_REFUSEE', idQuestion: 20, message: 'L\'image dépasse 2 Mo.', cible })
    expect(pret(etat, 20)).toMatchObject({ erreurImage: null, erreurImageReponse: { cible, message: 'L\'image dépasse 2 Mo.' } })
  })
})
describe('questions qui quittent le cours (QUIZZARD-143)', () => {
  it('DUREE_QUIZ : durée effective des questions sans durée propre, sans toucher au brouillon (QUIZZARD-171)', () => {
    const propre = { bareme: { ...BAREME_PAR_DEFAUT, dureeSec: 45 }, dureeEffectiveSec: 45 }
    const etat = appliquer(
      charger(1), charger(2, {}, propre), modifier(1, { type: 'POINTS_MAX', valeur: 700 }),
      { type: 'DUREE_QUIZ', dureeParDefautSec: 30, idsQuestions: [1, 2] },
    )
    expect(pret(etat, 1).bareme.dureeEffectiveSec).toBe(30)
    expect(pret(etat, 1).courant.pointsMax).toBe(700)
    expect(pret(etat, 2).bareme.dureeEffectiveSec).toBe(45)
    // Réponse d'un barème envoyé en même temps, avec l'ancienne durée : la nouvelle reste.
    const apres = reduireContenus(etat, { type: 'BAREME_ENREGISTRE', idQuestion: 1, bareme: bareme(1) })
    expect(pret(apres, 1).bareme.dureeEffectiveSec).toBe(30)
  })

  it('GARDER oublie les questions absentes, brouillon compris ; rien à oublier : même état', () => {
    const etat = appliquer(charger(20), charger(21), modifier(21, { type: 'ENONCE', valeur: 'Brouillon' }))
    const apres = reduireContenus(etat, { type: 'GARDER', idsQuestions: [20] })
    expect(Object.keys(apres.entrees)).toEqual(['20'])
    expect(brouillonModifie(apres)).toBe(false)
    expect(reduireContenus(apres, { type: 'GARDER', idsQuestions: [20, 22] })).toBe(apres)
  })
})

