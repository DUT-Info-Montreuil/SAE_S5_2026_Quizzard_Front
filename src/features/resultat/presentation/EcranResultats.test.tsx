// Écran E10 « Résultats de la séance » (UC17) : cahier des charges §5.2.8 (éléments 1 à 5), plan UC17, D4 à D15. Fausses
// routes injectées, aucun réseau.
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { ErreurHttp } from '../../../shared/http/ErreurHttp.ts'
import type { ApiResultats } from '../application/useResultatsCours.ts'
import type { ParticipantResultat, QuestionResultat, ResultatsSeance, SeanceResumee } from '../domain/resultat.ts'
import { EcranResultats } from './EcranResultats.tsx'

// jest-dom normalise les espaces, insécables comprises : les attentes s'écrivent avec des espaces simples (l'espace
// insécable est vérifiée dans domain/formats.test.ts).

const S_NOTEE: SeanceResumee = { idSession: 31, dateCloture: '2026-10-06T10:15:00+02:00', idQuiz: 7, titreQuiz: 'Quiz 1', estNote: true, nbParticipants: 3 }
const S_LIBRE: SeanceResumee = { idSession: 32, dateCloture: '2026-10-13T14:00:00+02:00', idQuiz: 8, titreQuiz: 'Quiz 2', estNote: false, nbParticipants: 2 }
const S_ANCIENNE: SeanceResumee = { idSession: 12, dateCloture: '2025-12-02T16:45:00+01:00', idQuiz: 3, titreQuiz: 'Révision', estNote: false, nbParticipants: 1 }

const QUESTIONS: QuestionResultat[] = [
  { idQuestion: 1, position: 1, enonce: 'Quelle structure garantit un accès en O(1) ?', type: 'QCM', tauxReussite: 0.66, tempsMoyenMs: 14_000,
    repartition: [{ cle: 'A', libelle: 'Tableau', nombre: 3 }, { cle: 'B', libelle: 'Liste', nombre: 20 }, { cle: 'C', libelle: 'Pile', nombre: 0 }] },
  { idQuestion: 2, position: 2, enonce: 'Expliquez le polymorphisme', type: 'REPONSE_LIBRE', tauxReussite: 0.41, tempsMoyenMs: 38_000,
    repartition: [{ cle: 'ACCEPTEES', libelle: 'Acceptées', nombre: 14 }, { cle: 'A_EXAMINER', libelle: 'À examiner', nombre: 6 }, { cle: 'REFUSEES', libelle: 'Refusées', nombre: 2 }] },
  { idQuestion: 3, position: 3, enonce: 'Reliez chaque pattern à son intention', type: 'POINTS_A_RELIER', tauxReussite: null, tempsMoyenMs: null,
    repartition: [{ cle: 'TOUTES', libelle: 'Toutes les paires', nombre: 0 }, { cle: 'PARTIEL', libelle: 'Partiel', nombre: 0 }] },
]

const participant = (plus: Partial<ParticipantResultat>): ParticipantResultat => ({
  rang: 1, idParticipant: 1, pseudonyme: 'Capybara', identite: null, identiteVerifiee: true,
  points: [{ idQuestion: 1, points: 1000 }, { idQuestion: 2, points: 900 }, { idQuestion: 3, points: 2920 }], total: 4820, ...plus,
})

const PARTICIPANTS_NOTES: ParticipantResultat[] = [
  participant({ rang: 1, idParticipant: 304, pseudonyme: 'Capybara', identite: 'Camille Roux (croux)' }),
  participant({ rang: 2, idParticipant: 305, pseudonyme: 'NullPointer', identite: 'Sarah Lopez (slopez)', identiteVerifiee: false, total: 3980,
    points: [{ idQuestion: 1, points: 760 }, { idQuestion: 2, points: 620 }, { idQuestion: 3, points: 2600 }] }),
  participant({ rang: 3, idParticipant: 306, pseudonyme: 'Zébulon', identite: 'Hugo Delmas (hdelmas)', total: 3764,
    points: [{ idQuestion: 1, points: 700 }, { idQuestion: 2, points: 550 }, { idQuestion: 3, points: 2514 }] }),
]

const resultats = (seance: SeanceResumee, plus: Partial<ResultatsSeance> = {}): ResultatsSeance => ({
  idSession: seance.idSession, titreQuiz: seance.titreQuiz, dateCloture: seance.dateCloture, estNote: seance.estNote,
  nbQuestions: QUESTIONS.length, nbParticipants: seance.nbParticipants, nbReponsesAExaminer: 0,
  synthese: { reussiteMoyenne: 0.53, scoreMoyen: 3214, tempsMoyenMs: 31_000 }, questions: QUESTIONS,
  participants: seance.estNote
    ? PARTICIPANTS_NOTES
    // Quiz non noté : le back met `identiteVerifiee` à faux pour tous (entrée sans compte).
    : PARTICIPANTS_NOTES.map((p) => ({ ...p, identite: null, identiteVerifiee: false })),
  ...plus,
})

function fausseApi(surcharge: Partial<ApiResultats> = {}, seances = [S_NOTEE, S_LIBRE, S_ANCIENNE]) {
  const parDefaut = {
    listerSeances: vi.fn<ApiResultats['listerSeances']>(async () => seances),
    lireResultats: vi.fn<ApiResultats['lireResultats']>(async (id) => {
      const s = seances.find((x) => x.idSession === id)!
      return resultats(s, s === S_NOTEE ? { nbReponsesAExaminer: 12 } : {})
    }),
  }
  return { ...parDefaut, ...surcharge } as typeof parDefaut
}

function afficher(api = fausseApi(), props: Partial<Parameters<typeof EcranResultats>[0]> = {}) {
  const onNonConnecte = vi.fn()
  render(
    <MemoryRouter>
      <EcranResultats idCours={4} titreCours="CM 1 Programmation avancée" onNonConnecte={onNonConnecte} api={api} {...props} />
    </MemoryRouter>,
  )
  return { api, onNonConnecte }
}

/** Attend l'affichage d'une séance (son titre). */
const attendreSeance = (date: string) => screen.findByRole('heading', { level: 2, name: `Séance du ${date}` })
const tableauParticipants = () => screen.getByRole('region', { name: 'Résultats par participant' })

describe('en-tête et états', () => {
  it('« Résultats · titre du cours », retour aux cours ; chargement annoncé', async () => {
    afficher()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Résultats · CM 1 Programmation avancée')
    expect(screen.getByRole('link', { name: 'Séances' })).toHaveAttribute('href', '/cours/4/resultats')
    expect(screen.getByText('Chargement des séances…')).toHaveAttribute('role', 'status')
    await attendreSeance('13 octobre')
  })

  it('titre du cours inconnu : « Résultats » seul ; cours archivé : étiquette « Cours archivé » (D15)', async () => {
    afficher(fausseApi(), { titreCours: null, archive: true })
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Résultats')
    expect(screen.getByText('Cours archivé')).toBeInTheDocument()
    await attendreSeance('13 octobre')
  })

  it('cours sans séance terminée : message, aucun filtre', async () => {
    afficher(fausseApi({}, []))
    expect(await screen.findByText('Aucune séance terminée pour ce cours.')).toBeInTheDocument()
    expect(screen.queryByRole('search')).toBeNull()
  })

  it('erreur de la liste : message du dossier, référence de la requête et « Réessayer »', async () => {
    const api = fausseApi()
    api.listerSeances.mockRejectedValueOnce(new ErreurHttp(500, { error: 'x', request_id: 'req-77', code: 'ERREUR_SERVEUR' }))
    afficher(api)
    const alerte = await screen.findByRole('alert')
    expect(alerte).toHaveTextContent('Les résultats n\'ont pas pu être chargés, réessayez.')
    expect(alerte).toHaveTextContent('Référence : req-77')
    await userEvent.click(within(alerte).getByRole('button', { name: 'Réessayer' }))
    await attendreSeance('13 octobre')
    expect(api.listerSeances).toHaveBeenCalledTimes(2)
  })

  it('cours introuvable (404) : « Cours introuvable. » et « Retour à mes cours »', async () => {
    afficher(fausseApi({ listerSeances: vi.fn(async () => { throw new ErreurHttp(404, { error: 'x', request_id: 'r', code: 'COURS_INTROUVABLE' }) }) }))
    const alerte = await screen.findByRole('alert')
    expect(alerte).toHaveTextContent('Cours introuvable.')
    expect(within(alerte).getByRole('link', { name: 'Retour à mes cours' })).toHaveAttribute('href', '/cours')
    expect(within(alerte).queryByRole('button')).toBeNull()
  })

  it('401 : onNonConnecte', async () => {
    const { onNonConnecte } = afficher(fausseApi({ listerSeances: vi.fn(async () => { throw new ErreurHttp(401, null) }) }))
    await waitFor(() => expect(onNonConnecte).toHaveBeenCalled())
  })
})

describe('élément 1 : séances du cours et filtres', () => {
  it('la séance la plus récente est ouverte ; le sélecteur donne date, heure, quiz, mode noté et participants', async () => {
    afficher()
    await attendreSeance('13 octobre')
    const choix = screen.getByRole('combobox', { name: 'Séance' })
    expect(choix).toHaveValue('32')
    const options = within(choix).getAllByRole('option').map((o) => o.textContent)
    expect(options).toEqual([
      '13 oct. · 14 h 00 · Quiz 2 · non noté · 2 participants',
      '6 oct. · 10 h 15 · Quiz 1 · noté · 3 participants',
      // L'année n'est écrite que pour une année différente de celle de la séance la plus récente.
      '2 déc. 2025 · 16 h 45 · Révision · non noté · 1 participant',
    ])
  })

  it('choisir une séance lit ses résultats, met le titre en focus et annonce le changement (D14)', async () => {
    const { api } = afficher()
    await attendreSeance('13 octobre')
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Séance' }), '31')
    const titre = await attendreSeance('6 octobre')
    await waitFor(() => expect(titre).toHaveFocus())
    expect(api.lireResultats).toHaveBeenLastCalledWith(31, expect.any(AbortSignal))
    const annonce = screen.getAllByRole('status').find((e) => e.getAttribute('aria-live') === 'polite')!
    expect(annonce).toHaveTextContent('Résultats de la séance du 6 octobre')
  })

  it('séance ouverte par ?seance= (idSeanceInitiale)', async () => {
    afficher(fausseApi(), { idSeanceInitiale: 31 })
    await attendreSeance('6 octobre')
  })

  it('filtre « Noté » : le sélecteur ne propose que les séances notées, la séance non notée est remplacée', async () => {
    afficher()
    await attendreSeance('13 octobre')
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Quiz noté' }), 'NOTEES')
    await attendreSeance('6 octobre')
    expect(within(screen.getByRole('combobox', { name: 'Séance' })).getAllByRole('option')).toHaveLength(1)
  })

  it('filtre « Date » : jours qui ont une séance ; combiné avec « Noté »', async () => {
    afficher()
    await attendreSeance('13 octobre')
    const date = screen.getByRole('combobox', { name: 'Date' })
    expect(within(date).getAllByRole('option').map((o) => o.textContent)).toEqual(['Toutes les dates', '13 oct.', '6 oct.', '2 déc. 2025'])
    await userEvent.selectOptions(date, '2025-12-02')
    await attendreSeance('2 décembre')
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Quiz noté' }), 'NOTEES')
    // Aucune séance notée le 2 décembre : le jour n'est plus proposé et est abandonné.
    expect(screen.getByRole('combobox', { name: 'Date' })).toHaveValue('')
    await attendreSeance('6 octobre')
  })

  it('filtres sans résultat : message, aucune lecture de résultats ; liste vide du sélecteur', async () => {
    const api = fausseApi({}, [S_LIBRE])
    afficher(api)
    await attendreSeance('13 octobre')
    const lectures = api.lireResultats.mock.calls.length
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Quiz noté' }), 'NOTEES')
    expect(screen.getByText('Aucune séance ne correspond aux filtres.')).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Séance' })).toBeDisabled()
    expect(screen.queryByRole('heading', { level: 2 })).toBeNull()
    expect(api.lireResultats.mock.calls.length).toBe(lectures)
  })

  it('chaque contrôle a une étiquette', async () => {
    afficher()
    await attendreSeance('13 octobre')
    for (const nom of ['Quiz noté', 'Étudiant', 'Date', 'Séance']) {
      expect(within(screen.getByRole('search')).getByLabelText(nom)).toBeInTheDocument()
    }
  })
})

describe('séance affichée : résumé, cartes de synthèse, éléments 4 et 5', () => {
  it('titre, résumé, quatre cartes de la maquette avec les valeurs du back', async () => {
    afficher(fausseApi(), { idSeanceInitiale: 31 })
    await attendreSeance('6 octobre')
    expect(screen.getByText('3 questions · 3 participants · quiz noté')).toBeInTheDocument()
    const cartes = screen.getByText('Réussite moyenne').closest('dl')!
    expect(within(cartes).getByText('Réussite moyenne').nextElementSibling).toHaveTextContent(`53 %`)
    expect(within(cartes).getByText('Participants').nextElementSibling).toHaveTextContent('3')
    expect(within(cartes).getByText('Score moyen').nextElementSibling).toHaveTextContent(`3 214`)
    expect(within(cartes).getByText('Temps moyen par réponse').nextElementSibling).toHaveTextContent(`31 s`)
  })

  it('une carte sans valeur est masquée : le front n\'invente aucune moyenne (D7)', async () => {
    const api = fausseApi({
      lireResultats: vi.fn(async (id) => resultats(S_LIBRE, { idSession: id, synthese: { reussiteMoyenne: null, scoreMoyen: null, tempsMoyenMs: null } })),
    })
    afficher(api, { idSeanceInitiale: 32 })
    await attendreSeance('13 octobre')
    expect(screen.queryByText('Réussite moyenne')).toBeNull()
    expect(screen.queryByText('Score moyen')).toBeNull()
    expect(screen.queryByText('Temps moyen par réponse')).toBeNull()
    expect(screen.getByText('Participants')).toBeInTheDocument()
  })

  it('quiz noté avec 12 réponses à examiner : bandeau « non utilisable pour l\'évaluation » et bouton « 12 réponses libres à corriger » (D10)', async () => {
    afficher(fausseApi(), { idSeanceInitiale: 31 })
    await attendreSeance('6 octobre')
    expect(screen.getByText('Quiz noté non utilisable pour l\'évaluation : 12 réponses libres restent à examiner.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /12 réponses libres à corriger/ })).toBeInTheDocument()
  })

  it('quiz non noté, ou noté sans réponse à examiner : ni bandeau ni bouton « à corriger » ; « Exporter en CSV » toujours', async () => {
    afficher(fausseApi(), { idSeanceInitiale: 32 })
    await attendreSeance('13 octobre')
    expect(screen.queryByText(/non utilisable pour l'évaluation/)).toBeNull()
    expect(screen.queryByRole('button', { name: /à corriger/ })).toBeNull()
    expect(screen.getByRole('button', { name: /Exporter en CSV/ })).toBeInTheDocument()
  })

  it('éléments 4 et 5 : désactivés, avec l\'infobulle « À venir (UC16) » et « À venir (UC18) » ; aucune requête au clic', async () => {
    const { api } = afficher(fausseApi(), { idSeanceInitiale: 31 })
    await attendreSeance('6 octobre')
    const corriger = screen.getByRole('button', { name: /réponses libres à corriger/ })
    const exporter = screen.getByRole('button', { name: /Exporter en CSV/ })
    expect(corriger).toBeDisabled()
    expect(corriger).toHaveAttribute('title', 'À venir (UC16)')
    expect(corriger).toHaveAccessibleDescription('(À venir (UC16))')
    expect(exporter).toBeDisabled()
    expect(exporter).toHaveAttribute('title', 'À venir (UC18)')
    const lectures = api.lireResultats.mock.calls.length
    await userEvent.click(exporter)
    expect(api.lireResultats.mock.calls.length).toBe(lectures)
  })
})

describe('élément 2 : résultats par question', () => {
  it('une ligne par question : numéro, énoncé, type, taux de réussite, temps moyen', async () => {
    afficher(fausseApi(), { idSeanceInitiale: 31 })
    await attendreSeance('6 octobre')
    const lignes = within(screen.getByRole('table', { name: 'Résultats par question' })).getAllByRole('row').slice(1)
    expect(lignes).toHaveLength(3)
    expect(lignes[0]).toHaveTextContent('Question 1 : Quelle structure garantit un accès en O(1) ?')
    expect(lignes[0]).toHaveTextContent('QCM')
    expect(lignes[0]).toHaveTextContent(`66 %`)
    expect(lignes[0]).toHaveTextContent(`14 s`)
    expect(lignes[1]).toHaveTextContent('Libre')
    expect(lignes[2]).toHaveTextContent('Relier')
  })

  it('énoncé complet en infobulle (coupé sur une ligne par le CSS)', async () => {
    afficher(fausseApi(), { idSeanceInitiale: 31 })
    await attendreSeance('6 octobre')
    const tableau = screen.getByRole('table', { name: 'Résultats par question' })
    expect(within(tableau).getByTitle('Reliez chaque pattern à son intention')).toBeInTheDocument()
  })

  it('taux ou temps absents : un tiret, jamais « 0 % »', async () => {
    afficher(fausseApi(), { idSeanceInitiale: 31 })
    await attendreSeance('6 octobre')
    const ligne3 = within(screen.getByRole('table', { name: 'Résultats par question' })).getAllByRole('row')[3]
    expect(within(ligne3).getAllByText('—')).toHaveLength(2)
  })

  it('répartition : barre décrite aux lecteurs d\'écran avec chaque catégorie et son nombre (jamais la couleur seule)', async () => {
    afficher(fausseApi(), { idSeanceInitiale: 31 })
    await attendreSeance('6 octobre')
    expect(screen.getByRole('img', { name: 'A (Tableau) : 3, B (Liste) : 20, C (Pile) : 0' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: '14 acceptées, 6 à examiner, 2 refusées' })).toBeInTheDocument()
  })

  it('légende écrite : lettre et nombre (QCM), nombre et libellé (libre) ; segment vide omis ; aucune réponse : texte', async () => {
    afficher(fausseApi(), { idSeanceInitiale: 31 })
    await attendreSeance('6 octobre')
    const tableau = screen.getByRole('table', { name: 'Résultats par question' })
    expect(within(tableau).getByText('A : 3')).toBeInTheDocument()
    expect(within(tableau).getByText('B : 20')).toBeInTheDocument()
    expect(within(tableau).queryByText('C : 0')).toBeNull()
    expect(within(tableau).getByText('14 acceptées')).toBeInTheDocument()
    expect(within(tableau).getByText('Aucune réponse')).toBeInTheDocument()
  })

  it('largeurs des segments : somme de 100 %', async () => {
    afficher(fausseApi(), { idSeanceInitiale: 31 })
    await attendreSeance('6 octobre')
    const barre = screen.getByRole('img', { name: '14 acceptées, 6 à examiner, 2 refusées' })
    const largeurs = [...barre.children].map((s) => parseFloat((s as HTMLElement).style.width))
    expect(largeurs.reduce((a, b) => a + b, 0)).toBe(100)
  })
})

describe('élément 3 : résultats par participant', () => {
  it('quiz noté : rang, identité, pseudo, points par question, total (nombres à la française)', async () => {
    afficher(fausseApi(), { idSeanceInitiale: 31 })
    await attendreSeance('6 octobre')
    const tableau = within(tableauParticipants()).getByRole('table')
    const entetes = within(tableau).getAllByRole('columnheader').map((c) => c.textContent)
    expect(entetes).toEqual(['Rang', 'Identité', 'Pseudo', 'Q1Question 1', 'Q2Question 2', 'Q3Question 3', 'Total'])
    const premiere = within(tableau).getAllByRole('row')[1]
    expect(premiere).toHaveTextContent(`1Camille Roux (croux)Capybara1 0009002 9204 820`)
  })

  it('quiz non noté : pas de colonne Identité, jamais d\'identité dans la page, rien n\'est signalé « non vérifié »', async () => {
    afficher(fausseApi(), { idSeanceInitiale: 32 })
    await attendreSeance('13 octobre')
    const tableau = within(tableauParticipants()).getByRole('table')
    expect(within(tableau).queryByRole('columnheader', { name: 'Identité' })).toBeNull()
    expect(within(tableau).getByRole('columnheader', { name: 'Pseudo' })).toBeInTheDocument()
    expect(document.body.textContent).not.toMatch(/Camille|Roux|croux|Lopez|slopez/)
    // Le back met `identiteVerifiee` à faux pour tous en quiz non noté : aucune étiquette.
    expect(screen.queryByText('identité non vérifiée')).toBeNull()
  })

  it('quiz noté : seul le participant à identité non vérifiée est signalé, par une icône ET un texte', async () => {
    afficher(fausseApi(), { idSeanceInitiale: 31 })
    await attendreSeance('6 octobre')
    const etiquettes = screen.getAllByText('identité non vérifiée')
    expect(etiquettes).toHaveLength(1)
    expect(etiquettes[0].closest('tr')).toHaveTextContent('Sarah Lopez (slopez)')
    expect(etiquettes[0].closest('.etiquette-non-verifiee')!.querySelector('svg')).not.toBeNull()
  })

  it('tableau accessible : légende, en-têtes de colonnes, rang en en-tête de ligne, zone défilante au clavier', async () => {
    afficher(fausseApi(), { idSeanceInitiale: 31 })
    await attendreSeance('6 octobre')
    expect(screen.getByRole('table', { name: 'Résultats par participant' })).toBeInTheDocument()
    expect(tableauParticipants()).toHaveAttribute('tabindex', '0')
    expect(within(tableauParticipants()).getAllByRole('rowheader').map((c) => c.textContent)).toEqual(['1', '2', '3'])
  })

  it('l\'identifiant d\'un participant n\'est jamais affiché', async () => {
    afficher(fausseApi(), { idSeanceInitiale: 31 })
    await attendreSeance('6 octobre')
    expect(document.body.textContent).not.toMatch(/30[456]/)
  })

  it('« Étudiant… » filtre les lignes (pseudonyme ou identité, sans accents) et annonce « n sur N participants »', async () => {
    afficher(fausseApi(), { idSeanceInitiale: 31 })
    await attendreSeance('6 octobre')
    await userEvent.type(screen.getByRole('searchbox', { name: 'Étudiant' }), 'zebu')
    const lignes = within(tableauParticipants()).getAllByRole('row').slice(1)
    expect(lignes).toHaveLength(1)
    expect(lignes[0]).toHaveTextContent('Zébulon')
    expect(screen.getByText('1 sur 3 participants')).toBeInTheDocument()
    await userEvent.clear(screen.getByRole('searchbox', { name: 'Étudiant' }))
    await userEvent.type(screen.getByRole('searchbox', { name: 'Étudiant' }), 'slopez')
    expect(within(tableauParticipants()).getAllByRole('row')[1]).toHaveTextContent('NullPointer')
  })

  it('aucune correspondance : « Aucun étudiant ne correspond. » ; l\'écran reste utilisable', async () => {
    afficher(fausseApi(), { idSeanceInitiale: 31 })
    await attendreSeance('6 octobre')
    await userEvent.type(screen.getByRole('searchbox', { name: 'Étudiant' }), 'inconnu')
    expect(screen.getByText('Aucun étudiant ne correspond.')).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Séance' })).toBeEnabled()
  })

  it('séance sans participant : « Aucun participant dans cette séance. »', async () => {
    const api = fausseApi({ lireResultats: vi.fn(async () => resultats(S_LIBRE, { participants: [], nbParticipants: 0 })) })
    afficher(api, { idSeanceInitiale: 32 })
    await attendreSeance('13 octobre')
    expect(screen.getByText('Aucun participant dans cette séance.')).toBeInTheDocument()
  })

  it('300 participants sur 20 questions : toutes les lignes et toutes les colonnes, sans virtualisation', async () => {
    const questions: QuestionResultat[] = Array.from({ length: 20 }, (_, i) => ({ ...QUESTIONS[0], idQuestion: i + 1, position: i + 1 }))
    const participants = Array.from({ length: 300 }, (_, i) => participant({
      rang: i + 1, idParticipant: i + 1, pseudonyme: `Étudiant_${i + 1}`, identiteVerifiee: false,
      points: questions.map((q) => ({ idQuestion: q.idQuestion, points: 500 })), total: 10_000 - i,
    }))
    const api = fausseApi({ lireResultats: vi.fn(async () => resultats(S_LIBRE, { nbQuestions: 20, nbParticipants: 300, questions, participants })) })
    afficher(api, { idSeanceInitiale: 32 })
    await attendreSeance('13 octobre')
    const tableau = within(tableauParticipants()).getByRole('table')
    expect(within(tableau).getAllByRole('row')).toHaveLength(301)
    expect(within(tableau).getAllByRole('columnheader')).toHaveLength(23)
  })
})

describe('erreurs du détail : la liste et les filtres restent utilisables', () => {
  it('409 : message du dossier ; « Réessayer » relit la séance', async () => {
    const api = fausseApi()
    api.lireResultats.mockRejectedValueOnce(new ErreurHttp(409, { error: 'x', request_id: 'r', code: 'SEANCE_NON_TERMINEE' }))
    afficher(api)
    const alerte = await screen.findByRole('alert')
    expect(alerte).toHaveTextContent('Cette séance n\'est pas encore terminée.')
    expect(screen.getByRole('combobox', { name: 'Séance' })).toBeEnabled()
    await userEvent.click(within(alerte).getByRole('button', { name: 'Réessayer' }))
    await attendreSeance('13 octobre')
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('403 (séance d\'un autre enseignant) : « Action non autorisée. », sans bouton', async () => {
    afficher(fausseApi({ lireResultats: vi.fn(async () => { throw new ErreurHttp(403, { error: 'x', request_id: 'r' }) }) }))
    const alerte = await screen.findByRole('alert')
    expect(alerte).toHaveTextContent('Action non autorisée.')
    expect(within(alerte).queryByRole('button')).toBeNull()
  })

  it('séance purgée (404) : retirée du sélecteur, la suivante est ouverte, le message reste affiché', async () => {
    const api = fausseApi()
    api.lireResultats.mockRejectedValueOnce(new ErreurHttp(404, { error: 'x', request_id: 'r', code: 'SEANCE_INTROUVABLE' }))
    afficher(api)
    expect(await screen.findByRole('alert')).toHaveTextContent('Cette séance n\'existe pas ou a été supprimée.')
    await attendreSeance('6 octobre')
    expect(within(screen.getByRole('combobox', { name: 'Séance' })).getAllByRole('option')).toHaveLength(2)
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Séance' }), '12')
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
  })

  it('401 sur le détail : onNonConnecte', async () => {
    const { onNonConnecte } = afficher(fausseApi({ lireResultats: vi.fn(async () => { throw new ErreurHttp(401, null) }) }))
    await waitFor(() => expect(onNonConnecte).toHaveBeenCalled())
  })

  it('chargement des résultats annoncé', async () => {
    let fin: (r: ResultatsSeance) => void = () => undefined
    afficher(fausseApi({ lireResultats: vi.fn(() => new Promise<ResultatsSeance>((ok) => { fin = ok })) }))
    const chargement = await screen.findByText('Chargement des résultats…')
    expect(chargement).toHaveAttribute('role', 'status')
    fin(resultats(S_LIBRE))
    await attendreSeance('13 octobre')
  })
})

describe('confidentialité (CLAUDE.md, règle 6)', () => {
  it('aucune donnée d\'étudiant dans la console ni dans le titre de la page', async () => {
    const journal = vi.spyOn(console, 'log').mockImplementation(() => undefined)
    const alerte = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    afficher(fausseApi(), { idSeanceInitiale: 31 })
    await attendreSeance('6 octobre')
    expect(journal).not.toHaveBeenCalled()
    expect(alerte).not.toHaveBeenCalled()
    expect(document.title).not.toMatch(/Camille|Roux|Capybara/)
  })
})

describe('accès à la correction des réponses libres (UC16, plan UC16, D2)', () => {
  it('avec E11 branchée, « 12 réponses libres à corriger » est actif et ouvre la première question à examiner', async () => {
    const onCorriger = vi.fn()
    afficher(fausseApi(), { idSeanceInitiale: 31, onCorriger })
    await attendreSeance('6 octobre')
    const bouton = screen.getByRole('button', { name: '12 réponses libres à corriger' })
    expect(bouton).toBeEnabled()
    expect(bouton).not.toHaveAttribute('title')
    expect(screen.queryByText(/À venir \(UC16\)/)).toBeNull()
    await userEvent.click(bouton)
    expect(onCorriger).toHaveBeenCalledExactlyOnceWith(31, 2)
  })

  it('chaque question à réponse libre porte « Corriger » ; les autres types n\'en ont pas', async () => {
    const onCorriger = vi.fn()
    afficher(fausseApi(), { idSeanceInitiale: 31, onCorriger })
    await attendreSeance('6 octobre')
    expect(screen.getAllByRole('button', { name: /^Corriger les réponses de la question/ })).toHaveLength(1)
    await userEvent.click(screen.getByRole('button', { name: 'Corriger les réponses de la question 2' }))
    expect(onCorriger).toHaveBeenCalledWith(31, 2)
  })

  it('séance non notée sans réponse à examiner : pas de bouton, mais le lien « Corriger » reste pour revoir une décision', async () => {
    const onCorriger = vi.fn()
    afficher(fausseApi(), { idSeanceInitiale: 32, onCorriger })
    await attendreSeance('13 octobre')
    expect(screen.queryByRole('button', { name: /réponses? libres? à corriger/ })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Corriger les réponses de la question 2' }))
    expect(onCorriger).toHaveBeenCalledWith(32, 2)
  })

  it('le bouton ouvre la première question qui a des réponses à examiner, pas forcément la première question libre', async () => {
    const libre = (idQuestion: number, position: number, aExaminer: number): QuestionResultat => ({
      idQuestion, position, enonce: `Question libre ${position}`, type: 'REPONSE_LIBRE', tauxReussite: 0.5, tempsMoyenMs: 1000,
      repartition: [{ cle: 'ACCEPTEES', libelle: 'Acceptées', nombre: 3 }, { cle: 'A_EXAMINER', libelle: 'À examiner', nombre: aExaminer }],
    })
    const questions = [libre(10, 1, 0), libre(11, 2, 4), libre(12, 3, 2)]
    const api = fausseApi({ lireResultats: vi.fn(async () => resultats(S_NOTEE, { nbReponsesAExaminer: 6, questions, nbQuestions: 3 })) })
    const onCorriger = vi.fn()
    afficher(api, { idSeanceInitiale: 31, onCorriger })
    await attendreSeance('6 octobre')
    await userEvent.click(screen.getByRole('button', { name: '6 réponses libres à corriger' }))
    expect(onCorriger).toHaveBeenCalledWith(31, 11)
  })

  it('sans E11 (pas d\'onCorriger) : bouton désactivé « À venir (UC16) » et aucun lien « Corriger »', async () => {
    afficher(fausseApi(), { idSeanceInitiale: 31 })
    await attendreSeance('6 octobre')
    expect(screen.getByRole('button', { name: /12 réponses libres à corriger/ })).toBeDisabled()
    expect(screen.queryByRole('button', { name: /^Corriger les réponses/ })).toBeNull()
  })

  it('bouton actif sans question à réponse libre dans la séance : il reste désactivé (rien à ouvrir)', async () => {
    const api = fausseApi({
      lireResultats: vi.fn(async () => resultats(S_NOTEE, { nbReponsesAExaminer: 3, questions: [QUESTIONS[0]], nbQuestions: 1 })),
    })
    afficher(api, { idSeanceInitiale: 31, onCorriger: vi.fn() })
    await attendreSeance('6 octobre')
    expect(screen.getByRole('button', { name: /3 réponses libres à corriger/ })).toBeDisabled()
  })
})
