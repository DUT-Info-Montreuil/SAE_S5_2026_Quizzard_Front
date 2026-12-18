// E12 « Administration », partie UC20 (maquette figure 40, éléments 3 à 5) : listes, confirmation avec l'impact,
// suppression, archivage, erreurs. Faux back.
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { ErreurHttp } from '../../../shared/http/ErreurHttp.ts'
import { installerFauxDialogue } from '../../../test/fauxNavigateur.ts'
import type { ApiAdministration } from '../application/useSuppressionContenus.ts'
import type { Cible, Contenu, FichierOrphelin, ResultatSuppression } from '../domain/contenus.ts'
import { MESSAGES_ADMINISTRATION } from '../domain/erreursAdministration.ts'
import { EcranAdministration } from './EcranAdministration.tsx'
import { LIBELLES_ADMINISTRATION as L } from './libellesAdministration.ts'

const Mo = 1024 * 1024
const Go = 1024 * Mo
const MAINTENANT = new Date('2026-12-16T10:00:00+01:00')

const CONTENUS: Contenu[] = [
  { type: 'QUIZ', id: 7, titre: 'Quiz révision S3', numeroVersion: null, enseignant: 'J. Martin', taille: 210 * Mo, nombreSeances: 2, dateDerniereSeance: '2026-06-19T11:00:00+02:00', archive: true },
  { type: 'COURS', id: 1, titre: 'CM 2 Réseaux', numeroVersion: 4, enseignant: 'J. Martin', taille: 1.8 * Go, nombreSeances: 6, dateDerniereSeance: '2026-09-12T10:00:00+02:00', archive: false },
  { type: 'COURS', id: 4, titre: 'Cours test (sans séance)', numeroVersion: null, enseignant: 'S. Petit', taille: 95 * Mo, nombreSeances: 0, dateDerniereSeance: null, archive: false },
]
const ORPHELINS: FichierOrphelin[] = [
  { idFichier: 'i-77c1', nom: 'img_77c1.png', taille: 3.4 * Mo, date: '2026-10-02T08:00:00+02:00' },
  { idFichier: 'f-3f9a', nom: 'import_3f9a.pdf.part', taille: 412 * Mo, date: '2026-09-14T08:00:00+02:00' },
]

beforeAll(() => installerFauxDialogue())

function afficher(api: Partial<ApiAdministration> = {}) {
  const fausseApi: ApiAdministration = {
    listerContenus: vi.fn(async () => CONTENUS.map((c) => ({ ...c }))),
    listerFichiersOrphelins: vi.fn(async () => ORPHELINS.map((f) => ({ ...f }))),
    supprimerContenu: vi.fn(async (cible: Cible): Promise<ResultatSuppression> => cible.genre === 'CONTENU' && cible.contenu.nombreSeances > 0
      ? { resultat: 'ARCHIVE', espaceLibere: cible.contenu.taille - Mo, nombreSeancesConservees: cible.contenu.nombreSeances }
      : { resultat: 'SUPPRIME', espaceLibere: cible.genre === 'CONTENU' ? cible.contenu.taille : cible.fichier.taille, nombreSeancesConservees: 0 }),
    ...api,
  }
  const onNonConnecte = vi.fn()
  render(<EcranAdministration api={fausseApi} onNonConnecte={onNonConnecte} maintenant={MAINTENANT} />)
  return { api: fausseApi, onNonConnecte, utilisateur: userEvent.setup() }
}

const tableau = () => screen.findByRole('table', { name: L.contenus })
const lignes = async () => within(await tableau()).getAllByRole('row').slice(1)
const dialogue = () => screen.getByRole('dialog')

describe('EcranAdministration : listes (éléments 3 et 4)', () => {
  it('titre de la maquette, contenus du plus volumineux au plus léger, formats de la maquette', async () => {
    afficher()
    expect(screen.getByRole('heading', { level: 1, name: L.ecran })).toBeVisible()
    const [premiere, deuxieme, troisieme] = await lignes()
    expect(within(premiere).getByRole('rowheader')).toHaveTextContent('CM 2 Réseaux (v4)cours')
    expect(premiere).toHaveTextContent('J. Martin')
    expect(premiere).toHaveTextContent('1,8 Go')
    expect(premiere).toHaveTextContent('12 sept.')
    expect(deuxieme).toHaveTextContent('Quiz révision S3Archivéquiz')
    expect(deuxieme).toHaveTextContent('210 Mo')
    expect(troisieme).toHaveTextContent('–')
    expect(screen.getByText(L.rappelHistorique)).toBeVisible()
  })

  it('fichiers orphelins : nom, date, taille, du plus volumineux au plus léger', async () => {
    afficher()
    const liste = await screen.findByRole('list')
    const elements = within(liste).getAllByRole('listitem')
    expect(elements[0]).toHaveTextContent('import_3f9a.pdf.part14 sept.412 Mo')
    expect(elements[1]).toHaveTextContent('img_77c1.png2 oct.3,4 Mo')
  })

  it('listes vides : un message pour chacune', async () => {
    afficher({ listerContenus: vi.fn(async () => []), listerFichiersOrphelins: vi.fn(async () => []) })
    expect(await screen.findByText(L.aucunContenu)).toBeVisible()
    expect(await screen.findByText(L.aucunOrphelin)).toBeVisible()
  })

  it('une liste en panne n\'empêche pas l\'autre ; « Réessayer » la relit', async () => {
    const listerContenus = vi.fn<ApiAdministration['listerContenus']>()
      .mockRejectedValueOnce(new ErreurHttp(500, { error: 'Erreur interne.', request_id: 'r-9' }))
      .mockResolvedValue(CONTENUS)
    const { utilisateur } = afficher({ listerContenus })
    const alerte = await screen.findByRole('alert')
    expect(alerte).toHaveTextContent(MESSAGES_ADMINISTRATION.contenus)
    expect(alerte).toHaveTextContent('r-9')
    expect(await screen.findByText('img_77c1.png')).toBeVisible()
    await utilisateur.click(within(alerte).getByRole('button', { name: L.reessayer }))
    expect(await tableau()).toBeVisible()
    expect(listerContenus).toHaveBeenCalledTimes(2)
  })

  it('401 à la lecture : retour à la connexion', async () => {
    const { onNonConnecte } = afficher({ listerContenus: vi.fn(async () => { throw new ErreurHttp(401, null) }) })
    await waitFor(() => expect(onNonConnecte).toHaveBeenCalled())
  })
})

describe('EcranAdministration : suppression (élément 5)', () => {
  it('cours avec séances : l\'impact annonce l\'archivage ; « Annuler » ne supprime rien', async () => {
    const { api, utilisateur } = afficher()
    await tableau()
    await utilisateur.click(screen.getByRole('button', { name: L.supprimerCible('CM 2 Réseaux (v4)') }))
    const fenetre = dialogue()
    expect(within(fenetre).getByRole('heading', { name: L.confirmationTitre('CM 2 Réseaux (v4)') })).toBeVisible()
    expect(fenetre).toHaveTextContent('Ce cours a 6 séances conservées : il sera archivé et ses fichiers volumineux supprimés (environ 1,8 Go libérés).')
    expect(fenetre).toHaveTextContent(L.confirmationHistorique)
    expect(within(fenetre).getByRole('button', { name: L.annuler })).toHaveFocus()
    await utilisateur.click(within(fenetre).getByRole('button', { name: L.annuler }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(api.supprimerContenu).not.toHaveBeenCalled()
  })

  it('confirmer : un seul envoi, ligne archivée, espace libéré annoncé, listes relues', async () => {
    let terminer: (r: ResultatSuppression) => void = () => {}
    const supprimerContenu = vi.fn(() => new Promise<ResultatSuppression>((resoudre) => { terminer = resoudre }))
    const { api, utilisateur } = afficher({ supprimerContenu })
    await tableau()
    await utilisateur.click(screen.getByRole('button', { name: L.supprimerCible('CM 2 Réseaux (v4)') }))
    const confirmer = within(dialogue()).getByRole('button', { name: L.confirmer })
    await utilisateur.click(confirmer)
    await utilisateur.click(confirmer)
    expect(supprimerContenu).toHaveBeenCalledTimes(1)
    expect(supprimerContenu.mock.calls[0]).toEqual([{ genre: 'CONTENU', contenu: CONTENUS[1] }, expect.any(AbortSignal)])
    expect(within(dialogue()).getByRole('button', { name: L.suppressionEnCours })).toBeDisabled()
    expect(within(dialogue()).getByRole('button', { name: L.annuler })).toBeDisabled()

    terminer({ resultat: 'ARCHIVE', espaceLibere: 1.8 * Go - Mo, nombreSeancesConservees: 6 })
    expect(await screen.findByText('« CM 2 Réseaux (v4) » archivé : 1,8 Go libérés. L\'historique des séances est conservé (6 séances).')).toBeVisible()
    expect(screen.queryByRole('dialog')).toBeNull()
    await waitFor(() => expect(api.listerContenus).toHaveBeenCalledTimes(2))
    expect(api.listerFichiersOrphelins).toHaveBeenCalledTimes(2)
  })

  it('contenu sans séance : impact « supprimé entièrement », la ligne disparaît', async () => {
    const { utilisateur } = afficher({ listerContenus: vi.fn().mockResolvedValueOnce(CONTENUS).mockResolvedValue(CONTENUS.slice(0, 2)) })
    await tableau()
    await utilisateur.click(screen.getByRole('button', { name: L.supprimerCible('Cours test (sans séance)') }))
    expect(dialogue()).toHaveTextContent('Ce cours n\'a aucune séance : il sera supprimé entièrement (environ 95 Mo libérés).')
    await utilisateur.click(within(dialogue()).getByRole('button', { name: L.confirmer }))
    expect(await screen.findByText('« Cours test (sans séance) » supprimé : 95 Mo libérés. L\'historique des séances est conservé.')).toBeVisible()
    expect(screen.queryByRole('rowheader', { name: /Cours test/ })).toBeNull()
  })

  it('fichier orphelin : supprimé et retiré de la liste', async () => {
    const { api, utilisateur } = afficher({ listerFichiersOrphelins: vi.fn().mockResolvedValueOnce(ORPHELINS).mockResolvedValue([ORPHELINS[0]]) })
    await screen.findByText('import_3f9a.pdf.part')
    await utilisateur.click(screen.getByRole('button', { name: L.supprimerCible('import_3f9a.pdf.part') }))
    expect(dialogue()).toHaveTextContent('Ce fichier sera supprimé (412 Mo libérés).')
    expect(dialogue()).not.toHaveTextContent(L.confirmationHistorique)
    await utilisateur.click(within(dialogue()).getByRole('button', { name: L.confirmer }))
    expect(await screen.findByText(/« import_3f9a\.pdf\.part » supprimé : 412 Mo libérés\./)).toBeVisible()
    expect(screen.queryByRole('button', { name: L.supprimerCible('import_3f9a.pdf.part') })).toBeNull()
    expect(api.supprimerContenu).toHaveBeenCalledWith({ genre: 'ORPHELIN', fichier: ORPHELINS[1] }, expect.any(AbortSignal))
  })

  it('404 : la fenêtre se ferme, le message s\'affiche, les listes sont relues', async () => {
    const { api, utilisateur } = afficher({
      supprimerContenu: vi.fn(async () => { throw new ErreurHttp(404, { error: 'Introuvable.', request_id: 'r-1' }) }),
    })
    await tableau()
    await utilisateur.click(screen.getByRole('button', { name: L.supprimerCible('CM 2 Réseaux (v4)') }))
    await utilisateur.click(within(dialogue()).getByRole('button', { name: L.confirmer }))
    expect(await screen.findByRole('alert')).toHaveTextContent(MESSAGES_ADMINISTRATION.introuvable)
    expect(screen.queryByRole('dialog')).toBeNull()
    await waitFor(() => expect(api.listerContenus).toHaveBeenCalledTimes(2))
  })

  it('409 : message du back dans la fenêtre, qui reste ouverte ; rien n\'est relu', async () => {
    const { api, utilisateur } = afficher({
      supprimerContenu: vi.fn(async () => { throw new ErreurHttp(409, { error: 'Une séance est en cours.', request_id: 'r-2' }) }),
    })
    await tableau()
    await utilisateur.click(screen.getByRole('button', { name: L.supprimerCible('CM 2 Réseaux (v4)') }))
    await utilisateur.click(within(dialogue()).getByRole('button', { name: L.confirmer }))
    const alerte = await within(dialogue()).findByRole('alert')
    expect(alerte).toHaveTextContent('Une séance est en cours.')
    expect(alerte).toHaveTextContent('r-2')
    expect(within(dialogue()).getByRole('button', { name: L.confirmer })).toBeEnabled()
    expect(api.listerContenus).toHaveBeenCalledTimes(1)
  })

  it('panne réseau : message dans la fenêtre et listes relues (la suppression a pu avoir lieu)', async () => {
    const { api, utilisateur } = afficher({ supprimerContenu: vi.fn(async () => { throw new TypeError('Failed to fetch') }) })
    await tableau()
    await utilisateur.click(screen.getByRole('button', { name: L.supprimerCible('CM 2 Réseaux (v4)') }))
    await utilisateur.click(within(dialogue()).getByRole('button', { name: L.confirmer }))
    expect(await within(dialogue()).findByRole('alert')).toHaveTextContent(MESSAGES_ADMINISTRATION.pasDeReponse)
    await waitFor(() => expect(api.listerContenus).toHaveBeenCalledTimes(2))
  })

  it('401 à la suppression : retour à la connexion', async () => {
    const { onNonConnecte, utilisateur } = afficher({ supprimerContenu: vi.fn(async () => { throw new ErreurHttp(401, null) }) })
    await tableau()
    await utilisateur.click(screen.getByRole('button', { name: L.supprimerCible('CM 2 Réseaux (v4)') }))
    await utilisateur.click(within(dialogue()).getByRole('button', { name: L.confirmer }))
    await waitFor(() => expect(onNonConnecte).toHaveBeenCalled())
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
