import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import type { SujetArene } from '@leq/domaine'

import { useSession } from '../../auth/sessionContext'
import { DialogueEdition } from '../../composants/DialogueEdition'
import { useNotifier } from '../../composants/toastContext'
import { fr } from '../../fr'
import { chargerReglement, cleRequeteReglement, enregistrerReglement } from '../../services/arene'
import { ApercuReglement } from './ApercuReglement'
import styles from './SemainesAPrix.module.css'

const t = fr.sujets.semainesAPrix
const MAX = 8000

/**
 * Weeks worth a prize, at the top of the Arena page where the prizes are given: the rules,
 * written once for all of them, and how many weeks have a prize. The rules open in a dialog with
 * what people will see, the real week running now and its real prize.
 */
export function SemainesAPrix({ sujets }: { sujets: readonly SujetArene[] }) {
  const reglement = useQuery({ queryKey: cleRequeteReglement, queryFn: chargerReglement })
  const [ouvert, setOuvert] = useState(false)
  const ecrit = (reglement.data ?? '').trim() !== ''
  const avecPrix = sujets.filter((s) => s.prix && s.actif && !s.ferme_le).length

  return (
    <section className={`carte ${styles.bloc}`} aria-labelledby="semaines-a-prix">
      <div className={styles.texte}>
        <h2 id="semaines-a-prix" className={styles.titre}>
          {t.titre}
        </h2>
        {reglement.isPending ? null : (
          <p className={styles.etat}>{ecrit ? t.avecReglement(avecPrix) : t.sansReglement}</p>
        )}
      </div>
      <button
        type="button"
        className={ecrit ? 'bouton bouton-secondaire' : 'bouton bouton-principal'}
        disabled={reglement.isPending}
        onClick={() => setOuvert(true)}
      >
        {ecrit ? t.modifier : t.ecrire}
      </button>
      <DialogueEdition
        ouvert={ouvert}
        titre={t.dialogueTitre}
        description={t.dialogueDescription}
        onFermer={() => setOuvert(false)}
        large
      >
        {ouvert ? (
          <EditionReglement initial={reglement.data ?? ''} onFermer={() => setOuvert(false)} />
        ) : null}
      </DialogueEdition>
    </section>
  )
}

function EditionReglement({ initial, onFermer }: { initial: string; onFermer: () => void }) {
  const id = useId()
  const [texte, setTexte] = useState(initial)
  const { session } = useSession()
  const notifier = useNotifier()
  const clientRequetes = useQueryClient()
  const enregistrement = useMutation({
    mutationFn: async () => {
      if (!session) throw new Error('Session absente')
      await enregistrerReglement(texte.trim(), session.user.id)
    },
    onSuccess: () => {
      void clientRequetes.invalidateQueries({ queryKey: cleRequeteReglement })
      void clientRequetes.invalidateQueries({ queryKey: ['configuration'] })
      notifier({ type: 'succes', message: t.enregistre })
      onFermer()
    },
    onError: (erreur: Error) =>
      notifier({ type: 'erreur', message: t.erreur, details: erreur.message }),
  })

  return (
    <form
      className={styles.edition}
      onSubmit={(e) => {
        e.preventDefault()
        enregistrement.mutate()
      }}
    >
      {/* The dialog's title already names the text: a visible label would say it twice. */}
      <textarea
        id={`${id}-texte`}
        aria-label={t.dialogueTitre}
        className="champ"
        rows={12}
        maxLength={MAX}
        value={texte}
        onChange={(e) => setTexte(e.target.value)}
      />
      <p className={styles.compteur}>{fr.configuration.caracteres(texte.length, MAX)}</p>
      <ApercuReglement texte={texte} />
      <div className={styles.pied}>
        <button
          type="submit"
          className="bouton bouton-principal"
          disabled={enregistrement.isPending || texte.trim() === initial.trim()}
        >
          {fr.commun.enregistrer}
        </button>
        <button type="button" className="bouton bouton-discret" onClick={onFermer}>
          {fr.commun.annuler}
        </button>
      </div>
    </form>
  )
}
