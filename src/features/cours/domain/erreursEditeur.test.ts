// Table des erreurs : UC3, tableau « Cas d'erreur » ; plan UC3, §4.
import { describe, expect, it } from 'vitest'
import {
  MESSAGE_CHARGEMENT_PROVISOIRE,
  MESSAGE_LISTE_CLASSEMENTS,
  erreurReseauInsertion,
  lireErreurChargement,
  lireErreurInsertion,
  lireErreurListeClassements,
  lireErreurModification,
} from './erreursEditeur.ts'

const CAS_UC3 = [
  { code: 'REQUETE_INVALIDE', statut: 400, message: 'Requête invalide, rechargez l\'éditeur.', action: 'RECHARGER', bloquer: false },
  { code: 'COURS_INTROUVABLE', statut: 404, message: 'Cours introuvable.', action: 'AUCUNE', bloquer: false },
  { code: 'COURS_ARCHIVE', statut: 409, message: 'Ce cours est archivé : il n\'est plus modifiable.', action: 'AUCUNE', bloquer: false },
  {
    code: 'VERSION_PERIMEE',
    statut: 409,
    message: 'Une nouvelle version du cours a été importée : rechargez l\'éditeur.',
    action: 'RECHARGER',
    bloquer: true,
  },
  { code: 'EMPLACEMENT_INVALIDE', statut: 422, message: 'Emplacement invalide : rechargez l\'éditeur.', action: 'RECHARGER', bloquer: true },
  { code: 'QUIZ_INTROUVABLE', statut: 404, message: 'Quiz introuvable.', action: 'AUCUNE', bloquer: false },
  {
    code: 'QUIZ_EN_SEANCE',
    statut: 409,
    message: 'Ce quiz est en cours de séance : réessayez après sa clôture.',
    action: 'AUCUNE',
    bloquer: false,
  },
  { code: 'ERREUR_SERVEUR', statut: 500, message: 'L\'insertion a échoué, réessayez.', action: 'AUCUNE', bloquer: false },
] as const

const MESSAGE_SERVEUR = 'L\'insertion a échoué, réessayez.'

describe('table des erreurs de l\'insertion', () => {
  it.each(CAS_UC3)('$code ($statut) : message exact de l\'UC3, bandeau, action et blocage du §4', (cas) => {
    // Le `error` du back n'est jamais affiché pour un code connu (D13).
    expect(lireErreurInsertion({ statut: cas.statut, code: cas.code, error: 'Certaines valeurs sont invalides.' })).toEqual({
      message: cas.message,
      affichage: 'BANDEAU',
      action: cas.action,
      bloquer: cas.bloquer,
    })
  })

  it('« Recharger » exactement quand le message dit « rechargez l\'éditeur »', () => {
    for (const cas of CAS_UC3) {
      expect(cas.action === 'RECHARGER').toBe(cas.message.includes('rechargez l\'éditeur'))
    }
  })

  it('401 : redirection vers la connexion, sans message', () => {
    expect(lireErreurInsertion({ statut: 401, error: null })).toEqual({
      message: null,
      affichage: 'REDIRECTION',
      action: 'AUCUNE',
      bloquer: false,
    })
  })

  it('403 : « Action non autorisée. », boutons réactivés', () => {
    expect(lireErreurInsertion({ statut: 403, error: 'Forbidden' })).toEqual({
      message: 'Action non autorisée.',
      affichage: 'BANDEAU',
      action: 'AUCUNE',
      bloquer: false,
    })
  })

  describe('replis sans code connu', () => {
    it('400 sans code : ligne REQUETE_INVALIDE', () => {
      expect(lireErreurInsertion({ statut: 400, error: null }).message).toBe('Requête invalide, rechargez l\'éditeur.')
    })

    it('5xx sans code (ou code inconnu) : ligne ERREUR_SERVEUR', () => {
      expect(lireErreurInsertion({ statut: 500, error: 'Erreur interne.' }).message).toBe(MESSAGE_SERVEUR)
      expect(lireErreurInsertion({ statut: 503, code: 'INCONNU', error: null }).message).toBe(MESSAGE_SERVEUR)
    })

    it.each([404, 409, 422])('%i sans code : `error` du back, boutons réactivés', (statut) => {
      expect(lireErreurInsertion({ statut, error: 'Cette opération entre en conflit.' })).toEqual({
        message: 'Cette opération entre en conflit.',
        affichage: 'BANDEAU',
        action: 'AUCUNE',
        bloquer: false,
      })
    })

    it.each([404, 409, 422])('%i sans code ni `error` : message ERREUR_SERVEUR', (statut) => {
      expect(lireErreurInsertion({ statut, error: null }).message).toBe(MESSAGE_SERVEUR)
    })

    it('panne réseau : message ERREUR_SERVEUR, « Recharger », boutons réactivés', () => {
      expect(erreurReseauInsertion()).toEqual({
        message: MESSAGE_SERVEUR,
        affichage: 'BANDEAU',
        action: 'RECHARGER',
        bloquer: false,
      })
    })
  })
})

describe('erreurs du chargement', () => {
  it('401 : redirection', () => {
    expect(lireErreurChargement({ statut: 401, error: null }).affichage).toBe('REDIRECTION')
  })

  it('404 : « Cours introuvable. » et « Recharger »', () => {
    const erreur = lireErreurChargement({ statut: 404, error: 'Ressource introuvable.', request_id: 'r1' })
    expect(erreur).toMatchObject({ message: 'Cours introuvable.', affichage: 'BANDEAU', action: 'RECHARGER', requestId: 'r1' })
  })

  it.each([
    ['VERSION_INTROUVABLE', 'Version introuvable.'],
    ['FICHIER_INTROUVABLE', 'Le fichier de cette version n\'est plus disponible.'],
  ])('404 %s : `error` du back, pas « Cours introuvable. »', (code, error) => {
    expect(lireErreurChargement({ statut: 404, code, error, request_id: 'r3' })).toMatchObject({
      message: error,
      action: 'RECHARGER',
      requestId: 'r3',
    })
  })

  it('autre : `error` du back et request_id, sinon texte provisoire ; toujours « Recharger »', () => {
    expect(lireErreurChargement({ statut: 500, error: 'Panne.', request_id: 'r2' })).toMatchObject({
      message: 'Panne.',
      action: 'RECHARGER',
      requestId: 'r2',
    })
    expect(lireErreurChargement(null)).toMatchObject({
      message: MESSAGE_CHARGEMENT_PROVISOIRE,
      action: 'RECHARGER',
      requestId: null,
    })
  })
})

describe('erreurs du retrait et du déplacement', () => {
  it('codes de l\'UC3 : même message (QUIZ_EN_SEANCE, VERSION_PERIMEE bloque)', () => {
    expect(lireErreurModification({ statut: 409, code: 'QUIZ_EN_SEANCE', error: null }).message)
      .toBe('Ce quiz est en cours de séance : réessayez après sa clôture.')
    expect(lireErreurModification({ statut: 409, code: 'VERSION_PERIMEE', error: null }).bloquer).toBe(true)
  })

  it('PAGE_INTROUVABLE et 500 : `error` du back, jamais « L\'insertion a échoué » ; sans `error`, texte provisoire', () => {
    expect(lireErreurModification({ statut: 404, code: 'PAGE_INTROUVABLE', error: 'Page introuvable.' }).message)
      .toBe('Page introuvable.')
    expect(lireErreurModification({ statut: 500, error: 'Erreur interne.' }).message).toBe('Erreur interne.')
    expect(lireErreurModification({ statut: 500, error: null }).message)
      .toBe('La modification de la page a échoué, réessayez.')
  })
})

// UC11 : dossier de conception, §4.14.1 (« Cas d'erreur de l'insertion »).
describe('table des erreurs de l\'insertion d\'un classement (UC11)', () => {
  const CAS_UC11 = [
    { code: 'COURS_INTROUVABLE', statut: 404, message: 'Cours introuvable.', action: 'AUCUNE', bloquer: false },
    { code: 'COURS_ARCHIVE', statut: 409, message: 'Ce cours est archivé : il n\'est plus modifiable.', action: 'AUCUNE', bloquer: false },
    {
      code: 'VERSION_PERIMEE',
      statut: 409,
      message: 'Une nouvelle version du cours a été importée : rechargez l\'éditeur.',
      action: 'RECHARGER',
      bloquer: true,
    },
    { code: 'EMPLACEMENT_INVALIDE', statut: 422, message: 'Emplacement invalide : rechargez l\'éditeur.', action: 'RECHARGER', bloquer: true },
    { code: 'CLASSEMENT_INTROUVABLE', statut: 404, message: 'Classement introuvable.', action: 'AUCUNE', bloquer: false },
    { code: 'ERREUR_SERVEUR', statut: 500, message: 'L\'insertion a échoué, réessayez.', action: 'AUCUNE', bloquer: false },
  ] as const

  it.each(CAS_UC11)('$code ($statut) : message exact du dossier, action et blocage', (cas) => {
    // Le `error` du back n'est jamais affiché pour un code connu (D13).
    expect(lireErreurInsertion({ statut: cas.statut, code: cas.code, error: 'texte du back' }, 'CLASSEMENT')).toEqual({
      message: cas.message,
      affichage: 'BANDEAU',
      action: cas.action,
      bloquer: cas.bloquer,
    })
  })

  it('400 REQUETE_INVALIDE : « Certaines valeurs sont invalides. », et non le message de l\'UC3 ; pas de « Recharger »', () => {
    expect(lireErreurInsertion({ statut: 400, code: 'REQUETE_INVALIDE', error: null }, 'CLASSEMENT')).toEqual({
      message: 'Certaines valeurs sont invalides.',
      affichage: 'BANDEAU',
      action: 'AUCUNE',
      bloquer: false,
    })
  })

  it('400 sans code (JSON illisible) : « La requête est mal formée. »', () => {
    expect(lireErreurInsertion({ statut: 400, error: 'Requête illisible.' }, 'CLASSEMENT').message).toBe('La requête est mal formée.')
  })

  it('401 et 403 : comme pour un quiz', () => {
    expect(lireErreurInsertion({ statut: 401, error: null }, 'CLASSEMENT').affichage).toBe('REDIRECTION')
    expect(lireErreurInsertion({ statut: 403, error: null }, 'CLASSEMENT').message).toBe('Action non autorisée.')
  })

  it('l\'UC3 est inchangée : un quiz garde « Requête invalide, rechargez l\'éditeur. »', () => {
    expect(lireErreurInsertion({ statut: 400, code: 'REQUETE_INVALIDE', error: null }).message)
      .toBe('Requête invalide, rechargez l\'éditeur.')
    expect(lireErreurInsertion({ statut: 400, code: 'REQUETE_INVALIDE', error: null }, 'QUIZ').message)
      .toBe('Requête invalide, rechargez l\'éditeur.')
  })

  it('replis sans code connu : comme pour un quiz (`error` du back, sinon ERREUR_SERVEUR)', () => {
    expect(lireErreurInsertion({ statut: 422, error: 'Détail.' }, 'CLASSEMENT').message).toBe('Détail.')
    expect(lireErreurInsertion({ statut: 503, error: null }, 'CLASSEMENT').message).toBe('L\'insertion a échoué, réessayez.')
  })
})

describe('erreurs de la liste des classements du dialogue (UC11, plan D7)', () => {
  it('401 : session expirée, l\'éditeur renvoie vers la connexion', () => {
    expect(lireErreurListeClassements({ statut: 401, error: null }).sessionExpiree).toBe(true)
  })

  it('autre erreur : `error` du back et identifiant de requête, « Réessayer » proposé par le dialogue', () => {
    expect(lireErreurListeClassements({ statut: 500, error: 'Erreur du serveur.', request_id: 'r9' })).toEqual({
      sessionExpiree: false,
      message: 'Erreur du serveur.',
      requestId: 'r9',
    })
  })

  it('sans `error` ou sans réponse du serveur : texte provisoire', () => {
    expect(lireErreurListeClassements({ statut: 404, error: null })).toMatchObject({ message: MESSAGE_LISTE_CLASSEMENTS })
    expect(lireErreurListeClassements(null)).toEqual({ sessionExpiree: false, message: MESSAGE_LISTE_CLASSEMENTS, requestId: null })
  })
})
