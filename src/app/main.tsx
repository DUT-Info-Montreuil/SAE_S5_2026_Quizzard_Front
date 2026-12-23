import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router'
import '../shared/styles/tokens.css'
import '../shared/styles/police.css'
import '../index.css'
import { ROUTE_MENTION_INFORMATION } from '../shared/config/routesPubliques.ts'
import { GardeCompte } from './GardeCompte.tsx'
import { PageMentionInformation } from './PageMentionInformation.tsx'
import { RouteAdministration } from './RouteAdministration.tsx'
import { RouteConnexion } from './RouteConnexion.tsx'
import { RouteMesCours } from './RouteMesCours.tsx'
import { RouteQuestion } from './RouteQuestion.tsx'
import { RouteRejoindre } from './RouteRejoindre.tsx'
import { ROUTE_ACCUEIL_ENSEIGNANT, ROUTE_ADMINISTRATION, ROUTE_CONNEXION } from './retourConnexion.ts'

// Routes de la SPA (docs/ARCHITECTURE.md §4).
const routeur = createBrowserRouter([
  { path: '/rejoindre/:codeAcces', Component: RouteRejoindre },
  { path: '/rejoindre/:codeAcces/question', Component: RouteQuestion },
  // E1 « Connexion » (UC1), enseignant et administrateur.
  { path: ROUTE_CONNEXION, Component: RouteConnexion },
  // Mention d'information RGPD (cahier §4.4), publique, liée depuis E7-5 et E1 (QUIZZARD-79).
  { path: ROUTE_MENTION_INFORMATION, Component: PageMentionInformation },
  // Écrans enseignant : garde du rôle (UC1 ; plan UC1, D5), puis l'écran.
  {
    element: <GardeCompte role="ENSEIGNANT" />,
    children: [
      { path: ROUTE_ACCUEIL_ENSEIGNANT, Component: RouteMesCours },
      // Éditeur E3 (enseignant) en `lazy` : PDF.js et l'éditeur restent hors du bundle des écrans étudiants.
      { path: '/cours/:idCours/editeur', lazy: async () => ({ Component: (await import('./RouteEditeur.tsx')).RouteEditeur }) },
      // E10 « Résultats de la séance » (UC17), en `lazy` comme l'éditeur.
      {
        path: '/cours/:idCours/resultats',
        lazy: async () => ({ Component: (await import('./RouteResultats.tsx')).RouteResultats }),
      },
      // E11 « Correction des réponses libres » (UC16), en `lazy` comme E10.
      {
        path: '/cours/:idCours/resultats/:idSession/corrections/:idQuestion',
        lazy: async () => ({ Component: (await import('./RouteCorrection.tsx')).RouteCorrection }),
      },
      { path: '/classements', lazy: async () => ({ Component: (await import('./RouteMesClassements.tsx')).RouteMesClassements }) },
      // E10Bis « Résultats d'un classement » (QUIZZARD-223), en `lazy` comme E10.
      {
        path: '/classements/:idClassement/resultats',
        lazy: async () => ({ Component: (await import('./RouteResultatsClassement.tsx')).RouteResultatsClassement }),
      },
      // Écrans projetés E13, E5 et E6 : route parente qui garde le PDF du cours ouvert de l'un à l'autre (QUIZZARD-181).
      {
        lazy: async () => ({ Component: (await import('./PresentationEnSeance.tsx')).PresentationEnSeance }),
        children: [
          // E5 « Quiz en cours » (enseignant, projeté), en `lazy` comme l'éditeur.
          { path: '/seances/:idSession', lazy: async () => ({ Component: (await import('./RouteSeance.tsx')).RouteSeance }) },
          // E13 « Présentation du cours » (enseignant, projeté, QUIZZARD-181), en `lazy` comme E5, avec PDF.js.
          {
            path: '/cours/:idCours/presentation/:idSession',
            lazy: async () => ({ Component: (await import('./RoutePresentation.tsx')).RoutePresentation }),
          },
          // E6 « Classement » (enseignant, projeté, UC11), en `lazy` comme E5.
          {
            path: '/seances/:idSession/classement',
            lazy: async () => ({ Component: (await import('./RouteClassement.tsx')).RouteClassement }),
          },
        ],
      },
    ],
  },
  // E12 « Administration » (administrateur seulement), provisoire : contenu avec l'UC19 et l'UC20.
  {
    element: <GardeCompte role="ADMINISTRATEUR" />,
    children: [{ path: ROUTE_ADMINISTRATION, Component: RouteAdministration }],
  },
  // E12 « Administration » (administrateur, UC20), en `lazy` : hors du bundle des écrans enseignant et étudiant.
  // TODO(UC1): garde du rôle administrateur (GardeCompte) à la fusion avec FEAT/uc1-authentification (plan UC20, D1).
  {
    path: '/administration',
    lazy: async () => ({ Component: (await import('./RouteAdministration.tsx')).RouteAdministration }),
  },
  // Démo sans back, en développement seulement : absente du build de production.
  ...(import.meta.env.DEV
    ? [
      { path: '/demo/administration', lazy: async () => ({ Component: (await import('./demo/DemoAdministration.tsx')).default }) },
      { path: '/demo/contenu-question', lazy: async () => ({ Component: (await import('./demo/DemoContenuQuestion.tsx')).default }) },
      { path: '/demo/question', lazy: async () => ({ Component: (await import('./demo/DemoQuestion.tsx')).default }) },
      { path: '/demo/correction', lazy: async () => ({ Component: (await import('./demo/DemoCorrection.tsx')).default }) },
      { path: '/demo/rejoindre', lazy: async () => ({ Component: (await import('./demo/DemoRejoindre.tsx')).default }) },
      { path: '/demo/editeur', lazy: async () => ({ Component: (await import('./demo/DemoEditeur.tsx')).default }) },
      { path: '/demo/classement', lazy: async () => ({ Component: (await import('./demo/DemoClassement.tsx')).default }) },
      { path: '/demo/resultats', lazy: async () => ({ Component: (await import('./demo/DemoResultats.tsx')).default }) },
    ]
    : []),
  { path: '*', element: <Navigate to="/cours" replace /> },
])

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={routeur} />
  </StrictMode>,
)
