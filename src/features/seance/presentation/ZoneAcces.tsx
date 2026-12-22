import { LIBELLES_ANIMATION as L } from './libellesAnimation.ts'

interface ZoneAccesProps {
  lienAcces: string
  /** Adresse `data:image/png;base64,…` du QR code généré par le back ; `null` s'il manque. */
  qrCode: string | null
  modeNote: boolean
  /** Question close : le lien seul, sans QR code (la correction occupe l'écran). */
  reduite?: boolean
}

/** E5 : QR code et lien d'accès, affichés jusqu'à la fin de la séance (un étudiant peut rejoindre à tout moment). */
export function ZoneAcces({ lienAcces, qrCode, modeNote, reduite = false }: ZoneAccesProps) {
  return (
    <section className={reduite ? 'zone-acces zone-acces-reduite' : 'zone-acces'} aria-label={L.rejoindre}>
      {!reduite && qrCode !== null && <img className="zone-acces-qr" src={qrCode} alt={L.qrCode} />}
      <div className="zone-acces-texte">
        {!reduite && <p className="zone-acces-titre">{L.rejoindre}</p>}
        <p className="zone-acces-lien">{lienAcces}</p>
        {modeNote && <p className="zone-acces-note">{L.quizNote}</p>}
      </div>
    </section>
  )
}
