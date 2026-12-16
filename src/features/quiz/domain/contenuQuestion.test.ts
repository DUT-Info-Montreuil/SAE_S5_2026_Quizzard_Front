import { describe, expect, it } from 'vitest'
import {
  completude, contenuDepuisServeur, contenuModifie, contenuVide, imagesDesReponses, MANQUE_BONNE_REPONSE, MANQUE_ENONCE, MANQUE_MOTIF,
  MANQUE_PAIRES, MANQUE_PROPOSITIONS, MOTIFS_MAX, PAIRES_MAX, preparerEnvoi, PROPOSITIONS_MAX, reduireContenu,
  reponsesSaisies,
} from './contenuQuestion.ts'
import type { ActionContenu, ContenuEdite } from './contenuQuestion.ts'

const appliquer = (c: ContenuEdite, ...actions: ActionContenu[]) => actions.reduce(reduireContenu, c)

/** QCM « LDAP / SMTP » enregistré, bonne réponse LDAP. */
function qcmRempli(): ContenuEdite {
  const base = contenuVide('QCM')
  const [a, b] = base.propositions
  return appliquer(base,
    { type: 'ENONCE', valeur: 'Quel protocole ?' },
    { type: 'PROPOSITION', id: a.id, libelle: 'LDAP' },
    { type: 'PROPOSITION', id: b.id, libelle: 'SMTP' },
    { type: 'BASCULER_CORRECTE', id: a.id })
}

describe('contenu vide et contenu du serveur', () => {
  it('un contenu vide a les lignes minimales de chaque type, avec des identifiants différents', () => {
    const c = contenuVide('QCM')
    expect(c).toMatchObject({ type: 'QCM', enonce: '', image: null })
    expect(c.propositions).toHaveLength(2)
    expect(c.paires).toHaveLength(2)
    expect(c.motifs).toHaveLength(1)
    const ids = [...c.propositions, ...c.paires, ...c.motifs].map((l) => l.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('le contenu du serveur est complété par des lignes vides, jamais envoyées', () => {
    const c = contenuDepuisServeur({
      type: 'QCM',
      enonce: 'Q',
      propositions: [{ libelle: 'LDAP', estCorrecte: true }],
      paires: [],
      motifs: [],
      image: { idImage: 31, largeur: 1200, hauteur: 800 },
    })
    expect(c.propositions.map((p) => p.libelle)).toEqual(['LDAP', ''])
    expect(c.image).toEqual({ idImage: 31, largeur: 1200, hauteur: 800 })
    expect(preparerEnvoi(c).corps.propositions).toEqual([{ libelle: 'LDAP', estCorrecte: true }])
  })
})

describe('actions de l\'éditeur', () => {
  it('changer de type vide les réponses de l\'ancien type et garde l\'énoncé et l\'image', () => {
    const image = { idImage: 31, largeur: 10, hauteur: 10 }
    const avant = appliquer(qcmRempli(), { type: 'IMAGE', valeur: image })
    const apres = reduireContenu(avant, { type: 'TYPE', valeur: 'REPONSE_LIBRE' })
    expect(apres.type).toBe('REPONSE_LIBRE')
    expect(apres.enonce).toBe('Quel protocole ?')
    expect(apres.image).toEqual(image)
    expect(apres.propositions.every((p) => p.libelle === '' && !p.correcte)).toBe(true)
    expect(reponsesSaisies(apres)).toBe(false)
    expect(reduireContenu(avant, { type: 'TYPE', valeur: 'QCM' })).toBe(avant)
  })

  it('propositions : de 2 à 4 lignes, une bonne réponse se coche et se décoche', () => {
    let c = contenuVide('QCM')
    for (let i = 0; i < 6; i++) c = reduireContenu(c, { type: 'AJOUTER_PROPOSITION' })
    expect(c.propositions).toHaveLength(PROPOSITIONS_MAX)
    for (const p of [...c.propositions]) c = reduireContenu(c, { type: 'RETIRER_PROPOSITION', id: p.id })
    expect(c.propositions).toHaveLength(2)
    const id = c.propositions[0].id
    const cochee = reduireContenu(c, { type: 'BASCULER_CORRECTE', id })
    expect(cochee.propositions[0].correcte).toBe(true)
    expect(reduireContenu(cochee, { type: 'BASCULER_CORRECTE', id }).propositions[0].correcte).toBe(false)
  })

  it('paires : de 2 à 10 lignes ; motifs : de 1 à 20 lignes, mode simple par défaut', () => {
    let c = contenuVide('POINTS_A_RELIER')
    for (let i = 0; i < 12; i++) c = reduireContenu(c, { type: 'AJOUTER_PAIRE' })
    expect(c.paires).toHaveLength(PAIRES_MAX)
    const deux = contenuVide('POINTS_A_RELIER')
    expect(reduireContenu(deux, { type: 'RETIRER_PAIRE', id: deux.paires[0].id })).toBe(deux)

    let libre = contenuVide('REPONSE_LIBRE')
    expect(libre.motifs[0].mode).toBe('SIMPLE')
    for (let i = 0; i < 25; i++) libre = reduireContenu(libre, { type: 'AJOUTER_MOTIF' })
    expect(libre.motifs).toHaveLength(MOTIFS_MAX)
    const un = contenuVide('REPONSE_LIBRE')
    expect(reduireContenu(un, { type: 'RETIRER_MOTIF', id: un.motifs[0].id })).toBe(un)
    const regex = reduireContenu(un, { type: 'MODE_MOTIF', id: un.motifs[0].id, mode: 'REGEX' })
    expect(regex.motifs[0].mode).toBe('REGEX')
  })
})

describe('contenu envoyé', () => {
  it('QCM : seule la liste des propositions part, rognée, sans les lignes vides', () => {
    const c = appliquer(qcmRempli(), { type: 'AJOUTER_PROPOSITION' })
    const [a] = c.propositions
    const avecEspaces = reduireContenu(c, { type: 'PROPOSITION', id: a.id, libelle: '  LDAP  ' })
    const { corps, lignes } = preparerEnvoi(avecEspaces)
    expect(corps).toEqual({
      type: 'QCM',
      enonce: 'Quel protocole ?',
      propositions: [{ libelle: 'LDAP', estCorrecte: true }, { libelle: 'SMTP', estCorrecte: false }],
      idImage: null,
    })
    expect(corps).not.toHaveProperty('paires')
    expect(corps).not.toHaveProperty('motifs')
    expect(lignes.propositions).toEqual([c.propositions[0].id, c.propositions[1].id])
  })

  it('une proposition vide cochée n\'est pas envoyée', () => {
    const c = qcmRempli()
    const vide = reduireContenu(c, { type: 'AJOUTER_PROPOSITION' })
    const cochee = reduireContenu(vide, { type: 'BASCULER_CORRECTE', id: vide.propositions[2].id })
    expect(preparerEnvoi(cochee).corps.propositions).toHaveLength(2)
  })

  it('points à relier : une paire à moitié remplie est envoyée pour que le serveur la désigne', () => {
    const c = contenuVide('POINTS_A_RELIER')
    const [p1, p2] = c.paires
    const saisie = appliquer(c,
      { type: 'PAIRE', id: p1.id, cote: 'gauche', valeur: 'Java' },
      { type: 'PAIRE', id: p1.id, cote: 'droite', valeur: 'Objet' },
      { type: 'PAIRE', id: p2.id, cote: 'gauche', valeur: 'Haskell' })
    const { corps, lignes } = preparerEnvoi(saisie)
    expect(corps.paires).toEqual([
      { elementGauche: 'Java', elementDroit: 'Objet' },
      { elementGauche: 'Haskell', elementDroit: '' },
    ])
    expect(lignes.paires).toEqual([p1.id, p2.id])
  })

  it('réponse libre : les motifs portent leur mode ; l\'image part avec son identifiant', () => {
    const c = contenuVide('REPONSE_LIBRE')
    const saisie = appliquer(c,
      { type: 'MOTIF', id: c.motifs[0].id, valeur: ' t[cr]p ' },
      { type: 'MODE_MOTIF', id: c.motifs[0].id, mode: 'REGEX' },
      { type: 'IMAGE', valeur: { idImage: 31, largeur: 1, hauteur: 1 } })
    expect(preparerEnvoi(saisie).corps).toEqual({
      type: 'REPONSE_LIBRE',
      enonce: '',
      motifs: [{ motif: 't[cr]p', modeMotif: 'REGEX' }],
      idImage: 31,
    })
  })

  it('« modifié » ignore les lignes vides et les espaces autour, et voit un vrai changement', () => {
    const enregistre = qcmRempli()
    const identique = appliquer(enregistre, { type: 'AJOUTER_PROPOSITION' })
    const rogne = reduireContenu(identique, { type: 'ENONCE', valeur: ' Quel protocole ? ' })
    expect(contenuModifie(rogne, enregistre)).toBe(false)
    expect(contenuModifie(reduireContenu(enregistre, { type: 'ENONCE', valeur: 'Autre' }), enregistre)).toBe(true)
    expect(contenuModifie(reduireContenu(enregistre, { type: 'BASCULER_CORRECTE', id: enregistre.propositions[1].id }), enregistre)).toBe(true)
    expect(contenuModifie(appliquer(enregistre, { type: 'IMAGE', valeur: { idImage: 1, largeur: 1, hauteur: 1 } }), enregistre)).toBe(true)
    // Un changement de type vers un type vide n'est pas « modifié » si le contenu envoyé reste le même type.
    expect(contenuModifie(reduireContenu(enregistre, { type: 'TYPE', valeur: 'POINTS_A_RELIER' }), enregistre)).toBe(true)
  })

  it('les réponses saisies sont celles du type affiché', () => {
    expect(reponsesSaisies(contenuVide('QCM'))).toBe(false)
    expect(reponsesSaisies(qcmRempli())).toBe(true)
  })
})

describe('complétude (mêmes règles et mêmes phrases que le back)', () => {
  it('QCM : énoncé, 2 propositions et 1 bonne réponse', () => {
    expect(completude(contenuVide('QCM'))).toEqual({
      complete: false,
      manques: [MANQUE_ENONCE, MANQUE_PROPOSITIONS, MANQUE_BONNE_REPONSE],
    })
    const c = qcmRempli()
    expect(completude(c)).toEqual({ complete: true, manques: [] })
    expect(completude(reduireContenu(c, { type: 'BASCULER_CORRECTE', id: c.propositions[0].id })).manques)
      .toEqual([MANQUE_BONNE_REPONSE])
    expect(completude(reduireContenu(c, { type: 'PROPOSITION', id: c.propositions[1].id, libelle: '  ' })).manques)
      .toEqual([MANQUE_PROPOSITIONS])
  })

  it('points à relier : 2 paires ; réponse libre : 1 motif', () => {
    const relier = reduireContenu(contenuVide('POINTS_A_RELIER'), { type: 'ENONCE', valeur: 'Relie.' })
    expect(completude(relier).manques).toEqual([MANQUE_PAIRES])
    const libre = reduireContenu(contenuVide('REPONSE_LIBRE'), { type: 'ENONCE', valeur: 'Mot-clé ?' })
    expect(completude(libre).manques).toEqual([MANQUE_MOTIF])
    expect(completude(reduireContenu(libre, { type: 'MOTIF', id: libre.motifs[0].id, valeur: 'final' })).complete).toBe(true)
  })
})

describe('images des réponses (QUIZZARD-147)', () => {
  const IMAGE = { idImage: 32, largeur: 600, hauteur: 400 }
  const IMAGE_2 = { idImage: 33, largeur: 300, hauteur: 300 }

  it('du serveur : image d\'une proposition, images gauche et droite d\'une paire ; absentes → null', () => {
    const c = contenuDepuisServeur({
      type: 'QCM', enonce: 'Q', image: null, motifs: [],
      propositions: [{ libelle: '', estCorrecte: true, image: IMAGE }, { libelle: 'SMTP', estCorrecte: false }],
      paires: [{ elementGauche: 'A', elementDroit: '', imageDroite: IMAGE_2 }],
    })
    expect(c.propositions.map((p) => p.image)).toEqual([IMAGE, null])
    expect(c.paires[0]).toMatchObject({ imageGauche: null, imageDroite: IMAGE_2 })
    expect(imagesDesReponses(c)).toEqual([IMAGE, IMAGE_2])
  })

  it('QCM : une proposition qui n\'a qu\'une image part avec un libellé vide et son `idImage` ; sans image, pas de champ', () => {
    const base = qcmRempli()
    const [, b] = base.propositions
    const c = appliquer(base,
      { type: 'PROPOSITION', id: b.id, libelle: '' },
      { type: 'IMAGE_REPONSE', cible: { genre: 'PROPOSITION', id: b.id }, valeur: IMAGE })
    expect(preparerEnvoi(c).corps.propositions).toEqual([
      { libelle: 'LDAP', estCorrecte: true },
      { libelle: '', estCorrecte: false, idImage: 32 },
    ])
    // Une réponse qui n'a qu'une image compte comme remplie pour lancer le quiz.
    expect(completude(c).complete).toBe(true)
  })

  it('image retirée : le champ n\'est plus envoyé ; la saisie redevient celle du serveur', () => {
    const base = qcmRempli()
    const [a] = base.propositions
    const cible = { genre: 'PROPOSITION', id: a.id } as const
    const avec = appliquer(base, { type: 'IMAGE_REPONSE', cible, valeur: IMAGE })
    expect(contenuModifie(avec, base)).toBe(true)
    const sans = appliquer(avec, { type: 'IMAGE_REPONSE', cible, valeur: null })
    expect(preparerEnvoi(sans).corps.propositions?.[0]).toEqual({ libelle: 'LDAP', estCorrecte: true })
    expect(contenuModifie(sans, base)).toBe(false)
  })

  it('points à relier : images gauche et droite envoyées ; une paire faite d\'images seules est gardée', () => {
    const base = contenuVide('POINTS_A_RELIER')
    const [p1] = base.paires
    const c = appliquer(base,
      { type: 'IMAGE_REPONSE', cible: { genre: 'PAIRE', id: p1.id, cote: 'gauche' }, valeur: IMAGE },
      { type: 'IMAGE_REPONSE', cible: { genre: 'PAIRE', id: p1.id, cote: 'droite' }, valeur: IMAGE_2 })
    const { corps, lignes } = preparerEnvoi(c)
    expect(corps.paires).toEqual([{ elementGauche: '', elementDroit: '', idImageGauche: 32, idImageDroite: 33 }])
    expect(lignes.paires).toEqual([p1.id])
  })

  it('changer de type retire les images des réponses, garde celle de la question', () => {
    const base = qcmRempli()
    const c = appliquer(base,
      { type: 'IMAGE', valeur: IMAGE_2 },
      { type: 'IMAGE_REPONSE', cible: { genre: 'PROPOSITION', id: base.propositions[0].id }, valeur: IMAGE },
      { type: 'TYPE', valeur: 'POINTS_A_RELIER' })
    expect(imagesDesReponses(c)).toEqual([])
    expect(c.image).toEqual(IMAGE_2)
  })
})
