import { Icone } from '../../../shared/ui/Icone.tsx'
import { LIBELLES_ANIMATION as L } from './libellesAnimation.ts'

/** Pastille « 24 connectés », en direct (E5 et E13). */
export function NombreConnectes({ nombre }: { nombre: number }) {
  return (
    <p className="ecran-projete-connectes" role="status">
      <Icone nom="personnes" taille={20} />
      <span><strong>{nombre}</strong> {L.connectes(nombre)}</span>
    </p>
  )
}
