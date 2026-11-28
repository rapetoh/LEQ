import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react-native'
import type { ReactNode } from 'react'

import { useDrapeaux } from '@/services/configuration'
import { supabase } from '@/services/supabase'
import {
  adresseDe,
  bloquerJoueur,
  chargerBlocages,
  CLE_BLOCAGES,
  CLE_VOISINS,
  cleVoisin,
  debloquerJoueur,
  defierJoueur,
  idDeCleVoisin,
  libelleVoisin,
  lireVoisins,
  signalerJoueur,
  texteAdresse,
  titreDefi,
  useBlocages,
  useVoisins,
  voisinsPourCarte,
  type VoisinVu,
} from '@/services/ville/quartier'

// Le quartier, the service: where each player lives and what their house is called, the two
// flags that decide whether anyone lives there at all, and the three gestures on a house.

jest.mock('@/services/supabase', () => ({
  supabase: { rpc: jest.fn() },
  useSession: () => ({ pret: true, session: { user: { id: 'moi' } } }),
}))
jest.mock('@/services/configuration', () => ({ useDrapeaux: jest.fn() }))

const rpc = supabase.rpc as unknown as jest.Mock
const useDrapeauxMock = useDrapeaux as unknown as jest.Mock

const NB = ' '
const V1 = '00000000-0000-4000-8000-0000000000a1'
const V2 = '00000000-0000-4000-8000-0000000000a2'

const APPARENCE = {
  peau: '#a0643f',
  cheveux: { style: 'afro', couleur: '#231c1a' },
  tenue: 'chemise',
  haut: '#FFBD59',
  bas: '#26334f',
  chaussures: '#f4f1ea',
}

function ligne(extra: Partial<VoisinVu> = {}): Record<string, unknown> {
  return {
    id: V1,
    prenom: 'Camille',
    adresse: 14,
    apparence: APPARENCE,
    accord: 'elle',
    carriere: { cle: 'avocat', rang: 2 },
    victoires: 12,
    competences: [{ competence: 'Structure', points: 22 }],
    recentes: [],
    duel_en_cours: null,
    ...extra,
  }
}

/** No garbage collection timer: a client left behind would keep the test run alive. */
function nouveauClient(): QueryClient {
  return new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })
}

function avecRequetes() {
  const client = nouveauClient()
  const enveloppe = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  return { client, enveloppe }
}

beforeEach(() => {
  rpc.mockReset()
})

describe('the address of a house', () => {
  it('reads the street and the number from the address, the same for everyone', () => {
    expect(adresseDe(1)).toEqual({ numero: 2, rue: 'rue des Tilleuls' })
    expect(adresseDe(14)).toEqual({ numero: 4, rue: 'rue Victor-Hugo' })
    expect(texteAdresse(14)).toBe(`4${NB}rue Victor-Hugo`)
  })

  it('names the house by the first name, or by its address when the player shows none', () => {
    expect(libelleVoisin({ prenom: 'Camille', adresse: 14 })).toBe('Camille')
    expect(libelleVoisin({ prenom: null, adresse: 14 })).toBe(`4${NB}rue Victor-Hugo`)
    expect(libelleVoisin({ prenom: '  ', adresse: 1 })).toBe(`2${NB}rue des Tilleuls`)
  })

  it('titles a direct duel by the first name, or « le » and the address', () => {
    expect(titreDefi({ prenom: 'Camille', adresse: 14 }, null)).toBe('Défier Camille')
    expect(titreDefi({ prenom: null, adresse: 14 }, null)).toBe(`Défier le 4${NB}rue Victor-Hugo`)
    expect(titreDefi(null, 'Camille')).toBe('Défier Camille')
    expect(titreDefi(null, null)).toBe('Défier un ami')
  })
})

describe('the houses on the map', () => {
  it('keys each house by the player and names it as its sign reads', () => {
    const voisins = lireVoisins([ligne(), ligne({ id: V2, prenom: null, adresse: 1 })])
    const maisons = voisinsPourCarte(voisins)
    expect(maisons.map((m) => [m.cle, m.libelle])).toEqual([
      [`voisin:${V2}`, `2${NB}rue des Tilleuls`],
      [`voisin:${V1}`, 'Camille'],
    ])
    expect(maisons[1]!.apparence).toEqual(APPARENCE)
    expect(idDeCleVoisin(cleVoisin(V2))).toBe(V2)
    expect(idDeCleVoisin('tribunal')).toBeNull()
    expect(idDeCleVoisin(null)).toBeNull()
  })

  it('ranks the houses by address, so one keeps its lot when the list reorders', () => {
    const V3 = '00000000-0000-4000-8000-0000000000a3'
    const a = ligne({ id: V1, adresse: 14 })
    const b = ligne({ id: V2, adresse: 3 })
    const c = ligne({ id: V3, adresse: 27 })
    const rangs = (lignes: unknown[]) =>
      Object.fromEntries(voisinsPourCarte(lireVoisins(lignes)).map((m) => [m.cle, m.rang]))
    // An open duel first, then the latest players: someone plays, and the order changes.
    const avant = rangs([a, b, c])
    expect(rangs([c, a, b])).toEqual(avant)
    expect(avant).toEqual({
      [`voisin:${V2}`]: 0,
      [`voisin:${V1}`]: 1,
      [`voisin:${V3}`]: 2,
    })
    // The same houses send the same list, so the map has nothing to rebuild.
    expect(voisinsPourCarte(lireVoisins([c, a, b]))).toEqual(
      voisinsPourCarte(lireVoisins([a, b, c])),
    )
  })

  it('leaves out a malformed row instead of emptying the neighbourhood', () => {
    const voisins = lireVoisins([ligne(), { id: 'cassé', adresse: 'nulle part' }, null])
    expect(voisins.map((v) => v.id)).toEqual([V1])
    expect(lireVoisins(null)).toEqual([])
  })
})

describe('useVoisins, under the two flags', () => {
  it('asks nothing and holds nobody while either flag is off', async () => {
    useDrapeauxMock.mockReturnValue({ data: { ville: true, quartier: false } })
    const { enveloppe, client } = avecRequetes()
    // Even with an earlier answer in the cache, a flag off empties the neighbourhood at once.
    client.setQueryData(CLE_VOISINS, lireVoisins([ligne()]))
    const { result } = await renderHook(() => useVoisins(), { wrapper: enveloppe })
    expect(result.current.actif).toBe(false)
    expect(result.current.voisins).toEqual([])
    expect(rpc).not.toHaveBeenCalled()

    useDrapeauxMock.mockReturnValue({ data: { ville: false, quartier: true } })
    const autre = await renderHook(() => useVoisins(), { wrapper: avecRequetes().enveloppe })
    expect(autre.result.current.voisins).toEqual([])
    expect(rpc).not.toHaveBeenCalled()
  })

  it('reads the neighbourhood with both flags on', async () => {
    useDrapeauxMock.mockReturnValue({ data: { ville: true, quartier: true } })
    rpc.mockResolvedValue({ data: [ligne()], error: null })
    const { result } = await renderHook(() => useVoisins(), { wrapper: avecRequetes().enveloppe })
    await waitFor(() => expect(result.current.voisins).toHaveLength(1))
    expect(rpc).toHaveBeenCalledWith('voisins_ville')
    expect(result.current.actif).toBe(true)
  })
})

describe('the gestures on a house', () => {
  it('challenges the player directly and reads the neighbourhood and the duels again', async () => {
    rpc.mockResolvedValue({
      data: { id: '00000000-0000-4000-8000-000000000001', jeton: null },
      error: null,
    })
    const client = nouveauClient()
    const invalider = jest.spyOn(client, 'invalidateQueries')
    const id = await defierJoueur(V1, 'Le silence est-il une réponse ?', client)
    expect(id).toBe('00000000-0000-4000-8000-000000000001')
    expect(rpc).toHaveBeenCalledWith('defier_joueur', {
      p_joueur: V1,
      p_sujet: 'Le silence est-il une réponse ?',
    })
    const cles = invalider.mock.calls.map((c) => JSON.stringify(c[0]?.queryKey))
    expect(cles).toContain(JSON.stringify(CLE_VOISINS))
    expect(cles).toContain(JSON.stringify(['mes_duels']))
  })

  it('reads a refusal of the database as one the person understands', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'duel_en_cours' } })
    await expect(defierJoueur(V1, 'Sujet', nouveauClient())).rejects.toMatchObject({
      message: 'duel_en_cours',
    })
  })

  it('takes a blocked house off the map before the neighbourhood is read again', async () => {
    rpc.mockResolvedValue({ data: null, error: null })
    const client = nouveauClient()
    client.setQueryData(CLE_VOISINS, lireVoisins([ligne(), ligne({ id: V2 })]))
    await bloquerJoueur(V1, client)
    expect(rpc).toHaveBeenCalledWith('bloquer_joueur', { p_joueur: V1 })
    expect(client.getQueryData<VoisinVu[]>(CLE_VOISINS)?.map((v) => v.id)).toEqual([V2])
  })

  it('keeps the house when the block failed', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'network' } })
    const client = nouveauClient()
    client.setQueryData(CLE_VOISINS, lireVoisins([ligne()]))
    await expect(bloquerJoueur(V1, client)).rejects.toThrow('network')
    expect(client.getQueryData<VoisinVu[]>(CLE_VOISINS)).toHaveLength(1)
  })

  it('sends a report with its reason and what was typed, trimmed', async () => {
    rpc.mockResolvedValue({ data: null, error: null })
    await signalerJoueur({ joueur: V1, motif: 'autre', detail: '  des insultes  ' })
    expect(rpc).toHaveBeenCalledWith('signaler_joueur', {
      p_joueur: V1,
      p_motif: 'autre',
      p_detail: 'des insultes',
    })
    await signalerJoueur({ joueur: V1, motif: 'harcelement' })
    expect(rpc).toHaveBeenLastCalledWith('signaler_joueur', {
      p_joueur: V1,
      p_motif: 'harcelement',
      p_detail: null,
    })
  })

  it('counts a report already open on that player as sent', async () => {
    rpc.mockResolvedValue({ data: null, error: { code: 'P0001', message: 'deja_signale' } })
    await expect(signalerJoueur({ joueur: V1, motif: 'nom' })).resolves.toBeUndefined()
    rpc.mockResolvedValue({ data: null, error: { code: 'XX000', message: 'boom' } })
    await expect(signalerJoueur({ joueur: V1, motif: 'nom' })).rejects.toThrow('boom')
  })
})

describe('the blocks, in Réglages', () => {
  it('reads the people blocked, leaving out a row it cannot read', async () => {
    rpc.mockResolvedValue({
      data: [
        { id: V1, prenom: null, adresse: 14, apparence: null, bloque_le: '2026-11-27T10:00:00Z' },
        { id: 'cassé' },
      ],
      error: null,
    })
    const blocages = await chargerBlocages()
    expect(rpc).toHaveBeenCalledWith('mes_blocages')
    expect(blocages.map((b) => b.id)).toEqual([V1])
  })

  it('lifts a block and reads the neighbourhood again', async () => {
    rpc.mockResolvedValue({ data: null, error: null })
    const client = nouveauClient()
    client.setQueryData(CLE_BLOCAGES, [
      {
        id: V1,
        prenom: 'Camille',
        adresse: 14,
        apparence: null,
        bloque_le: '2026-11-27T10:00:00Z',
      },
    ])
    const invalider = jest.spyOn(client, 'invalidateQueries')
    await debloquerJoueur(V1, client)
    expect(rpc).toHaveBeenCalledWith('debloquer_joueur', { p_joueur: V1 })
    expect(client.getQueryData(CLE_BLOCAGES)).toEqual([])
    expect(invalider.mock.calls.map((c) => JSON.stringify(c[0]?.queryKey))).toContain(
      JSON.stringify(CLE_VOISINS),
    )
  })

  it('asks for no block while the neighbourhood is off', async () => {
    useDrapeauxMock.mockReturnValue({ data: { ville: true, quartier: false } })
    const { result } = await renderHook(() => useBlocages(), {
      wrapper: avecRequetes().enveloppe,
    })
    expect(result.current.actif).toBe(false)
    expect(rpc).not.toHaveBeenCalled()
  })
})
