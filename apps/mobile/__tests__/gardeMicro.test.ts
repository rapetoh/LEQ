// The microphone listens only while the screen that uses it is in front (2026-11-27: it opened on
// the city's map, fifteen seconds after Roch left « Parle-moi de toi » during its preparation).
import { AppState, type AppStateStatus } from 'react-native'

type Garde = typeof import('@/services/gardeMicro')

let surEtat: (etat: AppStateStatus) => void = () => undefined

function charger(): Garde {
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, ecouteur) => {
    surEtat = ecouteur as (etat: AppStateStatus) => void
    return { remove: () => undefined } as ReturnType<typeof AppState.addEventListener>
  })
  let garde: Garde | null = null
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    garde = require('@/services/gardeMicro')
  })
  return garde!
}

describe('gardeMicro', () => {
  afterEach(() => jest.restoreAllMocks())

  it('refuses a recorder when no screen holds the microphone', () => {
    const g = charger()
    expect(g.microPermis()).toBe(false)
    expect(() => g.prendreJetonMicro()).toThrow(g.MicroHorsEcran)
  })

  it('cuts the recorders of a screen the moment it leaves', () => {
    const g = charger()
    const fermer = g.ouvrirPorteMicro()
    const couper = jest.fn()
    g.tenirMicro(g.prendreJetonMicro(), { couper })
    expect(couper).not.toHaveBeenCalled()
    fermer()
    expect(couper).toHaveBeenCalledWith('ecran')
    expect(g.microPermis()).toBe(false)
  })

  it('refuses a recorder whose screen left while it was opening', () => {
    const g = charger()
    const fermer = g.ouvrirPorteMicro()
    const jeton = g.prendreJetonMicro()
    // The native recorder takes its time; the person leaves meanwhile.
    fermer()
    // Another screen that records is in front now: the late recorder still does not belong to it.
    const fermerAutre = g.ouvrirPorteMicro()
    expect(() => g.tenirMicro(jeton, { couper: jest.fn() })).toThrow(g.MicroHorsEcran)
    fermerAutre()
  })

  it('does not cut a recorder that stopped by itself', () => {
    const g = charger()
    const fermer = g.ouvrirPorteMicro()
    const couper = jest.fn()
    const lacher = g.tenirMicro(g.prendreJetonMicro(), { couper })
    lacher()
    fermer()
    expect(couper).not.toHaveBeenCalled()
  })

  it('cuts in the background, and brings back only what can pause', () => {
    const g = charger()
    const fermer = g.ouvrirPorteMicro()
    const jeu = jest.fn()
    const debat = { couper: jest.fn(), reprendre: jest.fn() }
    g.tenirMicro(g.prendreJetonMicro(), { couper: jeu })
    g.tenirMicro(g.prendreJetonMicro(), debat)

    // A system sheet (the permission, the control centre) is not the background.
    surEtat('inactive')
    expect(jeu).not.toHaveBeenCalled()

    surEtat('background')
    expect(jeu).toHaveBeenCalledWith('pause')
    expect(debat.couper).toHaveBeenCalledWith('pause')
    expect(g.microPermis()).toBe(false)
    expect(() => g.prendreJetonMicro()).toThrow(g.MicroHorsEcran)

    surEtat('active')
    expect(debat.reprendre).toHaveBeenCalledTimes(1)
    expect(g.microPermis()).toBe(true)

    // Leaving afterwards stops the debate for good; the game was already gone.
    fermer()
    expect(debat.couper).toHaveBeenLastCalledWith('ecran')
    expect(jeu).toHaveBeenCalledTimes(1)
  })

  it('pauses a screen covered by another, and resumes it when it is back in front', () => {
    const g = charger()
    const debatEcran = new g.PorteMicro()
    debatEcran.ouvrir()
    debatEcran.devant()
    const debat = { couper: jest.fn(), reprendre: jest.fn() }
    const jeu = jest.fn()
    g.tenirMicro(g.prendreJetonMicro(), debat)
    g.tenirMicro(g.prendreJetonMicro(), { couper: jeu })

    // A notification opens a screen over the debate.
    debatEcran.derriere()
    const autre = new g.PorteMicro()
    autre.ouvrir()
    autre.devant()
    expect(debat.couper).toHaveBeenCalledWith('pause')
    expect(jeu).toHaveBeenCalledWith('pause')
    // The screen on top cannot hand the debate's microphone to anyone.
    expect(g.prendreJetonMicro()).toBe(autre)

    autre.fermer()
    debatEcran.devant()
    expect(debat.reprendre).toHaveBeenCalledTimes(1)
    expect(jeu).toHaveBeenCalledTimes(1)
    debatEcran.fermer()
    expect(debat.couper).toHaveBeenLastCalledWith('ecran')
  })

  it('does not bring back a recorder whose screen is covered when the app returns', () => {
    const g = charger()
    const debatEcran = new g.PorteMicro()
    debatEcran.ouvrir()
    debatEcran.devant()
    const debat = { couper: jest.fn(), reprendre: jest.fn() }
    g.tenirMicro(g.prendreJetonMicro(), debat)
    surEtat('background')
    const autre = new g.PorteMicro()
    autre.ouvrir()
    autre.devant()
    surEtat('active')
    expect(debat.reprendre).not.toHaveBeenCalled()
    autre.fermer()
    debatEcran.fermer()
  })
})
