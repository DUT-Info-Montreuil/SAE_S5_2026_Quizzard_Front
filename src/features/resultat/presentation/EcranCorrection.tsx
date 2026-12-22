import { useEffect, useRef } from 'react'
import { Link } from 'react-router'
import { Icone } from '../../../shared/ui/Icone.tsx'
import { LogoIut } from '../../../shared/ui/LogoIut.tsx'
import { useCorrection } from '../application/useCorrection.ts'
import type { ApiCorrection } from '../application/useCorrection.ts'
import type { ErreurCorrection } from '../domain/erreursCorrection.ts'
import './correction.css'
import { EffetScores } from './EffetScores.tsx'
import { LIBELLES_CORRECTION as L } from './libellesCorrection.ts'
import { QuestionCorrection } from './QuestionCorrection.tsx'
import { TableauGroupes } from './TableauGroupes.tsx'

interface Props {
  idSession: number
  idQuestion: number
  /** Adresse de E10 sur cette séance, donnée par `app` (« ← Résultats »). */
  lienResultats: string
  /** 401 : retour à l'écran de connexion. */
  onNonConnecte: () => void
  /** Fausses routes pour les tests et la démo. */
  api?: ApiCorrection
}

function BlocErreur({ erreur, lienResultats, onRecharger }: { erreur: ErreurCorrection, lienResultats: string, onRecharger: () => void }) {
  return (
    <div className="correction-erreur" role="alert">
      <p>{erreur.message}</p>
      {erreur.requestId !== null && <p className="correction-reference">{L.reference} {erreur.requestId}</p>}
      {erreur.action === 'RECHARGER' && <button type="button" onClick={onRecharger}>{L.recharger}</button>}
      {erreur.action === 'REESSAYER' && <button type="button" onClick={onRecharger}>{L.reessayer}</button>}
      {erreur.action === 'RETOUR_RESULTATS' && <Link to={lienResultats}>{L.retourAuxResultats}</Link>}
    </div>
  )
}

/**
 * E11 « Correction des réponses libres » (UC16) : énoncé et motifs de la question (élément 1), groupes de réponses
 * identiques (éléments 2 et 3), test d'un motif (élément 4), effet sur les scores (élément 5) et « Enregistrer et
 * recalculer » (élément 6). Rien n'est écrit avant ce dernier bouton. Le titre reçoit le focus à l'ouverture, et le
 * navigateur alerte à la fermeture de l'onglet tant qu'une décision n'est pas enregistrée (plan UC16, D12 et D13).
 */
export function EcranCorrection({ idSession, idQuestion, lienResultats, onNonConnecte, api }: Props) {
  const c = useCorrection({ idSession, idQuestion, onNonConnecte, api })
  const titre = useRef<HTMLHeadingElement>(null)
  const prete = c.lecture.phase === 'PRETE'

  // Focus sur l'énoncé quand les groupes sont affichés pour la première fois.
  useEffect(() => {
    if (prete) titre.current?.focus()
  }, [prete, idSession, idQuestion])

  // Alerte du navigateur à la fermeture ou au rechargement tant qu'une décision n'est pas enregistrée.
  const alerter = c.decisionsNonEnregistrees
  useEffect(() => {
    if (!alerter) return
    const empecher = (evenement: BeforeUnloadEvent) => evenement.preventDefault()
    window.addEventListener('beforeunload', empecher)
    return () => window.removeEventListener('beforeunload', empecher)
  }, [alerter])

  return (
    <div className="ecran-correction">
      <header className="correction-entete">
        <LogoIut />
        <h1 className="correction-titre-page">{L.titrePage}</h1>
        <Link className="correction-retour" to={lienResultats}><Icone nom="retour" /> {L.retourResultats}</Link>
      </header>

      <main className="correction-corps">
        {c.lecture.phase === 'CHARGEMENT' && <p role="status">{L.chargement}</p>}
        {c.lecture.phase === 'ERREUR' && <BlocErreur erreur={c.lecture.erreur} lienResultats={lienResultats} onRecharger={c.recharger} />}

        {c.lecture.phase === 'PRETE' && (
          <section aria-labelledby="titre-question">
            <QuestionCorrection
              ref={titre}
              enonce={c.lecture.donnees.enonce}
              motifs={c.lecture.donnees.motifs}
              test={c.test}
              onTester={(motif, mode) => void c.tester(motif, mode)}
            />

            <p className="correction-reste" role="status">
              {c.lecture.donnees.resteAExaminer > 0 ? L.resteAExaminer(c.lecture.donnees.resteAExaminer) : L.toutCorrige}
            </p>
            {c.erreur !== null && <BlocErreur erreur={c.erreur} lienResultats={lienResultats} onRecharger={c.recharger} />}

            <div className="correction-colonnes">
              {c.lecture.donnees.groupes.length === 0
                ? <p className="correction-vide">{L.aucunGroupe}</p>
                : (
                  <TableauGroupes
                    groupes={c.lecture.donnees.groupes}
                    decisions={c.decisions}
                    decisionAffichee={c.decisionAffichee}
                    desactive={c.envoi}
                    onDecider={c.decider}
                  />
                )}
              <EffetScores
                effet={c.effet}
                nbAEnregistrer={c.nbAEnregistrer}
                peutEnregistrer={c.peutEnregistrer}
                envoi={c.envoi}
                onEnregistrer={c.enregistrer}
              />
            </div>
          </section>
        )}
      </main>
    </div>
  )
}
