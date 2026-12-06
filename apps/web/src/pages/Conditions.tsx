import { useNavigate } from 'react-router'

import { Bouton } from '../composants/Bouton'
import { Sigle } from '../composants/Sigle'
import { fr } from '../fr'

export function Conditions() {
  const naviguer = useNavigate()
  return (
    <main className="document">
      <div className="entete-marque">
        <Sigle />
      </div>
      <h1>{fr.legal.conditionsTitre}</h1>
      <p className="petit">{fr.legal.miseAJour}</p>

      {fr.legal.conditions.map((section) => (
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
