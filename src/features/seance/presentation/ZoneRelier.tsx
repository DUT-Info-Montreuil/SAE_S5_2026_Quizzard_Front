import { useState } from 'react'
import type { CibleImageSeance } from '../api/imagesSeance.ts'
import { delier, relier } from '../domain/question.ts'
import type { ElementARelier, Lien } from '../domain/question.ts'
import { BoutonAgrandir } from './BoutonAgrandir.tsx'
import { ImageSeance } from './ImageSeance.tsx'
import { LIBELLES_IMAGES } from './libellesImagesSeance.ts'

interface ZoneRelierProps {
  elementsGauche: ElementARelier[]
  elementsDroite: ElementARelier[]
  liens: Lien[]
  onChanger: (liens: Lien[]) => void
  desactive: boolean
  /** Adresse de l'image d'un élément (QUIZZARD-148) ; absente : pas d'image. */
  adresseImage?: (cible: CibleImageSeance) => string
}

/**
 * E8-3, points à relier (D8) : toucher un élément à gauche, puis un élément à droite. Toucher un élément déjà relié
 * défait son lien. Chaque paire porte le numéro de l'élément de gauche : la couleur ne porte pas seule le sens.
 * Les `id` sont la place de chaque élément dans sa colonne (QUIZZARD-148) : un même `id` à gauche et à droite ne dit
 * rien, les liens renvoient les `id` reçus tels quels.
 */
export function ZoneRelier({ elementsGauche, elementsDroite, liens, onChanger, desactive, adresseImage }: ZoneRelierProps) {
  // État d'interface seul : l'élément de gauche touché, en attente de son élément de droite.
  const [gaucheChoisi, setGaucheChoisi] = useState<number | null>(null)
  const numero = (idGauche: number) => elementsGauche.findIndex((e) => e.id === idGauche) + 1
  // Nom lu d'un élément : son libellé, ou le texte de son image s'il n'a qu'une image.
  const nom = (e: ElementARelier, cote: 'gauche' | 'droite', rang: number) =>
    e.libelle !== '' ? e.libelle : LIBELLES_IMAGES.element(rang, cote)
  const libelleDroite = (id: number) => {
    const rang = elementsDroite.findIndex((e) => e.id === id)
    return rang < 0 ? '' : nom(elementsDroite[rang], 'droite', rang + 1)
  }
  const image = (e: ElementARelier, cote: 'gauche' | 'droite', rang: number) => e.image && adresseImage && (
    <ImageSeance
      className="carte-reponse-image"
      adresse={adresseImage({ genre: 'ELEMENT', cote, id: e.id })}
      dimensions={e.image}
      alt={LIBELLES_IMAGES.element(rang, cote)}
    />
  )

  const agrandir = (e: ElementARelier, cote: 'gauche' | 'droite', rang: number) => e.image && adresseImage && (
    <BoutonAgrandir adresse={adresseImage({ genre: 'ELEMENT', cote, id: e.id })} alt={LIBELLES_IMAGES.element(rang, cote)} />
  )

  function toucherGauche(id: number) {
    if (liens.some((l) => l.gauche === id)) {
      onChanger(delier(liens, 'gauche', id))
      setGaucheChoisi(null)
      return
    }
    setGaucheChoisi(gaucheChoisi === id ? null : id)
  }

  function toucherDroite(id: number) {
    if (liens.some((l) => l.droite === id)) {
      onChanger(delier(liens, 'droite', id))
      return
    }
    if (gaucheChoisi === null) return
    onChanger(relier(liens, gaucheChoisi, id))
    setGaucheChoisi(null)
  }

  return (
    <div className="zone-relier">
      {/* TODO(UC9): consigne absente de la spec : libellé à valider. */}
      {!desactive && <p className="zone-relier-consigne">Touche un élément à gauche, puis un élément à droite.</p>}
      <div className="zone-relier-colonnes">
        <ul className="zone-relier-colonne" aria-label="Éléments de gauche">
          {elementsGauche.map((e, i) => {
            const lien = liens.find((l) => l.gauche === e.id)
            return (
              <li key={e.id} className="emplacement-reponse">
                <button
                  type="button"
                  className="carte-reponse carte-relier"
                  data-coche={lien !== undefined || gaucheChoisi === e.id}
                  aria-pressed={gaucheChoisi === e.id}
                  disabled={desactive}
                  onClick={() => toucherGauche(e.id)}
                  aria-label={
                    lien
                      ? `${i + 1}. ${nom(e, 'gauche', i + 1)}, relié à ${libelleDroite(lien.droite)}. Toucher pour défaire le lien.`
                      : `${i + 1}. ${nom(e, 'gauche', i + 1)}`
                  }
                >
                  <span className="carte-reponse-lettre lettre-1" aria-hidden="true">{i + 1}</span>
                  {image(e, 'gauche', i + 1)}
                  <span className="carte-reponse-libelle">{e.libelle}</span>
                </button>
                {agrandir(e, 'gauche', i + 1)}
              </li>
            )
          })}
        </ul>
        <ul className="zone-relier-colonne" aria-label="Éléments de droite">
          {elementsDroite.map((e, j) => {
            const lien = liens.find((l) => l.droite === e.id)
            return (
              <li key={e.id} className="emplacement-reponse">
                <button
                  type="button"
                  className="carte-reponse carte-relier"
                  data-coche={lien !== undefined}
                  disabled={desactive || (lien === undefined && gaucheChoisi === null)}
                  onClick={() => toucherDroite(e.id)}
                  aria-label={
                    lien
                      ? `${nom(e, 'droite', j + 1)}, relié à ${numero(lien.gauche)}. Toucher pour défaire le lien.`
                      : nom(e, 'droite', j + 1)
                  }
                >
                  {image(e, 'droite', j + 1)}
                  <span className="carte-reponse-libelle">{e.libelle}</span>
                  {lien && (
                    <span className="carte-reponse-lettre lettre-1" aria-hidden="true">{numero(lien.gauche)}</span>
                  )}
                </button>
                {agrandir(e, 'droite', j + 1)}
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
