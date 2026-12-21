import { decrireEvolution } from '../../../shared/lib/evolutionRang.ts'
import { Icone } from '../../../shared/ui/Icone.tsx'
import type { ResultatQuestion } from '../domain/question.ts'

interface CarteRangProps {
  /** `evolution` nulle : inconnue (rang relu par `GET …/etat`, QUIZZARD-84), elle n'est pas affichée. */
  resultat: Pick<ResultatQuestion, 'rang' | 'nombreParticipants'> & { evolution: number | null }
}

// Symbole et texte lus par les lecteurs d'écran : la couleur ne porte jamais seule le sens (charte §1). Le calcul de la
// description est dans `shared/lib/evolutionRang.ts`, partagé avec l'écran E6 (UC11).

/** E9-3 : rang de l'étudiant sur le nombre de participants, et son évolution. Jamais le classement des autres. */
export function CarteRang({ resultat }: CarteRangProps) {
  const { rang, nombreParticipants, evolution } = resultat

  return (
    // Zone polie : le changement de rang est annoncé sans interrompre (docs/DESIGN.md, accessibilité).
    <section className="carte-rang" aria-live="polite">
      {/* TODO(UC9): libellé absent de la spec (plan UC9, question U3). Repris de la maquette, à valider. */}
      <h2 className="carte-rang-titre">Ton rang</h2>
      <p className="carte-rang-valeur">
        <span className="carte-rang-rang">{rang}</span>
        <span className="carte-rang-total"> / {nombreParticipants}</span>
        <span className="visuellement-cache"> participants</span>
      </p>
      {evolution !== null && <Evolution evolution={evolution} />}
    </section>
  )
}

/** Évolution du rang : symbole visible, texte pour les lecteurs d'écran. */
function Evolution({ evolution }: { evolution: number }) {
  const { sens, nombre, texte } = decrireEvolution(evolution)
  return (
    <p className="carte-rang-evolution" data-sens={sens}>
      <Icone nom={sens} taille={22} />
      {nombre !== null && <span aria-hidden="true">{nombre}</span>}
      <span className="visuellement-cache">{texte}</span>
    </p>
  )
}
