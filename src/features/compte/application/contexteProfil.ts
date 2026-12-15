import { createContext } from 'react'
import type { Profil } from '../domain/profil.ts'

/**
 * Profil lu par la garde des écrans (`useGarde`), fourni par `app` : l'en-tête (`useCompte`) ne relit pas
 * `GET /api/auth/moi`. `null` hors de la garde, ou quand le back n'a pas donné de profil (`SECURITE_OUVERTE`).
 */
export const ContexteProfil = createContext<Profil | null>(null)
