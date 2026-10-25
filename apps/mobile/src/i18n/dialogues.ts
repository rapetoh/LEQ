// The lines of the characters of « En direct »: the viewers who write in the live chat. They
// are dialogue in a game, written the way a viewer types, and they may tease, joke and use an
// emoji (docs/STRINGS.md, « Characters speak as characters »). The interface around them stays
// in fr.ts under every rule. Provisional until Rebecca writes her own. Checked by
// `npm run strings` for typography and dashes like every other French module.

export const dialogues = {
  enDirect: {
    spectateurs: [
      'Inès',
      'malik_75',
      'léa.b',
      'Yanis',
      'Chloé',
      'tom_dlr',
      'Sofiane',
      'Manon',
      'Ibrahim',
      'jade.m',
      'Lucas',
      'Aya',
      'Nathan',
      'camille_',
      'Rayan',
      'Emma',
    ],
    chat: {
      bien: [
        '🔥🔥🔥',
        'trop bien ce live',
        'on est bien là',
        'continue comme ça',
        "j'adore le sujet",
        "ça, c'est du direct",
        "qui d'autre écoute à cette heure-ci ?",
        '❤️❤️',
        "l'ambiance 😌",
        'je reste',
        'masterclass 🔥',
        'première fois ici, je reste',
      ],
      blanc: [
        'allô ?',
        'ça a coupé ?',
        "il y a quelqu'un ?",
        'le son a sauté ?',
        'on attend 😴',
        'réveille-toi',
        'y a un blanc là',
        '…',
      ],
      retour: ['ah, ça repart', 'ouf', 'te revoilà', 're'],
      bequille: [
        '« {{mot}} » x{{n}} 💀',
        'encore un « {{mot}} »',
        'on compte les « {{mot}} » : {{n}}',
        '{{mot}}, {{mot}}, {{mot}} 😭',
      ],
      tropBas: [
        "on t'entend pas",
        'monte le son stp',
        'plus fort 🔈',
        "j'ai mis le volume à fond là",
      ],
      tropFort: ['mes oreilles 😭', 'doucement 😅', 'pas besoin de crier', 'baisse un peu'],
      bellePause: ['👏', "j'aime bien le rythme", 'ça se pose bien', 'bien dit'],
      respire: ['respire 😅', 'pause stp', 'trop vite', 'on suit plus'],
      motSaute: ["t'as sauté un mot", 'hein ?', 'relis ça', 'quoi ?'],
    },
  },
} as const
