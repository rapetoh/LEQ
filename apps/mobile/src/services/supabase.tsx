import AsyncStorage from '@react-native-async-storage/async-storage'
import { createClient, type Session } from '@supabase/supabase-js'
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { AppState, Platform } from 'react-native'

import { CLES, ecrireBooleen, lireBooleen } from './stockage'

const url = process.env.EXPO_PUBLIC_SUPABASE_URL
const clePubliable = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY

if (!url || !clePubliable) {
  throw new Error(
    'EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY are missing. Copy .env.example to .env.',
  )
}

// Session persistence per the current Supabase React Native guide: AsyncStorage as the
// auth storage and auto refresh only while the app is in the foreground (supabase-js 2.115
// coordinates refreshes without a lock; the lock option is deprecated). Encrypting the session (SecureStore + aes-js) is deliberately not done:
// the anonymous session only guards the person's own rows and RLS holds the line.
export const supabase = createClient(url, clePubliable, {
  auth: {
    ...(Platform.OS !== 'web' ? { storage: AsyncStorage } : {}),
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
})

if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (etat) => {
    if (etat === 'active') {
      void supabase.auth.startAutoRefresh()
    } else {
      void supabase.auth.stopAutoRefresh()
    }
  })
}

let promesseConnexion: Promise<Session | null> | null = null

/**
 * Returns the current session, creating an anonymous one on the first launch (decision 5:
 * the diagnostic happens before any account). Safe to call several times: the sign-in
 * runs at most once per process.
 */
export function connecterAnonymement(): Promise<Session | null> {
  if (!promesseConnexion) {
    promesseConnexion = (async () => {
      const { data, error } = await supabase.auth.getSession()
      if (error) throw error
      if (data.session) return data.session
      const anonyme = await supabase.auth.signInAnonymously()
      if (anonyme.error) throw anonyme.error
      return anonyme.data.session
    })().finally(() => {
      // The next call checks again: after a sign-out (account deletion) a new anonymous
      // session is created; after a failure (offline first launch) a retry is possible.
      promesseConnexion = null
    })
  }
  return promesseConnexion
}

// Whether this phone holds, or held, an account (CLES.compteSurTelephone): a guest session with
// it still set means the account ended this phone's session without the person signing out.
let surCompteConnu: ((connu: boolean) => void) | null = null
let compteRetenu = false
let departDemande = false

/** An account's session: the phone remembers it holds one, once per launch. */
function retenirCompte(session: Session | null): void {
  if (!session || session.user.is_anonymous === true || departDemande) return
  surCompteConnu?.(true)
  if (compteRetenu) return
  compteRetenu = true
  void ecrireBooleen(CLES.compteSurTelephone, true)
}

/**
 * Called before a sign-out the person asked for, and before an account deletion: the phone
 * forgets it held an account, so the guest session that follows is not taken for a lost one. A
 * token refreshed in between cannot set it again.
 */
export async function oublierCompteSurTelephone(): Promise<void> {
  departDemande = true
  compteRetenu = false
  surCompteConnu?.(false)
  await ecrireBooleen(CLES.compteSurTelephone, false)
}

export type EtatSession = {
  session: Session | null
  /** True once the bootstrap has finished, with or without a session. */
  pret: boolean
  erreur: Error | null
  reessayer: () => void
  /**
   * This phone held an account and is now a guest without the person having signed out: the
   * account ended this phone's session (2026-12-23). Cleared when an account signs in again.
   */
  sessionPerdue: boolean
}

const ContexteSession = createContext<EtatSession | null>(null)

export function FournisseurSession({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [pret, setPret] = useState(false)
  const [erreur, setErreur] = useState<Error | null>(null)
  const [essai, setEssai] = useState(0)
  const [compteConnu, setCompteConnu] = useState(false)

  useEffect(() => {
    let actif = true
    connecterAnonymement()
      .then((s) => {
        if (!actif) return
        setSession(s)
        retenirCompte(s)
      })
      .catch((e: unknown) => {
        if (actif) setErreur(e instanceof Error ? e : new Error(String(e)))
      })
      .finally(() => {
        if (actif) setPret(true)
      })
    return () => {
      actif = false
    }
  }, [essai])

  useEffect(() => {
    surCompteConnu = setCompteConnu
    void lireBooleen(CLES.compteSurTelephone).then((connu) => {
      if (connu && !departDemande) setCompteConnu(true)
    })
    return () => {
      surCompteConnu = null
    }
  }, [])

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((evenement, nouvelle) => {
      setSession(nouvelle)
      // Signed out, by the person or because the account ended this phone's session: the phone
      // goes on as a guest, as on the first launch, never without any session (2026-12-23).
      if (evenement === 'SIGNED_OUT') {
        departDemande = false
        void connecterAnonymement()
          .then((s) => setSession(s))
          .catch(() => undefined)
      } else retenirCompte(nouvelle)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const valeur = useMemo<EtatSession>(
    () => ({
      session,
      pret,
      erreur,
      // The reset happens here, in the event, so the effect only reacts to the retry counter.
      reessayer: () => {
        setPret(false)
        setErreur(null)
        setEssai((n) => n + 1)
      },
      sessionPerdue: compteConnu && session?.user.is_anonymous === true,
    }),
    [session, pret, erreur, compteConnu],
  )

  return <ContexteSession.Provider value={valeur}>{children}</ContexteSession.Provider>
}

export function useSession(): EtatSession {
  const contexte = useContext(ContexteSession)
  if (!contexte) throw new Error('useSession must be used inside FournisseurSession')
  return contexte
}
