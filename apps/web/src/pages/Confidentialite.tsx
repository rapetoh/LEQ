import { useNavigate } from 'react-router'

import { Bouton } from '../composants/Bouton'
import { Sigle } from '../composants/Sigle'
import { fr } from '../fr'

// Chapter 2, written for the person reading it: what is kept, who processes it, what they can do.
export function Confidentialite() {
  const naviguer = useNavigate()
  return (
    <main className="document">
      <div className="entete-marque">
        <Sigle />
      </div>
      <h1>{fr.legal.confidentialiteTitre}</h1>
      <p className="petit">{fr.legal.miseAJour}</p>

      {fr.legal.confidentialite.map((section) => (
        <section key={section.titre}>
          <h2>{section.titre}</h2>
          {section.paragraphes.map((paragraphe) => (
            <p key={paragraphe}>{paragraphe}</p>
          ))}
        </section>
      ))}

      <h2>{fr.legal.contactTitre}</h2>
      <p>{fr.legal.contactTexte}</p>

      <div className="pousse">
        <Bouton libelle={fr.legal.retour} variante="texte" onClick={() => void naviguer(-1)} />
      </div>
    </main>
  )
}
