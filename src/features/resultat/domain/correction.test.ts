import { describe, expect, it } from 'vitest'
import {
  AUCUNE_DECISION, decider, decisionAffichee, decisionsAEnvoyer, proposerValidations, sensVariation, totalPointsGagnes,
} from './correction.ts'
import type { DecisionsLocales, EffetCorrection, GroupeReponses } from './correction.ts'

const groupe = (texteNormalise: string, surcharge: Partial<GroupeReponses> = {}): GroupeReponses => ({
  texteNormalise,
  exemple: texteNormalise,
  nbReponses: 2,
  statut: 'A_EXAMINER',
  decision: null,
  ...surcharge,
})

const GROUPES = [
  groupe('polymorphisme', { statut: 'ACCEPTEE_PAR_MOTIF', nbReponses: 14 }),
  groupe('polymorphisme d\'héritage', { nbReponses: 3 }),
  groupe('sous typage', { nbReponses: 2 }),
  groupe('heritage', { statut: 'REFUSEE', decision: 'REFUSEE', nbReponses: 4 }),
  groupe('ldap', { statut: 'VALIDEE', decision: 'VALIDEE' }),
]

describe('décision affichée', () => {
  it('un groupe accepté par un motif s\'affiche « Valider » sans que ce soit une décision', () => {
    expect(decisionAffichee(GROUPES[0], AUCUNE_DECISION)).toBe('VALIDEE')
    expect(decisionsAEnvoyer(GROUPES, AUCUNE_DECISION)).toEqual([])
  })

  it('un groupe à examiner n\'a aucune décision affichée', () => {
    expect(decisionAffichee(GROUPES[1], AUCUNE_DECISION)).toBeNull()
  })

  it('la décision enregistrée s\'affiche ; le choix local prime sur elle', () => {
    expect(decisionAffichee(GROUPES[3], AUCUNE_DECISION)).toBe('REFUSEE')
    expect(decisionAffichee(GROUPES[3], { heritage: 'VALIDEE' })).toBe('VALIDEE')
    expect(decisionAffichee(GROUPES[0], { polymorphisme: 'REFUSEE' })).toBe('REFUSEE')
  })
})

describe('choisir « Valider » ou « Refuser »', () => {
  it('un choix local est gardé, sans toucher aux autres ni à l\'objet d\'origine', () => {
    const base: DecisionsLocales = { 'sous typage': 'REFUSEE' }
    const apres = decider(base, GROUPES[1], 'VALIDEE')
    expect(apres).toEqual({ 'sous typage': 'REFUSEE', 'polymorphisme d\'héritage': 'VALIDEE' })
    expect(base).toEqual({ 'sous typage': 'REFUSEE' })
  })

  it('changer d\'avis remplace le choix ; revenir à la décision enregistrée l\'annule', () => {
    const valide = decider(AUCUNE_DECISION, GROUPES[3], 'VALIDEE')
    expect(valide).toEqual({ heritage: 'VALIDEE' })
    expect(decider(valide, GROUPES[3], 'REFUSEE')).toEqual({})
  })

  it('« Valider » sur un groupe accepté par un motif est une vraie décision à envoyer', () => {
    const locales = decider(AUCUNE_DECISION, GROUPES[0], 'VALIDEE')
    expect(decisionsAEnvoyer(GROUPES, locales)).toEqual([{ texteNormalise: 'polymorphisme', decision: 'VALIDEE' }])
  })
})

describe('décisions à envoyer', () => {
  it('dans l\'ordre des groupes, sans les choix égaux à la décision enregistrée ni ceux d\'un groupe disparu', () => {
    const locales: DecisionsLocales = {
      'sous typage': 'REFUSEE',
      heritage: 'REFUSEE',
      polymorphisme: 'REFUSEE',
      disparu: 'VALIDEE',
    }
    expect(decisionsAEnvoyer(GROUPES, locales)).toEqual([
      { texteNormalise: 'polymorphisme', decision: 'REFUSEE' },
      { texteNormalise: 'sous typage', decision: 'REFUSEE' },
    ])
  })
})

describe('propositions du test d\'un motif', () => {
  it('« Valider » est proposé pour les groupes acceptés qui sont à examiner', () => {
    const { locales, nbProposes } = proposerValidations(GROUPES, AUCUNE_DECISION, ['polymorphisme d\'héritage', 'sous typage'])
    expect(nbProposes).toBe(2)
    expect(locales).toEqual({ 'polymorphisme d\'héritage': 'VALIDEE', 'sous typage': 'VALIDEE' })
  })

  it('une décision déjà prise (locale ou enregistrée) et un groupe déjà accepté ne sont jamais touchés', () => {
    const avant: DecisionsLocales = { 'sous typage': 'REFUSEE' }
    const { locales, nbProposes } = proposerValidations(GROUPES, avant, ['polymorphisme', 'sous typage', 'heritage', 'ldap'])
    expect(nbProposes).toBe(0)
    expect(locales).toBe(avant)
  })

  it('un groupe inconnu du serveur est ignoré ; aucun groupe accepté : rien ne change', () => {
    expect(proposerValidations(GROUPES, AUCUNE_DECISION, ['inconnu']).nbProposes).toBe(0)
    expect(proposerValidations(GROUPES, AUCUNE_DECISION, []).locales).toBe(AUCUNE_DECISION)
  })

  it('un groupe à examiner dont une décision est enregistrée (REFUSEE) n\'est pas revalidé', () => {
    const refuse = groupe('x', { statut: 'A_EXAMINER', decision: 'REFUSEE' })
    expect(proposerValidations([refuse], AUCUNE_DECISION, ['x']).nbProposes).toBe(0)
  })
})

describe('effet sur les scores (valeurs du serveur)', () => {
  const effet: EffetCorrection = {
    nbGroupesCorriges: 2,
    nbReponsesModifiees: 3,
    resteAExaminer: 0,
    participantsModifies: [
      { idParticipant: 1, pseudonyme: 'Capybara', ancienScore: 0, nouveauScore: 800 },
      { idParticipant: 2, pseudonyme: 'Zébulon', ancienScore: 1200, nouveauScore: 1000 },
      { idParticipant: 3, pseudonyme: 'Bitwise', ancienScore: 500, nouveauScore: 500 },
    ],
  }

  it('total : somme des écarts fournis par le serveur, négatifs compris', () => {
    expect(totalPointsGagnes(effet)).toBe(600)
    expect(totalPointsGagnes({ ...effet, participantsModifies: [] })).toBe(0)
  })

  it('sens de la variation d\'un participant', () => {
    expect(effet.participantsModifies.map(sensVariation)).toEqual(['HAUSSE', 'BAISSE', 'STABLE'])
  })
})
