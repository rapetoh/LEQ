import { useLocation, useNavigate } from 'react-router'

import { fr } from '../fr'
import { Sigle } from './Sigle'

type Section = { readonly titre: string; readonly paragraphes: readonly string[] }

/**
 * A legal page: the brand, the title, its date, then one block per subject. « Revenir » shows
 * only when the person came from another page of the site: the app opens these pages straight
 * in the browser, where going back inside the site leads nowhere.
 */
export function Document({ titre, sections }: { titre: string; sections: readonly Section[] }) {
  const naviguer = useNavigate()
  const { key } = useLocation()
  const adresse = fr.legal.contactAdresse
  return (
    <main className="document">
      <header className="document-entete">
        <Sigle hauteur={24} />
        <h1>{titre}</h1>
        <p className="petit">{fr.legal.miseAJour}</p>
      </header>

      {sections.map((section) => (
        <section key={section.titre} className="document-section">
          <h2>{section.titre}</h2>
          {section.paragraphes.map((paragraphe) => (
            <p key={paragraphe}>{paragraphe}</p>
          ))}
        </section>
      ))}

      <section className="document-section">
        <h2>{fr.legal.contactTitre}</h2>
        <p>
          {fr.legal.contactTexte} <a href={`mailto:${adresse}`}>{adresse}</a>
        </p>
      </section>

      {key !== 'default' ? (
        <button type="button" className="document-retour" onClick={() => void naviguer(-1)}>
          {fr.legal.retour}
        </button>
      ) : null}
    </main>
  )
}
