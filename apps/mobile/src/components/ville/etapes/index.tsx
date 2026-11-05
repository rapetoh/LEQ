// One step of a scene, played by its mechanic's component.
import type { EtapeScene } from '@leq/domaine'

import type { ContexteScene, EchecEtape, ResultatEtape } from './commun'
import { EtapeDebattre, EtapeDialoguer } from './Conversation'
import { EtapeCouper, EtapeMemoire, EtapePauses, EtapeReflexe, EtapeTri } from './Jeux'
import { EtapeDire, EtapeEchauffer, EtapeImproviser, EtapeRaconter } from './Parler'
import { EtapePlaider } from './Plaider'
import { EtapeObserver, EtapeReperer } from './Regarder'
import { EtapeRepondre } from './Repondre'
import { EtapeEcouterTon, EtapeLireSalle } from './Salle'
import { EtapeChoisir, EtapeJuger, EtapeOrdonner } from './Silencieuses'
import { EtapeTenir } from './Tenir'

export type { ContexteScene, EchecEtape, LigneBilan, ResultatEtape } from './commun'

type Props = {
  etape: EtapeScene
  index: number
  ctx: ContexteScene
  surFin: (r: ResultatEtape) => void
  surEchec: (e: EchecEtape) => void
}

export function Etape({ etape, ...p }: Props) {
  switch (etape.mecanique) {
    case 'plaider':
      return <EtapePlaider etape={etape} {...p} />
    case 'repondre':
      return <EtapeRepondre etape={etape} {...p} />
    case 'tenir':
      return <EtapeTenir etape={etape} {...p} />
    case 'dialoguer':
      return <EtapeDialoguer etape={etape} {...p} />
    case 'dire':
      return <EtapeDire etape={etape} {...p} />
    case 'improviser':
      return <EtapeImproviser etape={etape} {...p} />
    case 'raconter':
      return <EtapeRaconter etape={etape} {...p} />
    case 'debattre':
      return <EtapeDebattre etape={etape} {...p} />
    case 'echauffer':
      return <EtapeEchauffer etape={etape} {...p} />
    case 'choisir':
      return <EtapeChoisir etape={etape} {...p} />
    case 'juger':
      return <EtapeJuger etape={etape} {...p} />
    case 'ordonner':
      return <EtapeOrdonner etape={etape} {...p} />
    case 'reperer':
      return <EtapeReperer etape={etape} {...p} />
    case 'observer':
      return <EtapeObserver etape={etape} {...p} />
    case 'couper':
      return <EtapeCouper etape={etape} {...p} />
    case 'reflexe':
      return <EtapeReflexe etape={etape} {...p} />
    case 'ecouter_ton':
      return <EtapeEcouterTon etape={etape} {...p} />
    case 'lire_salle':
      return <EtapeLireSalle etape={etape} {...p} />
    case 'pauses':
      return <EtapePauses etape={etape} {...p} />
    case 'memoire':
      return <EtapeMemoire etape={etape} {...p} />
    case 'tri':
      return <EtapeTri etape={etape} {...p} />
  }
}
