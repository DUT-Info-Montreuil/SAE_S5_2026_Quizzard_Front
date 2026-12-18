import type { ReactNode } from 'react'
import { LogoIut } from '../shared/ui/LogoIut.tsx'
import './PageAVenir.css'

/** Écran d'un autre cas d'utilisation, pas encore réalisé. `actions` : boutons de l'en-tête (« Se déconnecter »). */
export function PageAVenir({ titre, actions }: { titre: string, actions?: ReactNode }) {
  return (
    <div className="page-a-venir">
      <header className="page-a-venir-entete">
        <LogoIut />
        {actions}
      </header>
      <main>
        <h1>{titre}</h1>
        <p>Écran à venir.</p>
      </main>
    </div>
  )
}
