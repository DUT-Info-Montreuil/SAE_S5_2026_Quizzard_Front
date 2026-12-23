// Cours projeté en séance, E13 (QUIZZARD-181) : cours et dernière version, pages insérées et PDF, en lecture seule.
// Le hook vit dans la route parente de E13, E5 et E6 (app/PresentationEnSeance.tsx) : le PDF, jusqu'à 50 Mo, n'est
// téléchargé qu'une fois et reste ouvert pendant les questions et les classements. Rien n'est lu avant `ouvrir()`.
// Un seul document à la fois, fermé par `liberer()`, au démontage, et avant d'en ouvrir un autre.

import { useEffect, useEffectEvent, useState } from 'react'
import { ErreurHttp } from '../../../shared/http/ErreurHttp.ts'
import type { DocumentPdf } from '../../../shared/pdf/documentPdf.ts'
import { lireCours, lireFichierPdf, lirePagesInserees } from '../api/coursApi.ts'
import type { PageInseree } from '../domain/cours.ts'

// TODO(QUIZZARD-181): message absent de la spec. Valeur provisoire.
export const MESSAGE_COURS_ILLISIBLE = 'Impossible de charger le cours.'

interface CoursPret {
  phase: 'PRET'
  titre: string
  idVersion: number
  nbPages: number
  pages: PageInseree[]
  rendrePage: DocumentPdf['rendrePage']
}

export type EtatPresentationCours =
  | { phase: 'CHARGEMENT' }
  | CoursPret
  | { phase: 'ECHEC', message: string, requestId: string | null }

export interface PresentationCours {
  etat: EtatPresentationCours
  /** À l'arrivée sur E13. Cours déjà ouvert : affiché tout de suite, ses pages insérées sont relues sans attendre. */
  ouvrir: (idCours: number) => void
  reessayer: () => void
  liberer: () => void
}

export const CHARGEMENT: EtatPresentationCours = { phase: 'CHARGEMENT' }

/** Chaque demande est un nouvel objet : elle a son téléchargement, et un résultat ne vaut que pour la sienne. */
interface Demande {
  idCours: number
}

// Import dynamique : PDF.js reste dans un chunk à part, comme pour l'éditeur.
const ouvrirAvecPdfJs = async (donnees: ArrayBuffer) =>
  (await import('../../../shared/pdf/documentPdf.ts')).ouvrirDocumentPdf(donnees)

/** `onNonConnecte` : 401, retour à l'écran de connexion. */
export function usePresentationCours(onNonConnecte: () => void): PresentationCours {
  const [demande, setDemande] = useState<Demande | null>(null)
  const [resultat, setResultat] = useState<{ demande: Demande, etat: EtatPresentationCours } | null>(null)
  /** Retours sur E13 avec le cours déjà ouvert : chacun relit les pages. */
  const [retours, setRetours] = useState(0)
  const nonConnecte = useEffectEvent(onNonConnecte)
  const etat = demande !== null && resultat?.demande === demande ? resultat.etat : CHARGEMENT

  useEffect(() => {
    if (demande === null) return
    const { idCours } = demande
    const controleur = new AbortController()
    const { signal } = controleur
    let promessePdf: Promise<DocumentPdf> | null = null

    void (async () => {
      try {
        const { titre, version: { idVersion, nbPages } } = await lireCours(idCours, signal)
        promessePdf = lireFichierPdf(idCours, idVersion, signal).then(ouvrirAvecPdfJs)
        const [pages, pdf] = await Promise.all([lirePagesInserees(idCours, idVersion, signal), promessePdf])
        if (signal.aborted) return
        setResultat({ demande, etat: { phase: 'PRET', titre, idVersion, nbPages, pages, rendrePage: pdf.rendrePage } })
      } catch (erreur) {
        if (signal.aborted) return
        const http = erreur instanceof ErreurHttp ? erreur : null
        if (http?.statut === 401) nonConnecte()
        else {
          setResultat({
            demande, etat: { phase: 'ECHEC', message: http?.error ?? MESSAGE_COURS_ILLISIBLE, requestId: http?.request_id ?? null },
          })
        }
      }
    })()

    return () => {
      controleur.abort()
      // L'état garde `rendrePage`, donc le document : oublié avec lui.
      setResultat(null)
      // Aussi quand le document s'ouvre après le départ, ou quand une autre lecture a échoué.
      void promessePdf?.then((pdf) => pdf.fermer(), () => undefined)
    }
  }, [demande])

  const ouvert = useEffectEvent(() => (demande !== null && etat.phase === 'PRET' ? { demande, idVersion: etat.idVersion } : null))
  useEffect(() => {
    const actuel = retours === 0 ? null : ouvert()
    if (actuel === null) return
    const { idCours } = actuel.demande
    const controleur = new AbortController()
    const { signal } = controleur

    void (async () => {
      try {
        const { titre, version } = await lireCours(idCours, signal)
        if (signal.aborted) return
        if (version.idVersion !== actuel.idVersion) {
          // Nouvelle version importée pendant la séance : autre PDF, l'ancien est fermé.
          setDemande({ idCours })
          return
        }
        const pages = await lirePagesInserees(idCours, version.idVersion, signal)
        if (signal.aborted) return
        setResultat((r) => (r?.demande === actuel.demande && r.etat.phase === 'PRET' ? { ...r, etat: { ...r.etat, titre, pages } } : r))
      } catch (erreur) {
        // Autre échec : les pages déjà connues restent affichées.
        if (!signal.aborted && erreur instanceof ErreurHttp && erreur.statut === 401) nonConnecte()
      }
    })()

    return () => controleur.abort()
  }, [retours, demande])

  return {
    etat,
    ouvrir: (idCours) => {
      // Un échec n'est pas gardé : nouvel essai.
      if (demande?.idCours !== idCours || etat.phase === 'ECHEC') setDemande({ idCours })
      else if (etat.phase === 'PRET') setRetours((n) => n + 1)
    },
    reessayer: () => setDemande((d) => d && { ...d }),
    liberer: () => setDemande(null),
  }
}
