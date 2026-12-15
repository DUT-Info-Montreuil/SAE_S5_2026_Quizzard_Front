// Destinations STOMP de l'écran projeté E6 (docs/API.md du back, §4). Seul endroit où elles sont écrites pour E6.
// Réception seule (CLAUDE.md, règle 4) : le front ne publie rien.
//
// `classement` : classement complet après la clôture de chaque question. Le back ne le diffuse pas encore (docs/API.md
// du back, §3.6 : « pas encore diffusé ») ; E6 s'y abonne quand même et relit le classement par REST à chaque message
// `etat` (changement d'état, dont la clôture d'une question), ce qui suffit à tenir le délai de 2 secondes.
// `connectes` : `{nombre}` à chaque entrée ou départ d'un participant. Avant la première clôture, aucun classement
// n'est diffusé : E6 relit alors le classement par REST pour tenir à jour le nombre de participants (QUIZZARD-153).

export function destinationsClassement(codeAcces: string) {
  const base = `/topic/sessions/${codeAcces}`
  return {
    classement: `${base}/classement`,
    etat: `${base}/etat`,
    connectes: `${base}/connectes`,
  } as const
}
