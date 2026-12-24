import { fireEvent, render } from '@testing-library/react-native'
import { View } from 'react-native'

import {
  HauteurFeuille,
  HauteurHaut,
  useMesureBas,
  useMesureHaut,
} from '@/components/ville/etapes/commun'

// On 2026-12-24 Rétor's objection appeared over the stage and covered his face: the camera only
// knew the header and the bottom sheet, not what a step lays over the top. Each step's top layer
// and live bottom panel now tell the scene their height, and the top one says when it leaves.

jest.mock('@/services/vibrations', () => ({
  vibrerLeger: jest.fn(),
  vibrerErreur: jest.fn(),
  vibrerSucces: jest.fn(),
}))
jest.mock('@/services/enDirect/sons', () => ({ Sons: class {} }))
jest.mock('@/services/micro', () => ({ demanderMicro: jest.fn() }))
jest.mock('@/services/ville/seance', () => ({ Seance: class {} }))

function Haut() {
  const mesurer = useMesureHaut()
  return <View testID="haut" onLayout={mesurer} />
}

function Bas() {
  const mesurer = useMesureBas()
  return <View testID="bas" onLayout={mesurer} />
}

const disposition = (height: number) => ({
  nativeEvent: { layout: { x: 0, y: 0, width: 400, height } },
})

test('the top layer gives its height, then nothing once it leaves', async () => {
  const surHaut = jest.fn()
  const ecran = await render(
    <HauteurHaut.Provider value={surHaut}>
      <Haut />
    </HauteurHaut.Provider>,
  )
  await fireEvent(ecran.getByTestId('haut'), 'layout', disposition(172))
  expect(surHaut).toHaveBeenLastCalledWith(172)
  await ecran.unmount()
  expect(surHaut).toHaveBeenLastCalledWith(0)
})

test('the live bottom panel counts as the sheet does', async () => {
  const surFeuille = jest.fn()
  const ecran = await render(
    <HauteurFeuille.Provider value={surFeuille}>
      <Bas />
    </HauteurFeuille.Provider>,
  )
  await fireEvent(ecran.getByTestId('bas'), 'layout', disposition(388))
  expect(surFeuille).toHaveBeenLastCalledWith(388)
})

test('outside a scene the measures go nowhere', async () => {
  const ecran = await render(<Haut />)
  // No provider: the hook's callback is a no-op instead of a crash.
  await fireEvent(ecran.getByTestId('haut'), 'layout', disposition(90))
  expect(ecran.getByTestId('haut')).toBeTruthy()
})
