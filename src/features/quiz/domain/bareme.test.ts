import { describe, expect, it } from 'vitest'
import {
  BAREME_PAR_DEFAUT, baremeModifie, baremeValide, controlerBareme, corpsBareme, dureeAffichee, dureeDuQuiz,
  erreursBaremeDuServeur, reduireBareme,
} from './bareme.ts'
import type { ActionBareme, BaremeEdite, BaremeEnregistre } from './bareme.ts'

const appliquer = (b: BaremeEdite, ...actions: ActionBareme[]) => actions.reduce(reduireBareme, b)

const enregistre = (surcharge: Partial<BaremeEdite> = {}, dureeEffectiveSec = 20): BaremeEnregistre => ({
  idQuestion: 12,
  bareme: { ...BAREME_PAR_DEFAUT, ...surcharge },
  dureeEffectiveSec,
  pointsMinimumJuste: 500,
  modifiable: true,
})

describe('valeurs par défaut (maquette, docs/DESIGN.md)', () => {
  it('1 000 points, décroissance, sans points partiels, durée du quiz', () => {
    expect(BAREME_PAR_DEFAUT).toEqual({ pointsMax: 1000, decroissance: true, pointsPartiels: false, dureeSec: null })
  })
})

describe('actions de l\'éditeur', () => {
  it('points maximum : entier positif ou nul, hors bornes accepté (le message l\'explique)', () => {
    expect(reduireBareme(BAREME_PAR_DEFAUT, { type: 'POINTS_MAX', valeur: 500 }).pointsMax).toBe(500)
    expect(reduireBareme(BAREME_PAR_DEFAUT, { type: 'POINTS_MAX', valeur: 0 }).pointsMax).toBe(0)
    expect(reduireBareme(BAREME_PAR_DEFAUT, { type: 'POINTS_MAX', valeur: 5000 }).pointsMax).toBe(5000)
    expect(reduireBareme(BAREME_PAR_DEFAUT, { type: 'POINTS_MAX', valeur: -1 })).toBe(BAREME_PAR_DEFAUT)
    expect(reduireBareme(BAREME_PAR_DEFAUT, { type: 'POINTS_MAX', valeur: 1.5 })).toBe(BAREME_PAR_DEFAUT)
  })

  it('durée : entier strictement positif, ou nul pour reprendre celle du quiz', () => {
    expect(reduireBareme(BAREME_PAR_DEFAUT, { type: 'DUREE', valeur: 45 }).dureeSec).toBe(45)
    expect(reduireBareme({ ...BAREME_PAR_DEFAUT, dureeSec: 45 }, { type: 'DUREE', valeur: null }).dureeSec).toBeNull()
    expect(reduireBareme(BAREME_PAR_DEFAUT, { type: 'DUREE', valeur: 0 })).toBe(BAREME_PAR_DEFAUT)
    expect(reduireBareme(BAREME_PAR_DEFAUT, { type: 'DUREE', valeur: -5 })).toBe(BAREME_PAR_DEFAUT)
    expect(reduireBareme(BAREME_PAR_DEFAUT, { type: 'DUREE', valeur: 12.5 })).toBe(BAREME_PAR_DEFAUT)
  })

  it('décroissance et points partiels se basculent sans toucher au reste', () => {
    const b = appliquer(BAREME_PAR_DEFAUT, { type: 'BASCULER_DECROISSANCE' }, { type: 'BASCULER_POINTS_PARTIELS' })
    expect(b).toEqual({ pointsMax: 1000, decroissance: false, pointsPartiels: true, dureeSec: null })
    expect(BAREME_PAR_DEFAUT.decroissance).toBe(true)
  })
})

describe('contrôle avant l\'envoi (messages du dossier UC13)', () => {
  it('un barème dans les bornes est valide', () => {
    for (const pointsMax of [0, 1000, 2000]) expect(baremeValide({ ...BAREME_PAR_DEFAUT, pointsMax })).toBe(true)
    for (const dureeSec of [null, 10, 20, 600]) expect(baremeValide({ ...BAREME_PAR_DEFAUT, dureeSec })).toBe(true)
  })

  it('points maximum au-delà de 2 000 : message du dossier', () => {
    expect(controlerBareme({ ...BAREME_PAR_DEFAUT, pointsMax: 2001 })).toEqual({ pointsMax: 'Les points maximum vont de 0 à 2 000.' })
  })

  it('durée de moins de 10 s ou de plus de 10 min : message du dossier', () => {
    expect(controlerBareme({ ...BAREME_PAR_DEFAUT, dureeSec: 9 })).toEqual({ dureeSec: 'La durée va de 10 s à 10 min.' })
    expect(controlerBareme({ ...BAREME_PAR_DEFAUT, dureeSec: 601 })).toEqual({ dureeSec: 'La durée va de 10 s à 10 min.' })
    expect(baremeValide({ ...BAREME_PAR_DEFAUT, dureeSec: 9, pointsMax: 3000 })).toBe(false)
  })
})

describe('corps envoyé et « modifié »', () => {
  it('les quatre valeurs ensemble, avec les noms du back', () => {
    expect(corpsBareme({ pointsMax: 800, decroissance: false, pointsPartiels: true, dureeSec: 30 }, 'QCM'))
      .toEqual({ pointsMax: 800, decroissanceTemps: false, pointsPartiels: true, dureeSec: 30 })
    expect(corpsBareme(BAREME_PAR_DEFAUT, 'QCM').dureeSec).toBeNull()
  })

  it('une réponse libre n\'a jamais de points partiels dans le corps', () => {
    expect(corpsBareme({ ...BAREME_PAR_DEFAUT, pointsPartiels: true }, 'REPONSE_LIBRE').pointsPartiels).toBe(false)
    expect(corpsBareme({ ...BAREME_PAR_DEFAUT, pointsPartiels: true }, 'POINTS_A_RELIER').pointsPartiels).toBe(true)
  })

  it('modifié : chaque valeur compte ; une saisie identique ne l\'est pas', () => {
    expect(baremeModifie(BAREME_PAR_DEFAUT, { ...BAREME_PAR_DEFAUT }, 'QCM')).toBe(false)
    for (const changement of [{ pointsMax: 900 }, { decroissance: false }, { pointsPartiels: true }, { dureeSec: 30 }]) {
      expect(baremeModifie({ ...BAREME_PAR_DEFAUT, ...changement }, BAREME_PAR_DEFAUT, 'QCM')).toBe(true)
    }
  })

  it('réponse libre : des points partiels vrais côté serveur et faux dans la saisie comptent comme une modification', () => {
    expect(baremeModifie(BAREME_PAR_DEFAUT, { ...BAREME_PAR_DEFAUT, pointsPartiels: true }, 'QCM')).toBe(true)
    // Même type des deux côtés : la valeur « forcée » à faux rend les deux barèmes égaux.
    expect(baremeModifie(BAREME_PAR_DEFAUT, { ...BAREME_PAR_DEFAUT, pointsPartiels: true }, 'REPONSE_LIBRE')).toBe(false)
  })
})

describe('durée du quiz et durée affichée', () => {
  it('la durée du quiz n\'est connue que si la question n\'avait pas de durée propre', () => {
    expect(dureeDuQuiz(enregistre({ dureeSec: null }, 20))).toBe(20)
    expect(dureeDuQuiz(enregistre({ dureeSec: 45 }, 45))).toBeNull()
  })

  it('durée affichée : la durée propre saisie, sinon celle du quiz si elle est connue', () => {
    expect(dureeAffichee({ ...BAREME_PAR_DEFAUT, dureeSec: 45 }, enregistre({ dureeSec: null }, 20))).toBe(45)
    expect(dureeAffichee(BAREME_PAR_DEFAUT, enregistre({ dureeSec: null }, 20))).toBe(20)
    expect(dureeAffichee(BAREME_PAR_DEFAUT, enregistre({ dureeSec: 45 }, 45))).toBeNull()
  })
})

describe('champs d\'un 422', () => {
  it('chaque champ désigné reçoit le message du dossier', () => {
    expect(erreursBaremeDuServeur({ pointsMax: 'x', dureeSec: 'y', pointsPartiels: 'z' })).toEqual({
      pointsMax: 'Les points maximum vont de 0 à 2 000.',
      pointsPartiels: 'Pas de points partiels pour une réponse libre.',
      dureeSec: 'La durée va de 10 s à 10 min.',
    })
    expect(erreursBaremeDuServeur({ autre: 'x' })).toEqual({})
    expect(erreursBaremeDuServeur(undefined)).toEqual({})
  })
})
