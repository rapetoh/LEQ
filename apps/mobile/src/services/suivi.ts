import * as Sentry from '@sentry/react-native'

// Crash reports, so a crash on someone's phone reaches us without them having to write. Errors
// only: no session replay, no screenshot, no view hierarchy, no person attached, and no console
// breadcrumb, because a log line can carry the words of a take. Off in development and without a
// DSN (a developer's machine, the tests).

const DSN = process.env.EXPO_PUBLIC_SENTRY_DSN ?? ''

export function demarrerSuivi(): void {
  if (!DSN || __DEV__) return
  Sentry.init({
    dsn: DSN,
    sendDefaultPii: false,
    attachScreenshot: false,
    attachViewHierarchy: false,
    tracesSampleRate: 0,
    enableAutoSessionTracking: true,
    beforeBreadcrumb: (miette) => (miette.category === 'console' ? null : miette),
  })
}

/** A render error the error boundary caught: the app stayed open, and we still hear of it. */
export function signalerErreur(erreur: unknown): void {
  if (!DSN || __DEV__) return
  Sentry.captureException(erreur)
}

/** The root component, wrapped so a crash during startup is reported too. */
export function envelopperRacine(composant: () => React.JSX.Element): () => React.JSX.Element {
  return DSN && !__DEV__ ? (Sentry.wrap(composant) as () => React.JSX.Element) : composant
}
