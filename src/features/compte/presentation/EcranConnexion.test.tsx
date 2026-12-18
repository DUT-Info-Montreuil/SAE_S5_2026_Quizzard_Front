// E1 « Connexion » (UC1) : éléments 1 à 4 du cahier (§5.2.1), messages du dossier UC1.
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { EcranConnexion } from './EcranConnexion.tsx'

const PROFIL = { idEnseignant: 3, nom: 'Bossard', prenom: 'Aurélien', role: 'ENSEIGNANT' }
const INCORRECT = 'Identifiant ou mot de passe incorrect. Vérifiez vos informations et réessayez.'

const json = (corps: unknown, statut = 200) => Response.json(corps, { status: statut })
const erreur = (statut: number, error: string) => json({ error, request_id: 'req-1' }, statut)

/** Back simulé : pas de session ouverte par défaut. Renvoie les corps envoyés à la connexion. */
function back({ moi = () => erreur(401, 'Vous devez être connecté.'), connexion = () => json(PROFIL) }: {
  moi?: () => Response | Promise<Response>
  connexion?: () => Response | Promise<Response>
} = {}) {
  const envois: unknown[] = []
  vi.stubGlobal('fetch', async (url: string, options: RequestInit) => {
    const chemin = new URL(url).pathname
    if (chemin === '/api/auth/csrf') return erreur(404, 'Ressource introuvable.')
    if (chemin === '/api/auth/moi') return moi()
    expect(chemin).toBe('/api/auth/connexion')
    envois.push(JSON.parse(String(options.body)))
    return connexion()
  })
  return envois
}

function afficher() {
  const onConnecte = vi.fn()
  render(<EcranConnexion onConnecte={onConnecte} />)
  return onConnecte
}

const champIdentifiant = () => screen.getByLabelText('Identifiant')
const champMotDePasse = () => screen.getByLabelText('Mot de passe')
const boutonConnecter = () => screen.getByRole('button', { name: 'Se connecter' })

async function saisir(identifiant: string, motDePasse: string) {
  const utilisateur = userEvent.setup()
  if (identifiant !== '') await utilisateur.type(champIdentifiant(), identifiant)
  if (motDePasse !== '') await utilisateur.type(champMotDePasse(), motDePasse)
  return utilisateur
}

describe('E1 : formulaire', () => {
  it('textes de la maquette, mot de passe masqué', () => {
    back()
    afficher()
    expect(screen.getByRole('heading', { name: 'Connexion enseignant' })).toBeVisible()
    expect(champIdentifiant()).toHaveAttribute('autocomplete', 'username')
    expect(champMotDePasse()).toHaveAttribute('type', 'password')
    expect(champMotDePasse()).toHaveAttribute('autocomplete', 'current-password')
    expect(screen.getByText('Compte de l\'annuaire de l\'IUT. Le mot de passe n\'est pas conservé.')).toBeVisible()
    expect(screen.getByRole('link', { name: 'mention d\'information' })).toHaveAttribute('href', '/mention-information')
  })

  it('« Se connecter » actif seulement quand les deux champs sont remplis (E1-3)', async () => {
    back()
    afficher()
    expect(boutonConnecter()).toBeDisabled()
    const utilisateur = await saisir('   ', '')
    expect(boutonConnecter()).toBeDisabled()
    await utilisateur.clear(champIdentifiant())
    await saisir('abossard', '')
    expect(boutonConnecter()).toBeDisabled()
    await saisir('', 'secret')
    expect(boutonConnecter()).toBeEnabled()
  })
})

describe('E1 : connexion', () => {
  it('succès : identifiant sans espaces autour, profil remis à app', async () => {
    const envois = back()
    const onConnecte = afficher()
    const utilisateur = await saisir('  abossard ', 'secret')
    await utilisateur.click(boutonConnecter())

    await vi.waitFor(() => expect(onConnecte).toHaveBeenCalledWith(PROFIL))
    expect(envois).toEqual([{ identifiant: 'abossard', motDePasse: 'secret' }])
  })

  it('Entrée envoie le formulaire, une seule fois', async () => {
    let reponse: (r: Response) => void = () => {}
    const envois = back({ connexion: () => new Promise((r) => { reponse = r }) })
    const onConnecte = afficher()
    const utilisateur = await saisir('abossard', 'secret')
    await utilisateur.keyboard('{Enter}{Enter}')

    await vi.waitFor(() => expect(boutonConnecter()).toBeDisabled())
    reponse(json(PROFIL))
    await vi.waitFor(() => expect(onConnecte).toHaveBeenCalledOnce())
    expect(envois).toHaveLength(1)
  })

  it('401 : message générique de la maquette, mot de passe gardé, message retiré à la saisie (E1-4)', async () => {
    back({ connexion: () => erreur(401, 'Compte étudiant refusé.') })
    const onConnecte = afficher()
    const utilisateur = await saisir('abossard', 'faux')
    await utilisateur.click(boutonConnecter())

    expect(await screen.findByRole('alert')).toHaveTextContent(INCORRECT)
    expect(screen.queryByText(/étudiant/)).toBeNull()
    expect(champMotDePasse()).toHaveValue('faux')
    expect(onConnecte).not.toHaveBeenCalled()

    await utilisateur.type(champMotDePasse(), 'x')
    expect(screen.queryByText(INCORRECT)).toBeNull()
  })

  it('503 : message du back', async () => {
    back({ connexion: () => erreur(503, 'L\'annuaire de l\'IUT ne répond pas. Réessayez plus tard.') })
    afficher()
    await (await saisir('abossard', 'secret')).click(boutonConnecter())
    expect(await screen.findByText('L\'annuaire de l\'IUT ne répond pas. Réessayez plus tard.')).toBeVisible()
  })

  it('panne réseau : message, puis nouvel essai possible', async () => {
    let panne = true
    back({
      connexion: () => {
        if (panne) throw new TypeError('Failed to fetch')
        return json(PROFIL)
      },
    })
    const onConnecte = afficher()
    const utilisateur = await saisir('abossard', 'secret')
    await utilisateur.click(boutonConnecter())
    expect(await screen.findByText('Le serveur ne répond pas. Vérifiez votre connexion et réessayez.')).toBeVisible()

    panne = false
    await utilisateur.click(boutonConnecter())
    await vi.waitFor(() => expect(onConnecte).toHaveBeenCalledOnce())
  })

  it('réponse 200 illisible : message d\'erreur serveur, pas de panne réseau', async () => {
    back({ connexion: () => json({ nom: 'Bossard' }) })
    afficher()
    await (await saisir('abossard', 'secret')).click(boutonConnecter())
    expect(await screen.findByText('Une erreur est survenue. Réessayez dans un instant.')).toBeVisible()
  })
})

describe('E1 : session déjà ouverte', () => {
  it('profil lu à l\'ouverture : remis à app sans formulaire à remplir', async () => {
    back({ moi: () => json({ ...PROFIL, role: 'ADMINISTRATEUR' }) })
    const onConnecte = afficher()
    await vi.waitFor(() => expect(onConnecte).toHaveBeenCalledWith({ ...PROFIL, role: 'ADMINISTRATEUR' }))
  })

  it('route /moi absente (SECURITE_OUVERTE) : le formulaire reste', async () => {
    back({ moi: () => erreur(404, 'Ressource introuvable.') })
    const onConnecte = afficher()
    await new Promise((r) => setTimeout(r, 20))
    expect(onConnecte).not.toHaveBeenCalled()
    expect(boutonConnecter()).toBeVisible()
  })
})
