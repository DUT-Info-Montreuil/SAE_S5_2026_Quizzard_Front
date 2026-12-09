import { describe, expect, it } from 'vitest'
import { ErreurHttp } from '../../../shared/http/ErreurHttp.ts'
import { lireErreurContenu, MESSAGES_CONTENU, repartirChamps } from './erreursContenu.ts'
import type { OperationContenu } from './erreursContenu.ts'

const erreur = (statut: number, code?: string, error = 'Message du back', champs?: Record<string, string>) =>
  new ErreurHttp(statut, { error, request_id: 'req-1', code, champs })

function message(e: unknown, operation: OperationContenu) {
  const decision = lireErreurContenu(e, operation)
  if (decision.decision !== 'AFFICHER') throw new Error('Erreur affichée attendue')
  return decision.erreur
}

describe('erreurs de l\'enregistrement du contenu (messages du dossier UC4, mot pour mot)', () => {
  it.each([
    [403, undefined, 'Action non autorisée.'],
    [400, 'REQUETE_INVALIDE', 'Certaines valeurs sont invalides.'],
    [400, undefined, 'Certaines valeurs sont invalides.'],
    [404, 'QUESTION_INTROUVABLE', 'Question introuvable : rechargez l\'éditeur.'],
    [404, 'IMAGE_INTROUVABLE', 'Image introuvable : ajoutez-la à nouveau.'],
    [409, 'QUIZ_EN_SEANCE', 'Ce quiz est en cours de séance : réessayez après sa clôture.'],
    [422, 'DUREE_INVALIDE', 'La durée va de 10 s à 10 min.'],
    [409, 'IMAGE_DEJA_RATTACHEE', 'Cette image illustre déjà une autre question.'],
    [422, 'MOTIF_INVALIDE', 'Ce motif n\'est pas une expression régulière valide.'],
    [500, 'ERREUR_SERVEUR', 'L\'enregistrement a échoué, réessayez.'],
  ] as const)('%i %s', (statut, code, attendu) => {
    expect(message(erreur(statut, code), 'ENREGISTRER').message).toBe(attendu)
  })

  it('CONTENU_INVALIDE : le message du back, propre à la règle', () => {
    expect(message(erreur(422, 'CONTENU_INVALIDE', '10 propositions au plus.'), 'ENREGISTRER').message)
      .toBe('10 propositions au plus.')
  })

  it('BAREME_INVALIDE : deux messages du dossier, selon le champ fautif', () => {
    expect(message(erreur(422, 'BAREME_INVALIDE', 'x', { pointsMax: 'x' }), 'ENREGISTRER').message)
      .toBe('Les points maximum vont de 0 à 2 000.')
    expect(message(erreur(422, 'BAREME_INVALIDE', 'x', { pointsPartiels: 'x' }), 'ENREGISTRER').message)
      .toBe('Pas de points partiels pour une réponse libre.')
    expect(message(erreur(422, 'BAREME_INVALIDE'), 'ENREGISTRER').message).toBe('Les points maximum vont de 0 à 2 000.')
  })

  it('le message ne vient jamais du back pour un code connu', () => {
    expect(message(erreur(409, 'QUIZ_EN_SEANCE', 'Autre texte'), 'ENREGISTRER').message)
      .toBe(MESSAGES_CONTENU.quizEnSeance)
  })

  it('« rechargez l\'éditeur » propose « Recharger » ; l\'identifiant de requête est gardé', () => {
    const e = message(erreur(404, 'QUESTION_INTROUVABLE'), 'ENREGISTRER')
    expect(e.action).toBe('RECHARGER')
    expect(e.requestId).toBe('req-1')
    expect(message(erreur(409, 'QUIZ_EN_SEANCE'), 'ENREGISTRER').action).toBe('AUCUNE')
  })

  it('401 : retour à l\'écran de connexion', () => {
    expect(lireErreurContenu(erreur(401), 'ENREGISTRER')).toEqual({ decision: 'CONNEXION' })
  })

  it('panne réseau ou réponse mal formée : message d\'échec de l\'opération, sans identifiant', () => {
    const panne = message(new TypeError('Failed to fetch'), 'ENREGISTRER')
    expect(panne).toMatchObject({ message: 'L\'enregistrement a échoué, réessayez.', requestId: null, action: 'AUCUNE' })
    expect(message(new Error('Réponse mal formée'), 'TELEVERSER').message).toBe('L\'envoi de l\'image a échoué, réessayez.')
  })
})

describe('erreurs du téléversement de l\'image (messages du dossier UC4)', () => {
  it.each([
    [413, 'IMAGE_TROP_VOLUMINEUSE', 'L\'image dépasse 2 Mo.'],
    [415, 'IMAGE_TYPE_INVALIDE', 'Formats acceptés : PNG, JPEG ou WebP.'],
    [422, 'IMAGE_ILLISIBLE', 'L\'image est illisible.'],
    [500, 'ERREUR_SERVEUR', 'L\'envoi de l\'image a échoué, réessayez.'],
  ] as const)('%i %s', (statut, code, attendu) => {
    expect(message(erreur(statut, code), 'TELEVERSER').message).toBe(attendu)
  })

  it('fichier absent : « La requête est mal formée. » (docs/API.md du back)', () => {
    expect(message(erreur(400), 'TELEVERSER').message).toBe('La requête est mal formée.')
  })
})

describe('autres lectures (textes provisoires)', () => {
  it('lecture du contenu, de l\'image et test d\'un motif : un message par opération', () => {
    expect(message(erreur(500), 'LIRE').message).toBe(MESSAGES_CONTENU.lectureEchouee)
    expect(message(erreur(500), 'LIRE_IMAGE').message).toBe(MESSAGES_CONTENU.lectureImageEchouee)
    expect(message(erreur(500), 'TESTER').message).toBe(MESSAGES_CONTENU.testEchoue)
    expect(message(erreur(422, 'MOTIF_INVALIDE'), 'TESTER').message).toBe(MESSAGES_CONTENU.motifInvalide)
  })
})

describe('champs fautifs d\'un 422', () => {
  const lignes = { propositions: [11, 12, 14], paires: [21, 22], motifs: [31] }

  it('l\'index du back est celui de la liste envoyée : il désigne la bonne ligne', () => {
    const { parLigne, generales } = repartirChamps({
      'propositions[2].libelle': 'Libellé trop long.',
      'paires[0].elementGauche': 'Élément trop long.',
      'motifs[0].motif': 'Motif invalide.',
    }, lignes)
    expect(parLigne).toEqual({ 14: 'Libellé trop long.', 21: 'Élément trop long.', 31: 'Motif invalide.' })
    expect(generales).toEqual([])
  })

  it('énoncé, liste entière ou index inconnu : message général, sans doublon', () => {
    const { parLigne, generales } = repartirChamps({
      enonce: '1 000 caractères au plus.',
      paires: 'Pas d\'élément en double.',
      'propositions[9].libelle': 'Pas d\'élément en double.',
    }, lignes)
    expect(parLigne).toEqual({})
    expect(generales).toEqual(['1 000 caractères au plus.', 'Pas d\'élément en double.'])
  })

  it('sans champs : rien', () => {
    expect(repartirChamps(undefined, lignes)).toEqual({ parLigne: {}, generales: [] })
  })
})
