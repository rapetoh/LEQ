// The touch of a game: a light tap for a word caught, a buzz for a filler touched, a long one
// for a game won. Read lazily: a development build made before expo-haptics was added has no
// native module, and a missing vibration must never stop a game.

type Haptique = typeof import('expo-haptics')

let module: Haptique | null | undefined

function haptique(): Haptique | null {
  if (module !== undefined) return module
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    module = require('expo-haptics') as Haptique
  } catch {
    module = null
  }
  return module
}

export function vibrerLeger(): void {
  void haptique()
    ?.impactAsync(haptique()!.ImpactFeedbackStyle.Light)
    .catch(() => undefined)
}

export function vibrerErreur(): void {
  void haptique()
    ?.notificationAsync(haptique()!.NotificationFeedbackType.Error)
    .catch(() => undefined)
}

export function vibrerSucces(): void {
  void haptique()
    ?.notificationAsync(haptique()!.NotificationFeedbackType.Success)
    .catch(() => undefined)
}
