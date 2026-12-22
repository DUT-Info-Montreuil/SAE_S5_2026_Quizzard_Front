import logoIut from './logo-iut-montreuil.png'
import './LogoIut.css'

/** Logo officiel de l'IUT, en en-tête de toutes les pages publiques (charte §4), embarqué dans le build. */
export function LogoIut() {
  return <img className="logo-iut" src={logoIut} alt="IUT de Montreuil" width={1030} height={948} />
}
