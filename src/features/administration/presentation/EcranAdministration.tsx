import { useId } from 'react'
import type { ReactNode } from 'react'
import { LogoIut } from '../../../shared/ui/LogoIut.tsx'
import { useSuppressionContenus } from '../application/useSuppressionContenus.ts'
import type { ApiAdministration, EtatLecture } from '../application/useSuppressionContenus.ts'
import { formaterDateCourte, formaterTaille, nomCible, trierParTaille } from '../domain/contenus.ts'
import type { Cible, Contenu, FichierOrphelin } from '../domain/contenus.ts'
import { DialogueSuppressionContenu } from './DialogueSuppressionContenu.tsx'
import { LIBELLES_ADMINISTRATION as L } from './libellesAdministration.ts'
import './administration.css'

interface EcranAdministrationProps {
  onNonConnecte: () => void
  /** Faux back (tests, démo) ; le vrai par défaut. */
  api?: ApiAdministration
  /** Nom de l'administrateur et « Se déconnecter » (élément 1), fournis par `app`. */
  compte?: ReactNode
  /** Date de référence des dates courtes (tests) ; maintenant par défaut. */
  maintenant?: Date
}

function Echec({ etat, onReessayer }: { etat: Extract<EtatLecture<unknown>, { phase: 'ECHEC' }>, onReessayer(): void }) {
  return (
    <div className="alerte" role="alert">
      <p>{etat.message}</p>
      {etat.requestId !== null && <p className="reference">{L.reference} {etat.requestId}</p>}
      <button type="button" className="bouton bouton-secondaire" onClick={onReessayer}>{L.reessayer}</button>
    </div>
  )
}

const nomContenu = (c: Contenu) => nomCible({ genre: 'CONTENU', contenu: c })

/** Élément 3 : tableau des cours et quiz, du plus volumineux au plus léger, avec « Supprimer » (5) par ligne. */
function TableauContenus({ contenus, maintenant, desactive, onSupprimer }: {
  contenus: Contenu[], maintenant?: Date, desactive: boolean, onSupprimer(cible: Cible): void
}) {
  if (contenus.length === 0) return <p className="administration-aide">{L.aucunContenu}</p>
  return (
    <table className="administration-tableau">
      <caption className="visuellement-cache">{L.contenus}</caption>
      <thead>
        <tr>
          <th scope="col">{L.colEnseignant}</th>
          <th scope="col">{L.colContenu}</th>
          <th scope="col" className="nombre">{L.colTaille}</th>
          <th scope="col" className="nombre">{L.colSeances}</th>
          <th scope="col" className="nombre">{L.colDerniere}</th>
          <th scope="col"><span className="visuellement-cache">{L.colAction}</span></th>
        </tr>
      </thead>
      <tbody>
        {trierParTaille(contenus, nomContenu).map((c) => {
          const nom = nomContenu(c)
          const derniere = c.dateDerniereSeance === null ? null : formaterDateCourte(c.dateDerniereSeance, maintenant)
          return (
            <tr key={`${c.type}-${c.id}`}>
              <td>{c.enseignant}</td>
              <th scope="row" className="administration-contenu">
                <span className="administration-titre">
                  {nom}
                  {c.archive && <span className="administration-pastille">{L.archive}</span>}
                </span>
                <span className="administration-type">{c.type === 'COURS' ? L.typeCours : L.typeQuiz}</span>
              </th>
              <td className="nombre">{formaterTaille(c.taille)}</td>
              <td className="nombre">{c.nombreSeances}</td>
              <td className="nombre">{derniere ?? L.sansSeance}</td>
              <td className="action">
                <button
                  type="button"
                  className="bouton bouton-supprimer"
                  aria-label={L.supprimerCible(nom)}
                  disabled={desactive}
                  onClick={() => onSupprimer({ genre: 'CONTENU', contenu: c })}
                >
                  {L.supprimer}
                </button>
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

/** Élément 4 : fichiers sans cours ni quiz associé (nom, date, taille), avec « Supprimer » (5). */
function ListeOrphelins({ fichiers, maintenant, desactive, onSupprimer }: {
  fichiers: FichierOrphelin[], maintenant?: Date, desactive: boolean, onSupprimer(cible: Cible): void
}) {
  if (fichiers.length === 0) return <p className="administration-aide">{L.aucunOrphelin}</p>
  return (
    <ul className="administration-orphelins">
      {trierParTaille(fichiers, (f) => f.nom).map((f) => (
        <li key={f.idFichier}>
          <span className="administration-orphelin-nom">
            <strong title={f.nom}>{f.nom}</strong>
            <span className="administration-type">{formaterDateCourte(f.date, maintenant) ?? ''}</span>
          </span>
          <span className="administration-taille">{formaterTaille(f.taille)}</span>
          <button
            type="button"
            className="bouton bouton-supprimer"
            aria-label={L.supprimerCible(f.nom)}
            disabled={desactive}
            onClick={() => onSupprimer({ genre: 'ORPHELIN', fichier: f })}
          >
            {L.supprimer}
          </button>
        </li>
      ))}
    </ul>
  )
}

/**
 * E12 « Administration » (cahier §5.2.10, maquette figure 40), partie UC20 : contenus (élément 3), fichiers orphelins
 * (4) et « Supprimer » avec fenêtre de confirmation (5). La jauge d'occupation (2) et le journal des actions (6) relèvent
 * de l'UC19. L'écran ne montre jamais de réponse, de score ni d'identité d'étudiant.
 */
export function EcranAdministration({ onNonConnecte, api, compte, maintenant }: EcranAdministrationProps) {
  const e = useSuppressionContenus(onNonConnecte, api)
  const idContenus = useId()
  const idOrphelins = useId()
  const occupe = e.suppression?.envoi === true

  return (
    <div className="ecran-administration">
      <header className="administration-entete">
        <div className="administration-marque">
          <LogoIut />
          <h1>{L.ecran}</h1>
        </div>
        {compte}
      </header>

      <main className="administration-corps">
        <div className="administration-annonces" role="status">
          {e.reussie !== null && <p className="succes">{L.reussie(e.reussie)}</p>}
        </div>
        {e.avertissement !== null && <p className="alerte" role="alert">{e.avertissement}</p>}

        <section className="carte administration-section" aria-labelledby={idContenus}>
          <h2 id={idContenus}>{L.contenus}</h2>
          {e.contenus.phase === 'CHARGEMENT' && <p className="administration-aide">{L.chargement}</p>}
          {e.contenus.phase === 'ECHEC' && <Echec etat={e.contenus} onReessayer={e.rechargerContenus} />}
          {e.contenus.phase === 'PRETE' && (
            <TableauContenus
              contenus={e.contenus.donnees}
              maintenant={maintenant}
              desactive={occupe}
              onSupprimer={e.demander}
            />
          )}
          <p className="administration-rappel">{L.rappelHistorique}</p>
        </section>

        <section className="carte administration-section" aria-labelledby={idOrphelins}>
          <h2 id={idOrphelins}>{L.orphelins}</h2>
          {e.orphelins.phase === 'CHARGEMENT' && <p className="administration-aide">{L.chargement}</p>}
          {e.orphelins.phase === 'ECHEC' && <Echec etat={e.orphelins} onReessayer={e.rechargerOrphelins} />}
          {e.orphelins.phase === 'PRETE' && (
            <ListeOrphelins
              fichiers={e.orphelins.donnees}
              maintenant={maintenant}
              desactive={occupe}
              onSupprimer={e.demander}
            />
          )}
        </section>
      </main>

      {e.suppression !== null && (
        <DialogueSuppressionContenu suppression={e.suppression} onConfirmer={e.confirmer} onAnnuler={e.annuler} />
      )}
    </div>
  )
}
