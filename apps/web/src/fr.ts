/**
 * Every user-facing string of the public surface (decision 17): plain French, tutoiement,
 * buttons are verbs, messages are information. No aphorism, no slogan, no sentence built on
 * a negated opposite ("X, pas Y"), no em dash, the inclusive dot as in the mockup. See
 * docs/STRINGS.md. Someone opening a duel link has never heard of LEQ, so the page explains
 * itself in three sentences and then gets out of the way.
 */
export const fr = {
  app: {
    nom: 'LEQ',
  },
  commun: {
    bulle: 'Bulle, la mascotte de LEQ',
    chargement: 'Chargement',
    reessayer: 'Réessayer',
    fermer: 'Fermer',
  },

  duel: {
    surtitre: 'Duel de parole',
    titre: 'Tu as été défié·e.',
    titreDe: (prenom: string) => `${prenom} te défie.`,
    intro: 'Tu découvriras sa réponse après avoir envoyé la tienne.',
    sujetTitre: 'Le sujet',
    vs: 'VS',
    toi: 'Toi',
    delai: (heures: string) => `Il te reste ${heures} pour répondre.`,
    delaiCourt: "Il te reste moins d'une heure pour répondre.",
    plafond: (duree: string) => `${duree} au maximum`,
    surDuree: (duree: string) => `sur ${duree}`,
    tempsEcoule: 'Temps enregistré',

    // The three gestures.
    commencer: 'Enregistrer ma réponse',
    arreter: 'Terminer',
    refaire: 'Refaire',
    envoyer: 'Envoyer ma réponse',
    envoyerEncore: 'Envoyer encore',
    echecAnalyse: "L'analyse n'a pas abouti. Ta prise est conservée, tu peux la renvoyer.",
    tropCourte: (secondes: number) => `Parle au moins ${secondes} secondes avant de terminer.`,
    minimum: (secondes: number) => `${secondes} secondes minimum`,

    // States.
    preparation: 'Ouverture du micro',
    enCours: 'Enregistrement en cours',
    prete: 'Ta réponse est prête.',
    conservation: 'Ta réponse reste en ligne le temps du duel, puis elle est supprimée.',
    envoi: 'Envoi en cours',
    analyse: 'Analyse en cours',
    analyseDetail: "Ça prend moins d'une minute.",
    attenteTitre: 'Ta réponse est envoyée.',
    attenteDetail: 'Tu recevras le verdict par e-mail.',

    // Verdict, for the invitee.
    // Qui répond.
    prenomChamp: 'Ton prénom',
    emailChamp: 'Ton adresse e-mail',
    emailAide: 'Pour recevoir le verdict.',
    prenomManquant: 'Écris ton prénom.',
    emailManquant: 'Écris une adresse e-mail valable.',

    verdictTitre: "Verdict de l'analyse",
    gagne: 'Tu gagnes.',
    perdu: "L'autre personne gagne.",
    perduContre: (prenom: string) => `${prenom} gagne.`,
    egalite: 'Égalité.',
    sansVerdict: 'Pas de vainqueur.',
    expireSansReponse: "L'autre personne n'a pas répondu à temps.",
    expireSansReponseDe: (prenom: string) => `${prenom} n'a pas répondu à temps.`,
    expireSansMaReponse: "Tu n'as pas répondu à temps.",
    maReponse: 'Ta réponse',
    saReponse: 'Sa réponse',
    saReponseDe: (prenom: string) => `La réponse de ${prenom}`,
    ecoutes: 'Vos deux réponses restent disponibles ici pendant deux jours.',

    // Refusals and failures, in the person's words.
    introuvable: 'Ce lien ne mène à aucun duel.',
    introuvableDetail: "Demande un nouveau lien à la personne qui t'a défié·e.",
    closTitre: 'Ce duel est terminé.',
    closDetail: 'Si tu as répondu, le verdict est dans tes e-mails.',
    expireTitre: 'Le délai est passé.',
    expireDetail: "Ce duel s'est fermé sans vainqueur.",
    completTitre: 'Ce duel a déjà sa réponse.',
    completDetail:
      "Si c'est toi qui as répondu, rouvre ce lien sur l'appareil où tu as enregistré.",
    surSoiTitre: "C'est ton propre duel.",
    surSoiDetail: 'Ouvre LEQ pour suivre ce duel.',
    erreur: "Ça n'a pas marché. L'erreur vient de chez nous.",

    // Microphone.
    microTitre: 'Le micro est nécessaire.',
    microDetail: 'Autorise le micro dans ton navigateur, puis recharge la page.',
    navigateurTitre: "Ce navigateur ne gère pas l'enregistrement.",
    navigateurDetail: 'Ouvre le lien dans Safari, Chrome ou Firefox, ou installe LEQ.',

    // The app.
    quEstCeQueLeq: "LEQ, c'est quoi",
    presentation:
      'Entraîne-toi à parler en public. LEQ mesure ton débit, tes silences et tes mots béquilles, et te dit quoi travailler.',
    installer: 'Installer LEQ',
  },

  legal: {
    confidentialiteTitre: 'Politique de confidentialité',
    conditionsTitre: "Conditions d'utilisation",
    miseAJour: 'Mise à jour le 23 décembre 2026',
    confidentialite: [
      {
        titre: 'Ta voix',
        paragraphes: [
          'Chaque prise est analysée puis supprimée. Seuls tes résultats sont conservés : tes mesures, le texte de ce que tu as dit et le retour écrit.',
          "Une prise envoyée dans l'Arène ou en duel reste en ligne jusqu'à la fin du sujet ou du duel, puis elle est supprimée.",
          "Pendant un face-à-face, le son n'est pas enregistré. Seul le texte du débat est conservé, pour ton débrief.",
        ],
      },
      {
        titre: 'Ce que LEQ conserve',
        paragraphes: [
          "Ton adresse e-mail, ton prénom et ta photo si tu en ajoutes une, la région que tu choisis, tes réponses aux questions d'accueil, tes résultats, ta série, tes points et ton abonnement si tu en prends un.",
          "LEQ mesure aussi l'usage de l'application, comme les écrans ouverts, et reçoit un rapport en cas de plantage, pour l'améliorer. Ces mesures et ces rapports ne contiennent ni ta voix ni ce que tu dis.",
        ],
      },
      {
        titre: 'Qui traite tes données',
        paragraphes: [
          "Des prestataires techniques, pour le seul fonctionnement de LEQ : l'hébergement des comptes et de la base de données en Irlande, l'analyse des prises en France, la transcription de la parole et le face-à-face aux États-Unis, la mesure d'usage aux États-Unis, les rapports de plantage en Allemagne, les abonnements aux États-Unis, l'envoi des notifications.",
          'Tes données ne sont jamais vendues et ne servent à aucune publicité.',
        ],
      },
      {
        titre: 'Tes droits',
        paragraphes: [
          "Tu peux supprimer ton compte à tout moment dans les Réglages de l'application. Ton profil, tes résultats et tes prises sont alors supprimés.",
          'Tu peux aussi y demander une copie de tes données. Tu la reçois par e-mail.',
        ],
      },
      {
        titre: 'Répondre à un duel sans compte',
        paragraphes: [
          "Répondre à un duel ne demande pas de compte. Ton prénom et ton adresse e-mail servent à t'envoyer le verdict, puis ils sont supprimés.",
        ],
      },
    ],
    conditions: [
      {
        titre: 'Le service',
        paragraphes: [
          "LEQ t'entraîne à parler en public : défis, scènes, jeux, duels et débats, avec un retour sur chaque prise.",
          "Les retours et les verdicts sont produits par une analyse automatique. Ils servent à t'entraîner et ne valent pas une évaluation professionnelle.",
        ],
      },
      {
        titre: 'Ton compte',
        paragraphes: [
          "Tu peux découvrir LEQ sans compte. Il en faut un pour garder ta progression, défier quelqu'un ou échanger tes points.",
          'Ton compte est personnel. Garde un accès sûr à ton adresse e-mail : elle sert à te connecter.',
        ],
      },
      {
        titre: 'Les formules',
        paragraphes: [
          "LEQ propose une formule Gratuit et une formule Complet. L'abonnement Complet se souscrit, se paie et se résilie dans l'App Store ou Google Play, selon ton téléphone.",
          "Il se renouvelle automatiquement à la fin de chaque période, sauf si tu le résilies au moins 24 heures avant. À la fin d'un essai gratuit, il devient payant aux mêmes conditions.",
        ],
      },
      {
        titre: 'Les points et les récompenses',
        paragraphes: [
          "Les points se gagnent dans l'application. Ils n'ont pas de valeur en argent et ne se vendent pas.",
          'Les récompenses sont proposées dans la limite des places disponibles. Rebecca te contacte pour les organiser.',
        ],
      },
      {
        titre: 'Ce que tu publies',
        paragraphes: [
          "Une prise envoyée dans l'Arène ou en duel peut être écoutée par les autres participants jusqu'à la fin du sujet ou du duel.",
          "Respecte les autres joueurs : aucun propos injurieux, haineux ou illégal. Une prise signalée peut être retirée, et un compte suspendu en cas d'abus.",
        ],
      },
      {
        titre: 'Arrêter',
        paragraphes: [
          "Tu peux supprimer ton compte à tout moment dans les Réglages. Pense à résilier ton abonnement dans l'App Store ou Google Play.",
        ],
      },
    ],
    contactTitre: 'Nous écrire',
    contactTexte: 'Une question ?',
    contactAdresse: 'join.leq@gmail.com',
    retour: 'Revenir',
  },
} as const
