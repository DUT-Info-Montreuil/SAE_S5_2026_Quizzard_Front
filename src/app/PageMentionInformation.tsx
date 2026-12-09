import { LogoIut } from '../shared/ui/LogoIut.tsx'
import './PageMentionInformation.css'

// Page « Mention d'information » (`/mention-information`, publique), liée depuis E7-5 (QUIZZARD-79). Seul endroit où
// ce texte est écrit. Contenu tiré du cahier des charges, §4.4 (« Droit à l'information » : finalité, base légale, durée
// de conservation, contact) et §4.3 (pseudonyme seul sur l'écran projeté).
// TODO(QUIZZARD-79): texte À VALIDER par le délégué à la protection des données de l'IUT : base légale et durées sont
// « proposées » dans le cahier, l'adresse de contact n'y est pas, et `docs/DATABASE.md` du back garde un quiz noté
// 12 mois au lieu de 24 (plan UC17, Q3). Valeur provisoire : celle du cahier.

const TITRE = 'Mention d\'information'

const INTRODUCTION =
  'Quizzard est l\'outil de quiz en direct des cours de l\'IUT de Montreuil. Cette page dit quelles données il garde, '
  + 'pourquoi, combien de temps, et à qui t\'adresser.'

interface Section {
  titre: string
  paragraphes?: readonly string[]
  liste?: readonly string[]
}

const SECTIONS: readonly Section[] = [
  {
    titre: 'Finalité',
    paragraphes: [
      'Animer les quiz pendant les cours, calculer les scores et le classement, et garder l\'historique des séances '
      + 'pour l\'enseignant : consultation des résultats, correction des réponses libres et export.',
    ],
  },
  {
    titre: 'Base légale',
    paragraphes: [
      'Mission d\'intérêt public de l\'IUT : l\'enseignement et l\'évaluation. Le consentement n\'est pas la base '
      + 'légale : il n\'y a pas de case à cocher, et un quiz non noté se fait avec un simple pseudonyme.',
    ],
  },
  {
    titre: 'Données conservées',
    liste: [
      'Quiz non noté : ton pseudonyme, tes réponses et tes scores.',
      'Quiz noté : en plus, ton identifiant, ton nom et ton prénom, lus dans l\'annuaire de l\'IUT. Ton mot de passe '
      + 'n\'est jamais conservé.',
      'Enseignants : identifiant et nom d\'affichage, lus dans l\'annuaire de l\'IUT.',
      'Données techniques de connexion : journaux et adresse IP.',
    ],
    paragraphes: ['Sur l\'écran projeté en classe, seul ton pseudonyme apparaît, jamais ton identité.'],
  },
  {
    titre: 'Durée de conservation',
    liste: [
      'Quiz non noté : 3 mois.',
      'Quiz noté : 24 mois, pour couvrir l\'année universitaire et les éventuelles contestations de notes.',
      'Journaux de connexion : 6 mois.',
    ],
    paragraphes: ['Les données sont supprimées automatiquement à l\'échéance.'],
  },
  {
    titre: 'Tes droits',
    liste: [
      'Accès : tu peux demander les données rattachées à ta participation (ton pseudonyme, ou ton identité pour un '
      + 'quiz noté).',
      'Rectification et opposition : tes réponses et ton pseudonyme peuvent être corrigés ou supprimés.',
      'Effacement : tes données peuvent être supprimées, sauf pour un quiz noté tant que son historique sert de '
      + 'preuve d\'évaluation.',
      'Portabilité : les résultats d\'une séance peuvent être exportés dans un format ouvert (CSV).',
    ],
  },
  {
    titre: 'Contact',
    paragraphes: [
      'Adresse ta demande à l\'enseignant du cours ou à l\'administrateur de Quizzard. Pour toute question sur tes '
      + 'données : le délégué à la protection des données de l\'IUT de Montreuil.',
    ],
  },
]

/** Page « Mention d'information » : texte seul, sans appel au back. */
export function PageMentionInformation() {
  return (
    <main className="page-mention">
      <header>
        <LogoIut />
      </header>
      <h1>{TITRE}</h1>
      <p>{INTRODUCTION}</p>
      {SECTIONS.map(({ titre, paragraphes = [], liste = [] }) => (
        <section key={titre}>
          <h2>{titre}</h2>
          {liste.length > 0 && (
            <ul>
              {liste.map((element) => <li key={element}>{element}</li>)}
            </ul>
          )}
          {paragraphes.map((paragraphe) => <p key={paragraphe}>{paragraphe}</p>)}
        </section>
      ))}
    </main>
  )
}
