import { describe, expect, it } from 'vitest'
import { ScenarioSchema, type Activite, type ScenarioRow } from '@leq/domaine'
import {
  commandeDecor,
  commandePortrait,
  etatScene,
  etatsPresents,
  filtrerScenes,
  grouperScenes,
  partagerDepassements,
  saisieDepuisScene,
  validerLieu,
  validerSaisieScene,
  saisieDepuisLieu,
} from './ville'

// The admin's model of La Ville: what the 3D page is told, the state a scene shows, the filters,
// and the forms Rebecca corrects scenes and places with.

const MAMADOU = {
  peau: '#7a4528',
  cheveux: { style: 'court' as const, couleur: '#231c1a' },
  tenue: 'tablier' as const,
  tablier: '#2f6b3a',
  lunettes: undefined,
}

const CONTENU = ScenarioSchema.parse({
  version: 1,
  accroche: 'Mamadou vend un vélo trop cher pour toi.',
  situation: 'Il en demande 180 €, tu as 150 €.',
  decor: {
    cle: 'marche',
    distribution: [
      { personnage: 'mamadou', place: 'vendeur' },
      { personnage: 'inconnu', place: 'client' },
      { personnage: 'toi', place: 'client' },
    ],
    vue: 'client',
  },
  etapes: [
    {
      mecanique: 'repondre',
      consigne: 'Réponds à Mamadou.',
      par: 'mamadou',
      questions: [
        {
          texte: 'Pourquoi ce vélo ?',
          attendu: [{ cle: 'usage', description: 'Dit à quoi le vélo servira.' }],
          conseil: 'Dis à quoi il te servira.',
        },
      ],
      minimum: 1,
    },
  ],
})

const activite = (id: string, cle: string, lieu: string): Activite => ({
  id,
  cle,
  lieu,
  titre: cle,
  description: '',
  mecanique: 'dialoguer',
  competences: [],
  ordre: 1,
  provisoire: true,
  actif: true,
})

const scene = (id: string, titre: string, activiteId: string): ScenarioRow => ({
  id,
  cle: id,
  activite_id: activiteId,
  titre,
  contenu: CONTENU,
  origine: 'banque',
  proprietaire_id: null,
  publie_le: null,
  provisoire: true,
  actif: true,
})

describe('the commands of the 3D page', () => {
  it('dresses the cast from the database, puts « toi » in the default look, leaves out a stranger', () => {
    const commande = commandeDecor(CONTENU.decor, new Map([['mamadou', MAMADOU]]))
    expect(commande).toMatchObject({
      type: 'decor',
      decor: 'marche',
      vue: 'client',
      moment: 'jour',
    })
    if (commande.type !== 'decor') throw new Error('decor attendu')
    expect(commande.acteurs.map((a) => a.cle)).toEqual(['mamadou', 'toi'])
    expect('lunettes' in commande.acteurs[0]!.apparence).toBe(false)
  })

  it('draws a character alone in the portrait decor', () => {
    expect(commandePortrait('mamadou', MAMADOU)).toMatchObject({
      decor: 'portrait',
      acteurs: [{ cle: 'mamadou', place: 'modele' }],
      vue: 'face',
    })
  })
})

describe('the list of scenes', () => {
  it('shows where a scene comes from, and whether the bank one is still provisional', () => {
    expect(etatScene({ origine: 'banque', provisoire: true })).toBe('provisoire')
    expect(etatScene({ origine: 'banque', provisoire: false })).toBe('validee')
    expect(etatScene({ origine: 'rebecca', provisoire: false })).toBe('rebecca')
    expect(etatScene({ origine: 'generateur', provisoire: true })).toBe('generateur')
  })

  it('filters by place, by activity and by the words of the title, accents aside', () => {
    const activites = [
      activite('a1', 'marchander', 'marche'),
      activite('a2', 'plaider', 'tribunal'),
    ]
    const scenes = [
      scene('s1', 'Le vélo de Mamadou', 'a1'),
      scene('s2', "L'affaire du coq", 'a2'),
      scene('s3', 'Les tomates', 'a1'),
    ]
    const ids = (f: Parameters<typeof filtrerScenes>[2]) =>
      filtrerScenes(scenes, activites, f).map((s) => s.id)
    expect(ids({ lieu: 'marche', activite: '', recherche: '' })).toEqual(['s1', 's3'])
    expect(ids({ lieu: '', activite: 'plaider', recherche: '' })).toEqual(['s2'])
    expect(ids({ lieu: '', activite: '', recherche: 'VELO mamadou' })).toEqual(['s1'])
  })

  it('filters by state, and lists the states present once each', () => {
    const activites = [activite('a1', 'marchander', 'marche')]
    const scenes = [
      scene('s1', 'Le vélo', 'a1'),
      { ...scene('s2', 'Les tomates', 'a1'), origine: 'rebecca' as const, provisoire: false },
    ]
    expect(etatsPresents(scenes)).toEqual(['provisoire', 'rebecca'])
    expect(etatsPresents([scenes[0]!])).toEqual(['provisoire'])
    const lus = filtrerScenes(scenes, activites, {
      lieu: '',
      activite: '',
      recherche: '',
      etat: 'rebecca',
    })
    expect(lus.map((s) => s.id)).toEqual(['s2'])
  })

  it('groups sorted scenes by place, then by activity', () => {
    const activites = [
      activite('a1', 'marchander', 'marche'),
      activite('a2', 'criee', 'marche'),
      activite('a3', 'plaider', 'tribunal'),
    ]
    const lieux = [
      { cle: 'marche', nom: 'Marché' },
      { cle: 'tribunal', nom: 'Tribunal' },
    ] as unknown as Parameters<typeof grouperScenes>[2]
    const groupes = grouperScenes(
      [
        scene('s1', 'Le vélo', 'a1'),
        scene('s2', 'Les tomates', 'a1'),
        scene('s3', 'La criée', 'a2'),
        scene('s4', "L'affaire du coq", 'a3'),
      ],
      activites,
      lieux,
    )
    expect(groupes.map((g) => [g.lieu?.nom, g.total])).toEqual([
      ['Marché', 3],
      ['Tribunal', 1],
    ])
    expect(groupes[0]!.activites.map((a) => [a.cle, a.scenes.length])).toEqual([
      ['marchander', 2],
      ['criee', 1],
    ])
  })
})

describe('editing a scene', () => {
  it('puts her texts back in the scene, with the French typography', () => {
    const saisie = saisieDepuisScene({ titre: 'Le vélo', contenu: CONTENU })
    saisie.accroche = 'Mamadou te vend son vélo : à toi de jouer ?'
    saisie.etapes[0]!.textes[0]!.valeur = 'Parle de ton trajet.'
    const r = validerSaisieScene(CONTENU, saisie)
    if (!r.ok) throw new Error('valide attendu')
    expect(r.valeur.contenu.accroche).toBe('Mamadou te vend son vélo : à toi de jouer ?')
    const etape = r.valeur.contenu.etapes[0]
    expect(etape?.mecanique === 'repondre' && etape.questions[0]?.conseil).toBe(
      'Parle de ton trajet.',
    )
  })

  it('refuses an empty field, a long dash and a title the phone cannot show', () => {
    const saisie = saisieDepuisScene({ titre: 'Le vélo', contenu: CONTENU })
    saisie.titre = 'x'.repeat(41)
    saisie.situation = 'Il en demande 180 € — trop cher.'
    saisie.etapes[0]!.consigne = '  '
    const r = validerSaisieScene(CONTENU, saisie)
    expect(r.ok).toBe(false)
    if (r.ok) return
    expect(r.erreurs).toEqual({
      titre: { code: 'long', max: 40 },
      situation: { code: 'tiret', max: 280 },
      'etapes.0.consigne': { code: 'requis', max: null },
    })
  })

  it('lets her reword a card of « Du tac au tac », and keeps its answers', () => {
    const carte = (n: number) => ({
      situation: `On te coupe la parole ${n}.`,
      bonne: 'Je termine ma phrase.',
      mauvaise: 'Pardon, vas-y.',
      pourquoi: 'Garder la parole, sans hausser le ton.',
    })
    const contenu = ScenarioSchema.parse({
      ...CONTENU,
      etapes: [
        ...CONTENU.etapes,
        {
          mecanique: 'reflexe',
          consigne: 'Réponds vite.',
          cartes: [1, 2, 3, 4].map(carte),
          minimum: 3,
        },
      ],
    })
    const saisie = saisieDepuisScene({ titre: 'Le vélo', contenu })
    const textes = saisie.etapes[1]!.textes
    expect(textes.map((x) => x.chemin).slice(0, 2)).toEqual([
      'cartes.0.situation',
      'cartes.0.pourquoi',
    ])
    textes[0]!.valeur = 'Un client te coupe : que fais-tu ?'
    const r = validerSaisieScene(contenu, saisie)
    if (!r.ok) throw new Error('valide attendu')
    const etape = r.valeur.contenu.etapes[1]
    if (etape?.mecanique !== 'reflexe') throw new Error('reflexe attendu')
    expect(etape.cartes[0]).toEqual({
      ...carte(1),
      situation: 'Un client te coupe\u00a0: que fais-tu\u202f?',
    })
  })

  it('lets her reword why a piece of « Va à l’essentiel » can go, piece by piece', () => {
    const contenu = ScenarioSchema.parse({
      ...CONTENU,
      etapes: [
        ...CONTENU.etapes,
        {
          mecanique: 'couper',
          consigne: 'Touche ce que ton boniment peut perdre.',
          passages: [
            {
              segments: [
                { texte: 'Ce vélo,', superflu: false },
                { texte: 'alors, euh,', superflu: true, pourquoi: 'Deux mots pour rien.' },
                { texte: 'roule très bien.', superflu: false },
                { texte: 'Enfin, je crois.', superflu: true },
              ],
              explication: 'Les hésitations font douter du vélo.',
            },
          ],
        },
      ],
    })
    const saisie = saisieDepuisScene({ titre: 'Le vélo', contenu })
    const textes = saisie.etapes[1]!.textes
    // A piece written before the reasons has none to reword.
    expect(textes.map((x) => [x.chemin, x.genre, x.numeros])).toEqual([
      ['passages.0.explication', 'explicationPassage', [1]],
      ['passages.0.segments.1.pourquoi', 'pourquoiMorceau', [1, 1]],
    ])
    textes[1]!.valeur = 'Trois mots avant ton vélo : ils retardent la vente.'
    const r = validerSaisieScene(contenu, saisie)
    if (!r.ok) throw new Error('valide attendu')
    const etape = r.valeur.contenu.etapes[1]
    if (etape?.mecanique !== 'couper') throw new Error('couper attendu')
    expect(etape.passages[0]!.segments[1]).toEqual({
      texte: 'alors, euh,',
      superflu: true,
      pourquoi: 'Trois mots avant ton vélo : ils retardent la vente.',
    })
  })

  it('holds only the three opening fields to their length', () => {
    const { bloquants, autres } = partagerDepassements('Le vélo', {
      ...CONTENU,
      accroche: 'a'.repeat(91),
      etapes: CONTENU.etapes.map((e) => ({ ...e, consigne: 'c'.repeat(111) })),
    })
    expect(bloquants.map((d) => d.chemin)).toEqual(['accroche'])
    expect(autres.map((d) => d.chemin)).toEqual(['etapes.0.consigne'])
  })
})

describe('editing a place', () => {
  const lieu = {
    nom: 'Tribunal',
    description: 'Défends une cause.',
    ouverture: { genre: 'toujours' as const },
    ordre: 1,
    actif: true,
  }

  it('opens a place after a number of wins, or at a rank of a career', () => {
    const victoires = validerLieu({ ...saisieDepuisLieu(lieu), genre: 'victoires', victoires: '4' })
    expect(victoires.ok && victoires.valeur.ouverture).toEqual({ genre: 'victoires', n: 4 })
    const rang = validerLieu({
      ...saisieDepuisLieu(lieu),
      genre: 'rang',
      carriere: 'avocat',
      rang: '2',
    })
    expect(rang.ok && rang.valeur.ouverture).toEqual({ genre: 'rang', carriere: 'avocat', rang: 2 })
  })

  it('keeps whether the place is open from the start for its onboarding context', () => {
    expect(saisieDepuisLieu(lieu).porte).toBe(false)
    const porte = validerLieu({ ...saisieDepuisLieu({ ...lieu, porte: true }) })
    expect(porte.ok && porte.valeur.porte).toBe(true)
  })

  it('asks for a career and at least one win', () => {
    const r = validerLieu({ ...saisieDepuisLieu(lieu), genre: 'victoires', victoires: '0' })
    expect(!r.ok && r.erreurs).toEqual({ victoires: 'victoires' })
    const sans = validerLieu({ ...saisieDepuisLieu(lieu), genre: 'rang', carriere: '' })
    expect(!sans.ok && sans.erreurs).toEqual({ carriere: 'carriere' })
  })
})
