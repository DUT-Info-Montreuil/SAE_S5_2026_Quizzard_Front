// Règles du déroulé (dossier UC14, « Règles de valeur ») et passage du déroulé du quiz à celui d'une question.
import { describe, expect, it } from 'vitest'
import {
  avecDerouleDeQuestion, CHAMP_DELAI_PASSAGE, champEcrans, DEROULE_EDITE_PAR_DEFAUT, derouleDeQuestion, erreursDuBack,
  MESSAGES_DEROULE, verifierDeroule,
} from './deroule.ts'
import type { DerouleEdite } from './deroule.ts'
import { basculerEcran, changerDelaiEcran, deplacerEcran, DEROULE_PAR_DEFAUT } from './questionEditee.ts'
import type { EcranIntermediaireEdite } from './questionEditee.ts'

const ecrans = (...liste: [EcranIntermediaireEdite['type'], number][]): EcranIntermediaireEdite[] =>
  liste.map(([type, delaiSec]) => ({ type, actif: true, delaiSec }))

const auto = (delaiPassageAutoSec: number, ecransParQuestion: DerouleEdite['ecransParQuestion'] = {}): DerouleEdite =>
  ({ ...DEROULE_EDITE_PAR_DEFAUT, passage: 'AUTO', delaiPassageAutoSec, ecransParQuestion })

describe('déroulé vu depuis une question', () => {
  it('question sans écrans enregistrés : écrans par défaut (bonne réponse 0 s, répartition +3 s)', () => {
    expect(derouleDeQuestion(DEROULE_EDITE_PAR_DEFAUT, 12).ecrans).toBe(DEROULE_PAR_DEFAUT.ecrans)
  })

  it('une modification change les réglages du quiz et les écrans de cette question seulement', () => {
    const base: DerouleEdite = { ...DEROULE_EDITE_PAR_DEFAUT, ecransParQuestion: { 5: ecrans(['CLASSEMENT', 0]) } }
    const vue = derouleDeQuestion(base, 12)
    const modifie = avecDerouleDeQuestion(base, 12, { ...basculerEcran(vue, 'CLASSEMENT'), note: true })
    expect(modifie.note).toBe(true)
    expect(modifie.ecransParQuestion[5]).toBe(base.ecransParQuestion[5])
    expect(modifie.ecransParQuestion[12].filter((e) => e.actif).map((e) => e.type))
      .toEqual(['BONNE_REPONSE', 'REPARTITION', 'CLASSEMENT'])
  })

  it('question inconnue (page sans idQuestion) : seuls les réglages du quiz changent', () => {
    const modifie = avecDerouleDeQuestion(DEROULE_EDITE_PAR_DEFAUT, null, { ...DEROULE_PAR_DEFAUT, passage: 'AUTO' })
    expect(modifie.passage).toBe('AUTO')
    expect(modifie.ecransParQuestion).toEqual({})
  })
})

describe('écrans intermédiaires (élément 16)', () => {
  it('un écran activé passe après les actifs, 3 s après le dernier', () => {
    const d = basculerEcran(DEROULE_PAR_DEFAUT, 'CLASSEMENT')
    expect(d.ecrans.map((e) => [e.type, e.actif, e.delaiSec])).toEqual([
      ['BONNE_REPONSE', true, 0], ['REPARTITION', true, 3], ['CLASSEMENT', true, 6],
    ])
  })

  it('un écran réactivé seul est à la clôture ; le délai proposé ne dépasse pas 30 s', () => {
    const vide = basculerEcran(basculerEcran(DEROULE_PAR_DEFAUT, 'BONNE_REPONSE'), 'REPARTITION')
    expect(basculerEcran(vide, 'REPARTITION').ecrans[0]).toMatchObject({ type: 'REPARTITION', actif: true, delaiSec: 0 })
    const tard = changerDelaiEcran(DEROULE_PAR_DEFAUT, 'REPARTITION', 29)
    expect(basculerEcran(tard, 'CLASSEMENT').ecrans[2].delaiSec).toBe(30)
  })

  it('délai non entier ignoré', () => {
    expect(changerDelaiEcran(DEROULE_PAR_DEFAUT, 'REPARTITION', 2.5)).toBe(DEROULE_PAR_DEFAUT)
  })

  it('déplacer un écran : nouvel ordre, délais gardés par position (croissants)', () => {
    const trois = basculerEcran(DEROULE_PAR_DEFAUT, 'CLASSEMENT')
    expect(deplacerEcran(trois, 'CLASSEMENT', 0).ecrans.map((e) => [e.type, e.delaiSec])).toEqual([
      ['CLASSEMENT', 0], ['BONNE_REPONSE', 3], ['REPARTITION', 6],
    ])
    expect(deplacerEcran(trois, 'BONNE_REPONSE', 1).ecrans.map((e) => e.type)).toEqual(['REPARTITION', 'BONNE_REPONSE', 'CLASSEMENT'])
  })

  it('déplacer : index borné aux écrans actifs, inactifs laissés à la fin', () => {
    const d = deplacerEcran(DEROULE_PAR_DEFAUT, 'BONNE_REPONSE', 9)
    expect(d.ecrans.map((e) => [e.type, e.actif])).toEqual([['REPARTITION', true], ['BONNE_REPONSE', true], ['CLASSEMENT', false]])
    expect(deplacerEcran(DEROULE_PAR_DEFAUT, 'CLASSEMENT', 0)).toBe(DEROULE_PAR_DEFAUT)
    expect(deplacerEcran(DEROULE_PAR_DEFAUT, 'REPARTITION', 1)).toBe(DEROULE_PAR_DEFAUT)
  })
})

describe('verifierDeroule', () => {
  it('déroulé par défaut (manuel) : valide', () => {
    expect(verifierDeroule(DEROULE_EDITE_PAR_DEFAUT)).toEqual({})
  })

  it.each([2, 61])('passage automatique à %i s : « Le délai de passage va de 3 à 60 s. »', (delai) => {
    expect(verifierDeroule(auto(delai))).toEqual({ [CHAMP_DELAI_PASSAGE]: MESSAGES_DEROULE.delaiPassage })
  })

  it('délai hors bornes ignoré en manuel (non envoyé)', () => {
    expect(verifierDeroule({ ...auto(0), passage: 'MANUEL' })).toEqual({})
  })

  it('écrans : délais décroissants ou au-delà de 30 s refusés', () => {
    const erreurs = verifierDeroule({
      ...DEROULE_EDITE_PAR_DEFAUT,
      ecransParQuestion: { 1: ecrans(['BONNE_REPONSE', 5], ['REPARTITION', 2]), 2: ecrans(['CLASSEMENT', 31]), 3: ecrans(['CLASSEMENT', 30]) },
    })
    expect(erreurs).toEqual({ [champEcrans(1)]: MESSAGES_DEROULE.ecrans, [champEcrans(2)]: MESSAGES_DEROULE.ecrans })
  })

  it('classement : 3 à 10 lignes', () => {
    const classement = (nbLignes: number) => [{ type: 'CLASSEMENT' as const, actif: true, delaiSec: 0, parametres: { nbLignes } }]
    expect(verifierDeroule({ ...DEROULE_EDITE_PAR_DEFAUT, ecransParQuestion: { 1: classement(2), 2: classement(10) } }))
      .toEqual({ [champEcrans(1)]: MESSAGES_DEROULE.ecrans })
  })

  it('automatique : le délai dépasse d\'au moins 3 s le dernier écran de chaque question (défauts compris)', () => {
    expect(verifierDeroule(auto(6))).toEqual({})
    expect(verifierDeroule(auto(5))).toEqual({ [CHAMP_DELAI_PASSAGE]: MESSAGES_DEROULE.incoherent })
    expect(verifierDeroule(auto(12, { 4: ecrans(['BONNE_REPONSE', 0], ['CLASSEMENT', 10]) })))
      .toEqual({ [CHAMP_DELAI_PASSAGE]: MESSAGES_DEROULE.incoherent })
    expect(verifierDeroule(auto(13, { 4: ecrans(['BONNE_REPONSE', 0], ['CLASSEMENT', 10]) }))).toEqual({})
  })
})

describe('erreursDuBack', () => {
  it('ecransParQuestion[i]… → écrans de la i-ème question par identifiant croissant ; délai tel quel', () => {
    const deroule = auto(10, { 30: ecrans(['BONNE_REPONSE', 0]), 7: ecrans(['BONNE_REPONSE', 0]) })
    expect(erreursDuBack(deroule, {
      'ecransParQuestion[1].ecrans[0].delaiApresClotureSec': 'Délai invalide.',
      delaiPassageAutoSec: 'Le délai de passage va de 3 à 60 s.',
      estNote: 'ignoré',
      'ecransParQuestion[9].ecrans': 'question inconnue : ignorée',
    })).toEqual({ [champEcrans(30)]: 'Délai invalide.', [CHAMP_DELAI_PASSAGE]: 'Le délai de passage va de 3 à 60 s.' })
    expect(erreursDuBack(deroule, undefined)).toEqual({})
  })
})
