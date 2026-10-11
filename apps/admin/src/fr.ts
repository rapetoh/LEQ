// Every user-facing string of the admin lives here (decision 17).
// Plain French, tutoiement, buttons are verbs, messages are information. No aphorism,
// no slogan, no sentence built on a negated opposite ("X, pas Y"), no em dash.
// The writing rules and the checklist are in docs/STRINGS.md.

export const fr = {
  app: {
    nom: 'LEQ',
    sousTitre: 'Administration',
  },

  commun: {
    chargement: 'Chargement en cours.',
    reessayer: 'Réessayer',
    enregistrer: 'Enregistrer',
    annuler: 'Annuler',
    continuer: 'Continuer',
    fermer: 'Fermer',
    modifieLe: (date: string) => `Modifié le ${date}`,
    oui: 'Oui',
    non: 'Non',
  },

  navigation: {
    libelle: 'Navigation principale',
    accueil: 'Accueil',
    configuration: 'Configuration',
    drapeaux: 'Fonctions',
    defis: 'Défis',
    exercices: 'Exercices',
    recompenses: 'Récompenses',
    echanges: 'Échanges',
    grille: 'Grille',
    annonces: 'Annonces',
    ateliers: 'Ateliers',
    sujets: "Sujets de l'Arène",
    theses: 'Thèses du face-à-face',
    parcours: 'Règles du parcours',
    moderation: 'Modération',
    utilisateurs: 'Utilisateurs',
    exports: 'Demandes de données',
    formules: 'Formules',
    abonnements: 'Abonnements',
    seDeconnecter: 'Se déconnecter',
    groupes: {
      parcours: 'Le parcours',
      arene: "L'Arène et le face-à-face",
      communaute: 'La communauté',
      personnes: 'Les personnes',
      reglages: 'Les réglages',
    },
    replier: 'Replier le menu',
    deplier: 'Déplier le menu',
    ouvrirMenu: 'Ouvrir le menu',
    fermerMenu: 'Fermer le menu',
    rechercher: 'Aller à une page',
    rechercherPlaceholder: 'Aller à une page…',
    raccourci: '⌘K',
    aucunePage: 'Aucune page ne porte ce nom.',
    compte: 'Ton compte',
  },

  connexion: {
    titre: 'Se connecter',
    intro: 'Entre ton adresse e-mail et ton mot de passe.',
    email: 'Adresse e-mail',
    motDePasse: 'Mot de passe',
    valider: 'Se connecter',
    enCours: 'Connexion en cours',
    identifiantsIncorrects: 'Identifiants incorrects.',
    indisponible: 'Connexion impossible pour le moment. Réessaie dans un instant.',
  },

  acces: {
    reserve: "Tu n'as pas accès à l'administration.",
    connecteAvec: (email: string) => `Tu es connecté·e avec ${email}.`,
    verification: 'Vérification de ta session.',
  },

  accueil: {
    titre: 'Accueil',
    erreurChargement: 'Impossible de charger le tableau de bord.',

    attente: {
      titre: 'À traiter',
      rien: 'Tout est à jour.',
      moderation: (n: number) => (n === 1 ? 'Prise à relire' : 'Prises à relire'),
      echanges: (n: number) => (n === 1 ? 'Récompense à remettre' : 'Récompenses à remettre'),
      demandes: (n: number) =>
        n === 1 ? 'Copie de données à envoyer' : 'Copies de données à envoyer',
    },

    semaine: {
      titre: 'Cette semaine',
      intro: 'Depuis lundi',
      prises: (n: number) => (n === 1 ? 'Prise enregistrée' : 'Prises enregistrées'),
      personnes: (n: number) => (n === 1 ? 'Personne qui a parlé' : 'Personnes qui ont parlé'),
      defisValides: (n: number) => (n === 1 ? 'Défi validé' : 'Défis validés'),
      comptes: (n: number) => (n === 1 ? 'Nouveau compte' : 'Nouveaux comptes'),
    },

    etat: {
      titre: 'En ce moment',
      fonctions: 'Fonctions en ligne',
      noms: {
        arene: "L'Arène",
        duels: 'Les duels',
        face_a_face: 'Le face-à-face',
        jeux: 'Les jeux',
      },
      sujet: "Sujet de l'Arène",
      sujetJour: (texte: string, jour: number) => `${texte} · jour ${jour}`,
      sujetAucun: 'Aucun sujet en cours',
      annonces: 'Annonces du mois',
      annoncesValeur: (envoyees: number, plafond: number) => `${envoyees} sur ${plafond}`,
      grille: 'Ta grille de notation',
      grillePubliee: 'Publiée',
      grilleAbsente: 'Pas encore publiée',
    },

    ecrire: {
      titre: 'À écrire',
      intro: 'Remplace les textes provisoires par les tiens.',
      rien: 'Tous les textes sont les tiens.',
      defis: (n: number) => (n === 1 ? 'Défi' : 'Défis'),
      exercices: (n: number) => (n === 1 ? 'Exercice' : 'Exercices'),
      recompenses: (n: number) => (n === 1 ? 'Récompense' : 'Récompenses'),
      sujets: (n: number) => (n === 1 ? "Sujet de l'Arène" : "Sujets de l'Arène"),
      theses: (n: number) => (n === 1 ? 'Thèse du face-à-face' : 'Thèses du face-à-face'),
    },
  },

  configuration: {
    titre: 'Configuration',
    intro: "Une modification s'applique dès qu'elle est enregistrée.",
    caracteres: (n: number, max: number) =>
      `${new Intl.NumberFormat('fr-FR').format(n)} sur ${new Intl.NumberFormat('fr-FR').format(max)} caractères`,
    colonnes: {
      cle: 'Clé',
      description: 'Description',
      valeur: 'Valeur',
      actions: 'Actions',
    },
    sections: {
      points: 'Points gagnés',
      parcours: 'Défis',
      diagnostic: "Prise de départ, à l'inscription",
      analyse: 'Analyse et note',
      serie: 'Série (les jours de suite)',
      arene: 'Arène et duels',
      faceAFace: 'Face-à-face',
      annonces: 'Annonces',
      rebecca: 'Tes séances individuelles',
      nettoyage: 'Nettoyage',
      autres: 'Autres',
    },
    // What each setting is called on the page, in Rebecca's words. A key missing here falls back
    // to the description stored with it.
    reglages: {
      points_par_defi: { libelle: 'Défi relevé', unite: 'points' },
      points_par_vote: { libelle: "Vote dans l'Arène", unite: 'points' },
      points_podium_arene_1: { libelle: '1re place de la semaine', unite: 'points' },
      points_podium_arene_2: { libelle: '2e place de la semaine', unite: 'points' },
      points_podium_arene_3: { libelle: '3e place de la semaine', unite: 'points' },
      essais_max_etape_par_jour: {
        libelle: 'Essais permis sur un même défi, par jour',
        unite: 'essais',
      },
      duree_etape_min_s: {
        libelle: "Durée minimale d'une prise",
        aide: 'Une prise plus courte est refusée.',
        unite: 'secondes',
      },
      seuil_reussite_defaut: {
        libelle: 'Note pour valider un défi',
        aide: 'Quand le défi ne fixe pas la sienne.',
        unite: 'points',
      },
      validation_sans_grille: {
        libelle: "Valider les défis tant que ta grille de notation n'est pas publiée",
        aide: 'Sans grille, une prise ne reçoit pas de note.',
      },
      duree_diagnostic_min_s: { libelle: 'Durée minimale', unite: 'secondes' },
      duree_diagnostic_max_s: { libelle: 'Durée maximale', unite: 'secondes' },
      note_max_prestation: { libelle: 'Chaque prise est notée sur', unite: 'points' },
      poids_jugement: {
        libelle: 'Part du jugement sur le texte',
        aide: 'Avec la part des mesures de la voix, le total fait 100\u00a0%.',
        unite: '%',
      },
      poids_mesure: { libelle: 'Part des mesures de la voix', unite: '%' },
      mots_bequilles: {
        libelle: 'Mots béquilles repérés',
        aide: 'Sépare-les par une virgule.',
      },
      heure_alerte_serie: {
        libelle: 'Heure du rappel du soir',
        aide: "Envoyé si le défi du jour n'est pas fait, pour ne pas perdre ses jours de suite.",
        unite: 'h',
      },
      recuperations_serie_par_mois: {
        libelle: 'Jours manqués rattrapables',
        aide: 'Un jour manqué rattrapé garde les jours de suite intacts.',
        unite: 'par mois',
      },
      duree_sujet_arene_jours: { libelle: "Durée d'un sujet", unite: 'jours' },
      prises_ecoutees_par_jour: {
        libelle: 'Passages à écouter par jour',
        aide: '0\u00a0: sans limite.',
        unite: 'par jour',
      },
      duree_duel_heures: {
        libelle: "Temps laissé à l'ami pour répondre à un duel",
        aide: 'Passé ce délai, le duel expire.',
        unite: 'heures',
      },
      plafond_duree_duel_gratuit_s: {
        libelle: "Durée d'une réponse de duel, formule Gratuit",
        unite: 'secondes',
      },
      plafond_duree_duel_complet_s: {
        libelle: "Durée d'une réponse de duel, formule Complet",
        unite: 'secondes',
      },
      reprise_debat_minutes: {
        libelle: 'Délai pour reprendre un face-à-face coupé',
        aide: "Si l'application se ferme ou que le réseau tombe. Passé ce délai, la session compte.",
        unite: 'minutes',
      },
      silence_fin_tour_debat_ms: {
        libelle: 'Silence avant que Rétor réponde',
        aide: 'En mode mains libres.',
        unite: 'secondes',
      },
      plafond_annonces_par_mois: { libelle: 'Annonces au maximum', unite: 'par mois' },
      reglement_concours: {
        libelle: 'Règlement des semaines avec un prix',
        aide: "Vide, aucun prix ne s'affiche dans l'application. Rempli, il s'ouvre depuis le lien \u00ab\u202fRèglement\u202f\u00bb sous le prix de la semaine.",
      },
      lien_reservation_rebecca: {
        libelle: 'Page de réservation',
        aide: "Vide, la carte \u00ab\u202fUne heure en tête-à-tête\u202f\u00bb disparaît de l'application.",
      },
      purge_anonymes_heures: {
        libelle: 'Effacer un profil sans compte, inactif depuis',
        aide: "Quelqu'un qui a essayé l'application sans créer de compte et n'y revient pas.",
        unite: 'jours',
      },
      expiration_file_locale_jours: {
        libelle: 'Effacer du téléphone une prise restée sans réseau, après',
        aide: 'Une prise enregistrée hors connexion attend le réseau sur le téléphone.',
        unite: 'jours',
      },
      balayage_audio_heures: {
        libelle: 'Effacer au plus tard un enregistrement privé, après',
        aide: "Il est d'habitude effacé dès l'analyse. Ce délai couvre une analyse qui échoue.",
        unite: 'heures',
      },
    } as Record<string, { libelle: string; aide?: string; unite?: string }>,
    vide: "Aucune valeur n'est encore réglée.",
    erreurChargement: 'Impossible de charger la configuration.',
    erreurs: {
      nombre: 'Saisis un nombre.',
      vide: 'Saisis une valeur.',
      json: 'JSON invalide.',
      liste: 'Écris au moins un mot.',
    },
    etats: {
      modifie: 'Modifié, pas encore enregistré.',
      enregistrement: 'Enregistrement',
    },
    rechercher: 'Rechercher un réglage',
    surNote: (max: number) => `sur ${max}`,
    aEnregistrer: (n: number) => (n === 1 ? '1 valeur modifiée' : `${n} valeurs modifiées`),
    toasts: {
      succes: (cle: string) => `Valeur enregistrée : ${cle}.`,
      enregistrees: (n: number) => (n === 1 ? 'Valeur enregistrée.' : `${n} valeurs enregistrées.`),
      erreur: "Enregistrement impossible. Rien n'a été changé.",
      partiel: (ecrites: number, echouees: number) => {
        const sauvees =
          ecrites > 1 ? `${ecrites} valeurs enregistrées` : `${ecrites} valeur enregistrée`
        return `${sauvees}, ${echouees} en échec. Les valeurs en échec sont restées à l'écran.`
      },
    },
    champ: {
      annulerPour: (libelle: string) => `Revenir à la valeur enregistrée\u00a0: ${libelle}`,
      enregistrerPour: (cle: string) => `Enregistrer ${cle}`,
    },
  },

  drapeaux: {
    titre: 'Les fonctions',
    intro:
      "Une fonction mise en ligne ou hors ligne change dans l'application en quelques secondes.",
    vide: "Aucune fonction n'est encore réglable ici.",
    erreurChargement: 'Impossible de charger les fonctions.',
    etats: {
      enLigne: 'En ligne',
      horsLigne: 'Hors ligne',
      absent: 'Non configuré',
    },
    basculer: (objet: string) => `Mettre ${objet} en ligne ou hors ligne`,
    confirmationTitre: (objet: string) => `Mettre ${objet} en ligne`,
    items: {
      arene: {
        nom: "L'Arène",
        objet: "l'Arène",
        description: 'Le sujet de la semaine, les prises publiques et les votes.',
        confirmation: "L'Arène deviendra visible par tous les utilisateurs. Continuer ?",
      },
      duels: {
        nom: 'Les duels',
        objet: 'les duels',
        description: "Les défis entre deux personnes, avec un verdict rendu par l'analyse.",
        confirmation: 'Les duels deviendront visibles par tous les utilisateurs. Continuer ?',
      },
      face_a_face: {
        nom: 'Le face-à-face',
        objet: 'le face-à-face',
        description: 'Le débat en direct avec Rétor.',
        confirmation: 'Le face-à-face deviendra visible par tous les utilisateurs. Continuer ?',
      },
      jeux: {
        nom: 'Les jeux',
        objet: 'les jeux',
        description: "Les défis joués comme des jeux, sur le parcours et dans l'onglet Défis.",
        confirmation:
          "Les jeux entreront dans le parcours de chacun. Un jeu placé avant l'étape où en est la personne compte comme fait, et reste jouable. Continuer\u202f?",
      },
    },
    toasts: {
      succes: 'Enregistré.',
      erreur: "Enregistrement impossible. L'état précédent est rétabli.",
    },
  },

  // Le jeu d'un défi de format jeu (2026-10-11).
  jeux: {
    mecanique: 'Le jeu',
    mecaniques: {
      mots_tombants: {
        nom: 'Les mots qui tombent',
        description:
          "Des mots tombent : la personne attrape les bons et laisse tomber les mots béquilles. Joué en touchant l'écran.",
      },
      phrase_a_trou: {
        nom: 'La phrase à trou',
        description:
          "La personne choisit le mot qui manque dans une phrase, parmi deux à quatre propositions. Joué en touchant l'écran.",
      },
      bon_ordre: {
        nom: 'Le bon ordre',
        description:
          "La personne remet dans l'ordre les morceaux mélangés d'un discours. Joué en touchant l'écran.",
      },
      sans_euh: {
        nom: 'Sans euh',
        description:
          'La personne parle sur un sujet tiré au sort. Chaque mot béquille entendu lui coûte une vie. Joué à voix haute.',
      },
      mots_imposes: {
        nom: 'Mots imposés',
        description:
          'La personne parle sur un sujet tiré au sort et place les trois mots imposés. Joué à voix haute.',
      },
    },
    champs: {
      bons: 'Les mots à attraper',
      bonsAide: 'Un par ligne. Six au moins.',
      pieges: 'Les mots à laisser tomber',
      piegesAide: "Un par ligne. Les mots béquilles que l'analyse compte sont déjà là.",
      vies: 'Vies',
      duree: 'Durée',
      minAttrapes: 'Mots à attraper pour gagner',
      phrases: 'Les phrases',
      phrase: (n: number) => `Phrase ${n}`,
      phraseAide: 'Écris ___ à la place du mot qui manque.',
      choix: (n: number) => `Proposition ${n}`,
      bonne: 'La bonne réponse',
      bonneChoix: (n: number) => `La bonne réponse est la proposition ${n}`,
      explication: 'Pourquoi ce mot',
      explicationAide: 'Une phrase, montrée après la réponse.',
      ajouterChoix: 'Ajouter une proposition',
      ajouterPhrase: 'Ajouter une phrase',
      retirerPhrase: (n: number) => `Retirer la phrase ${n}`,
      minBonnes: 'Bonnes réponses pour gagner',
      secondesParPhrase: 'Secondes par phrase',
      secondesAide: '0 pour ne pas chronométrer.',
      situation: 'La situation',
      situationAide: 'Ce que la personne lit au-dessus des morceaux.',
      morceaux: 'Les morceaux, dans le bon ordre',
      morceauxAide: 'Ils seront mélangés à chaque partie.',
      role: 'Son rôle',
      roleExemple: "L'accroche",
      texte: 'Le texte',
      ajouterMorceau: 'Ajouter un morceau',
      retirerMorceau: (n: number) => `Retirer le morceau ${n}`,
      monter: (n: number) => `Monter le morceau ${n}`,
      descendre: (n: number) => `Descendre le morceau ${n}`,
      maxErreurs: 'Erreurs permises pour gagner',
      sujets: 'Les sujets',
      sujetsAide: 'Un par ligne. Un sujet est tiré au sort à chaque partie.',
      series: 'Les tirages',
      seriesAide: 'Un tirage est tiré au sort à chaque partie.',
      sujet: 'Le sujet',
      mot: (n: number) => `Mot ${n}`,
      ajouterSerie: 'Ajouter un tirage',
      retirerSerie: (n: number) => `Retirer le tirage ${n}`,
      secondes: 'secondes',
    },
    problemes: {
      titre: "Avant d'enregistrer",
      bonsManquants: (n: number) =>
        n === 1 ? 'Ajoute encore un mot à attraper.' : `Ajoute encore ${n} mots à attraper.`,
      piegesManquants: (n: number) =>
        n === 1
          ? 'Ajoute encore un mot à laisser tomber.'
          : `Ajoute encore ${n} mots à laisser tomber.`,
      minAttrapes: 'Le nombre de mots à attraper pour gagner doit être au moins 1.',
      phrasesManquantes: (n: number) =>
        n === 1 ? 'Ajoute encore une phrase.' : `Ajoute encore ${n} phrases.`,
      trouManquant: (n: number) => `Phrase ${n}\u00a0: écris ___ à la place du mot qui manque.`,
      choixVide: (n: number) => `Phrase ${n}\u00a0: une proposition est vide.`,
      explicationVide: (n: number) => `Phrase ${n}\u00a0: dis pourquoi c'est ce mot.`,
      minBonnes: 'Les bonnes réponses pour gagner vont de 1 au nombre de phrases.',
      situationVide: 'Écris la situation.',
      morceauxManquants: (n: number) =>
        n === 1 ? 'Ajoute encore un morceau.' : `Ajoute encore ${n} morceaux.`,
      morceauVide: (n: number) => `Morceau ${n}\u00a0: écris son rôle et son texte.`,
      sujetsManquants: 'Écris au moins un sujet.',
      serieIncomplete: (n: number) => `Tirage ${n}\u00a0: écris le sujet et les trois mots.`,
      nombres: 'Un des nombres sort des limites du jeu.',
    },
  },
  banques: {
    formats: {
      standard: 'Classique',
      texte: 'Avec un texte à lire',
      long: 'Grand format',
      jeu: 'Jeu',
    },
    badges: {
      provisoire: 'Provisoire',
      valide: 'Validé',
      inactif: 'Inactif',
      reserve: 'Réservé aux règles',
    },
    erreurs: {
      requis: 'Ce champ est obligatoire.',
      nombre: 'Saisis un nombre.',
      entier: 'Saisis un nombre entier.',
      positif: 'Saisis un nombre positif.',
      cle: 'Lettres minuscules, chiffres et tirets bas seulement.',
      texteRequis: 'Un défi texte a besoin de son texte à lire.',
      preparationRequise: 'Un grand format a besoin de sa durée de préparation.',
      bande: 'Le max doit être supérieur ou égal au min.',
      date: 'Choisis une date.',
      contrat: 'Cette valeur ne respecte pas le contrat.',
      jeu: "Le jeu n'est pas complet.",
      longueur: 'Quatre-vingts caractères au plus.',
    },
    champs: {
      cle: 'Clé technique',
      cleAide: 'Écrite à partir du titre. Tu peux la changer ici. Elle ne bouge plus ensuite.',
      titre: 'Titre',
      consigne: 'Consigne',
      consigneAide: 'Ce que la personne lit avant de parler, dans tes mots.',
      competence: 'Compétence',
      competenceAide: "L'exercice de la même compétence est proposé après deux échecs sur ce défi.",
      competenceAideExercice: 'Proposé après deux échecs sur un défi de cette compétence.',
      choisirCompetence: 'Choisis une compétence',
      nouvelleCompetence: 'Nouvelle compétence…',
      nomCompetence: 'Nom de la nouvelle compétence',
      provisoire: 'Provisoire',
      provisoireAide:
        "Coché, l'application signale que la consigne attend ta version. Décoche quand le texte est le tien.",
      actif: 'Actif',
      actifAide:
        "Un défi actif entre aussi dans les parcours en cours, après l'étape où chacun en est. Inactif, il n'entre plus dans aucun parcours.",
      actifAideExercice: "Un exercice inactif n'est plus proposé.",
      obligatoire: 'Pour tout le monde',
      obligatoireAide:
        "Décoché, le défi n'entre dans un parcours que si une de tes règles l'ajoute.",
    },
  },

  defis: {
    titre: 'Les défis',
    intro:
      "Le parcours avance acte par acte. Dans chaque acte, la personne fait les défis dans l'ordre de la liste.",
    introChangements:
      'Un titre ou une consigne modifiés changent tout de suite. Un nouvel ordre ou un nouveau seuil valent pour les parcours qui commencent ensuite.',
    creer: 'Créer un défi',
    vide: 'Aucun défi pour le moment. Crée le premier.',
    erreurChargement: 'Impossible de charger les défis.',
    acte: (ordre: number) => `Acte ${ordre}`,
    nombreDefis: (n: number) => (n === 1 ? '1 défi' : `${n} défis`),
    aucunDefi: 'Aucun défi dans cet acte pour le moment.',
    premierDefi: 'Ajouter le premier défi',
    toutDeplier: 'Tout déplier',
    toutReplier: 'Tout replier',
    deplier: (acte: string) => `Déplier ${acte}`,
    replier: (acte: string) => `Replier ${acte}`,
    nombreProvisoires: (n: number) => (n === 1 ? '1 provisoire' : `${n} provisoires`),
    minutes: (n: number) => `${n}\u00a0min`,
    points: (n: number) => `${n}\u00a0points`,
    renommer: 'Renommer',
    modifierActe: "Modifier l'acte",
    supprimerActe: (titre: string) => `Supprimer l'acte \u00ab\u202f${titre}\u202f\u00bb`,
    supprimerActeImpossible: (n: number) =>
      n === 1
        ? "Pour supprimer l'acte, déplace d'abord son défi dans un autre acte."
        : `Pour supprimer l'acte, déplace d'abord ses ${n} défis dans un autre acte.`,
    supprimerActeTitre: (titre: string) =>
      `Supprimer l'acte \u00ab\u202f${titre}\u202f\u00bb\u202f?`,
    supprimerActeMessage:
      'Il disparaît de la banque et des parcours. Une personne qui y a déjà des étapes les garde.',
    supprimer: 'Supprimer',
    acteSupprime: 'Acte supprimé.',
    erreurSuppressionActe: "L'acte n'a pas pu être supprimé.",
    dicter: 'Dicter un défi',
    dictee: {
      titre: 'Dicter un défi',
      intro:
        "Décris le défi ou le jeu comme tu l'expliquerais à une collègue\u00a0: ce que la personne fait, dans quel acte, ce que ça travaille. Tu le vois ensuite tel qu'il apparaîtra dans l'application, avant de le créer.",
      exemple:
        "Un jeu pour l'acte 2\u00a0: remettre dans l'ordre un petit discours pour demander une augmentation.",
      proposer: 'Préparer le défi',
      apercu: "Dans l'application",
      contenu: 'Le contenu du jeu',
      aVerifier: 'À vérifier',
      corrige: (raison: string) =>
        raison === '' ? 'Corrigé à la relecture.' : `Corrigé à la relecture\u00a0: ${raison}.`,
      aPreciser: 'À préciser',
      avantDeCreer: 'Avant de créer',
      reponseIntro: 'Réponds à voix haute ou par écrit. Le défi se met à jour.',
      changementIntro: 'Une chose à changer\u202f? Dis-la ou écris-la, le défi se met à jour.',
      reponseExemple: 'Acte 2. Et mets cinq morceaux au lieu de quatre.',
      mettreAJour: 'Mettre à jour le défi',
      creer: 'Créer le défi',
      modifier: 'Modifier dans le formulaire',
      cree: (titre: string) => `\u00ab\u202f${titre}\u202f\u00bb est créé.`,
      erreurCreation: "Le défi n'a pas pu être créé.",
      incompris: 'Pas utilisé pour ce défi',
      resume: {
        acte: 'Acte',
        type: 'Type',
        duree: 'Durée',
        points: 'Points',
        competence: 'Compétence',
        seuil: 'Seuil de réussite',
        aChoisir: 'À choisir',
        acteValeur: (numero: number, titre: string) => `Acte ${numero} · ${titre}`,
      },
      types: {
        standard: 'Défi vocal',
        texte: 'Défi vocal · texte à lire',
        long: 'Défi vocal · grand format',
        jeu: (nom: string) => `Jeu · ${nom}`,
      },
      problemes: {
        format: 'Choisis si la personne parle ou joue.',
        ordre_acte: "Choisis l'acte.",
        titre: 'Donne-lui un nom.',
        consigne: 'Écris la consigne.',
        competence: 'Choisis la compétence.',
        texte_a_lire: 'Écris le texte à lire.',
        jeu: 'Choisis le jeu.',
        autre: 'Un des champs ne passe pas les vérifications du formulaire.',
      },
      deroule: {
        standard: (duree: string) => `La personne lit la consigne, puis parle jusqu'à ${duree}.`,
        texte: (duree: string) =>
          `La personne lit le texte à voix haute, puis le défend jusqu'à ${duree}.`,
        long: (preparation: string, duree: string) =>
          `La personne prépare pendant ${preparation}, puis parle jusqu'à ${duree}.`,
        mots_tombants: (secondes: number, attrapes: number, vies: number) =>
          `Les mots tombent pendant ${secondes}\u00a0s. La personne gagne si elle attrape ${attrapes} bons mots sans perdre ses ${vies} vies.`,
        phrase_a_trou: (phrases: number, bonnes: number) =>
          `${phrases} phrases à compléter. La personne gagne avec ${bonnes} bonnes réponses.`,
        parPhrase: (secondes: number) => `${secondes}\u00a0s pour chaque phrase.`,
        bon_ordre: (morceaux: number) => `${morceaux} morceaux à remettre dans l'ordre.`,
        erreurs: (erreurs: number) => {
          if (erreurs === 0) return 'La personne gagne sans aucune erreur.'
          if (erreurs === 1) return 'La personne gagne avec une erreur au plus.'
          return `La personne gagne avec ${erreurs} erreurs au plus.`
        },
        sans_euh: (secondes: number, vies: number) =>
          `La personne parle ${secondes}\u00a0s sur un sujet tiré au sort. Chaque mot béquille entendu lui coûte une vie, sur ${vies}.`,
        mots_imposes: (secondes: number) =>
          `La personne tire un sujet et trois mots, puis parle ${secondes}\u00a0s en plaçant les trois.`,
      },
      contenus: {
        attraper: 'À attraper',
        laisserTomber: 'À laisser tomber',
        bonneReponse: 'Bonne réponse',
        sujets: 'Sujets',
        tirage: (n: number) => `Tirage ${n}`,
      },
      pointsValeur: (n: number) => `${n}`,
      // The app's own words on the brief, so the preview reads exactly as the phone will.
      telephone: {
        pret: 'Je suis prêt·e',
        jouer: 'Jouer',
        jeMeLance: 'Je me lance',
        jeu: 'Jeu',
        points: (n: number) => `+${n}\u00a0pts`,
        duree: (minutes: string) => `Défi · ${minutes}`,
        position: (numero: number, titre: string) => `Acte ${numero} · ${titre}`,
        retourRegardera: (focus: string) => `Le retour regardera\u00a0: ${focus}`,
        pourGagner: 'Pour gagner',
        regles: {
          mots_tombants:
            'Touche les mots qui font avancer une phrase. Laisse tomber les mots béquilles\u00a0: chacun que tu touches te coûte une vie.',
          phrase_a_trou: 'Choisis le mot qui complète chaque phrase.',
          bon_ordre: 'Touche les morceaux du discours dans le bon ordre, du premier au dernier.',
          sans_euh:
            'Parle sur le sujet tiré au sort. Chaque mot béquille entendu te coûte une vie.',
          mots_imposes: 'Parle sur le sujet tiré au sort et place les trois mots imposés.',
        },
        gagnerMotsTombants: (min: number) => `Attrape ${min} mots sans perdre toutes tes vies.`,
        gagnerPhrase: (min: number, total: number) => `${min} bonnes réponses sur ${total}.`,
        gagnerOrdre: (max: number) => {
          if (max === 0) return 'Remets le discours en ordre sans erreur.'
          if (max === 1) return 'Remets le discours en ordre, une erreur au plus.'
          return `Remets le discours en ordre, ${max} erreurs au plus.`
        },
        gagnerSansEuh: (s: number) => `Parle ${s} secondes en gardant au moins une vie.`,
        gagnerMotsImposes: (s: number) => `Parle ${s} secondes et place les trois mots.`,
      },
    },
    ajouterActe: 'Ajouter un acte',
    ajouterDefiIci: 'Ajouter un défi',
    dupliquer: 'Dupliquer',
    dupliquerTitre: 'Dupliquer le défi',
    dupliquerIntro: (titre: string) =>
      `Dans quel acte copier \u00ab\u202f${titre}\u202f\u00bb\u202f?`,
    duplique: (titre: string) =>
      `\u00ab\u202f${titre}\u202f\u00bb est copié. Modifie la copie à ta main.`,
    erreurDuplication: "La copie n'a pas pu être créée.",
    acteTitre: "Titre de l'acte",
    acteSousTitre: 'Sous-titre',
    acteObjectif: "Objectif de l'acte",
    acteObjectifAide: "Une phrase, lue avant le premier défi et rappelée à la fin de l'acte.",
    acteObjectifLigne: (objectif: string) => `Objectif\u00a0: ${objectif}`,
    acteEnregistre: 'Acte enregistré.',
    monter: (titre: string) => `Monter ${titre}`,
    descendre: (titre: string) => `Descendre ${titre}`,
    modifier: 'Modifier',
    resume: (minutes: number, points: number) => `${minutes}\u00a0min · ${points}\u00a0points`,
    seuil: (seuil: string, max: number | null) =>
      max === null ? `validé à ${seuil}` : `validé à ${seuil} sur ${max}`,
    ordreEchange: 'Ordre modifié.',
    erreurOrdre: "L'ordre n'a pas pu être modifié.",
    edition: {
      titreCreation: 'Nouveau défi',
      titreModification: 'Modifier le défi',
      introuvable: "Ce défi n'existe pas.",
      retour: 'Retour aux défis',
      acte: 'Acte',
      ordre: "Ordre dans l'acte",
      format: 'Format',
      formatAide:
        'Classique\u00a0: deux minutes de parole. Avec un texte à lire\u00a0: lire un texte, puis le défendre. Grand format\u00a0: préparer, puis parler cinq minutes. Jeu\u00a0: un des cinq jeux, réglé plus bas.',
      focus: 'Ce que le retour regardera',
      focusAide: 'La personne le lit avant de parler. Un seul point à la fois.',
      dureeMax: 'Durée maximale de parole',
      points: 'Points',
      seuil: 'Seuil de réussite',
      seuilAide:
        'Note totale à atteindre sur la grille. Sans grille publiée, le défi reste ouvert.',
      texte: 'Le texte à lire',
      dureeLecture: 'Durée de lecture estimée',
      preparation: 'Durée de préparation',
      plan: 'Les appuis du plan',
      planAide: 'Affichés pendant la préparation et la prise. Trois en général.',
      appuiTitre: "Titre de l'appui",
      appuiDetail: 'Détail',
      ajouterAppui: 'Ajouter un appui',
      retirerAppui: (n: number) => `Retirer l'appui ${n}`,
      secondes: 's',
      marquerValide: 'Marquer comme validé',
      marquerValideTitre: 'Marquer ce défi comme validé',
      marquerValideMessage:
        "L'application cessera de signaler la consigne comme provisoire. Continuer ?",
      desactiver: 'Désactiver',
      desactiverTitre: 'Désactiver ce défi',
      desactiverMessage:
        "Il n'entrera plus dans les nouveaux parcours. Les personnes qui l'ont déjà le gardent. Continuer ?",
      reactiver: 'Réactiver',
      cree: 'Défi créé.',
      enregistre: 'Défi enregistré.',
      erreur: 'Enregistrement impossible.',
      erreurDoublon: 'Un défi porte déjà cette clé, ou cet ordre dans cet acte.',
    },
  },

  exercices: {
    titre: 'Les exercices',
    intro:
      "Après deux échecs sur un défi, la personne fait l'exercice de la même compétence, puis retente le défi.",
    introDeroule: "L'exercice se fait à voix haute pendant sa durée, sans enregistrement.",
    creer: 'Créer un exercice',
    dicter: 'Dicter des exercices',
    vide: "Aucun défi ni exercice pour l'instant.",
    erreurChargement: 'Impossible de charger les exercices.',
    duree: (secondes: number) =>
      secondes < 60
        ? `${secondes}\u00a0s`
        : secondes % 60 === 0
          ? `${secondes / 60}\u00a0min`
          : `${Math.floor(secondes / 60)}\u00a0min\u00a0${secondes % 60}`,
    defisConcernes: (n: number) => (n === 1 ? 'Défi concerné' : 'Défis concernés'),
    aucunDefi: (n: number) =>
      n === 1
        ? "Aucun défi ne travaille cette compétence, donc cet exercice n'est jamais proposé."
        : 'Aucun défi ne travaille cette compétence, donc ces exercices ne sont jamais proposés.',
    sansExercice: 'Sans exercice',
    nombre: (n: number) => (n === 1 ? '1 exercice' : `${n} exercices`),
    filtrer: 'Afficher',
    filtres: { tout: 'Toutes', manque: 'Sans exercice', couvert: 'Avec exercice' },
    aucunManque: 'Chaque compétence a son exercice.',
    creerIci: "Créer l'exercice",
    modifier: 'Modifier',
    nouveau: 'Nouvel exercice',
    modifierTitre: "Modifier l'exercice",
    dureeChamp: 'Durée',
    cree: 'Exercice créé.',
    enregistre: 'Exercice enregistré.',
    erreur: 'Enregistrement impossible.',
    erreurDoublon: 'Un exercice porte déjà ce titre.',
    dictee: {
      titre: 'Dicter des exercices',
      intro:
        "Décris tes exercices comme tu les donnes en séance : ce que la personne fait, et sur quelle compétence. Tu relis chaque proposition avant de l'enregistrer.",
      exemple:
        'Pour ceux qui mangent leurs fins de phrase, je fais lire cinq phrases en appuyant la dernière syllabe.',
      proposer: 'Proposer des exercices',
      aucune:
        "Aucun exercice trouvé dans ce que tu as dit. Décris ce que la personne fait pendant l'exercice.",
      nombre: (n: number) => (n === 1 ? '1 proposition' : `${n} propositions`),
      incompris: 'Pas transformé en exercice',
      nouvelleCompetence: 'Nouvelle compétence',
      enregistrer: (n: number) =>
        n === 0
          ? 'Aucune proposition gardée'
          : n === 1
            ? "Enregistrer l'exercice"
            : `Enregistrer les ${n} exercices`,
      enregistre: (n: number) => (n === 1 ? 'Exercice enregistré.' : `${n} exercices enregistrés.`),
      erreurEnregistrement: (n: number) =>
        n === 0
          ? "Rien n'a pu être enregistré."
          : n === 1
            ? "1 exercice enregistré, les autres n'ont pas pu l'être."
            : `${n} exercices enregistrés, les autres n'ont pas pu l'être.`,
    },
  },

  dictee: {
    parler: 'Parler',
    parlerAide: "Jusqu'à cinq minutes d'enregistrement.",
    arreter: 'Arrêter',
    arreterAide: 'Appuie de nouveau pour arrêter.',
    enCours: (duree: string) => `Enregistrement en cours · ${duree}`,
    pret: (duree: string) => `Enregistrement de ${duree}`,
    effacer: "Effacer l'enregistrement",
    ouEcrire: 'Ou écris-le',
    analyse: 'Analyse de ta dictée',
    attente: "Jusqu'à une minute d'attente.",
    micRefuse: "Le navigateur n'a pas accès au micro. Autorise-le, ou écris ton texte.",
    erreur: "Les propositions n'ont pas pu être préparées. Réessaie dans un instant.",
    ceQueTuAsDit: 'Ce que tu as dit',
    garder: 'Garder',
    recommencer: 'Recommencer',
  },

  abonnements: {
    titre: 'Les abonnements',
    intro: "Les paiements passent par l'App Store et Google Play.",
    rien: 'Aucun abonnement payant pour le moment.',
    achatsFermes: "Les achats ne sont pas encore ouverts dans l'application.",
    erreurChargement: 'Impossible de charger les abonnements.',
    actifs: {
      titre: "Aujourd'hui",
      total: 'Abonnements actifs',
    },
    mois: {
      titre: 'Les douze derniers mois',
      intro: 'Un remboursement compte en négatif dans le montant.',
      vide: 'Aucun paiement sur les douze derniers mois.',
      mois: 'Mois',
      nouveaux: 'Nouveaux abonnés',
      paiements: 'Paiements',
      montant: 'Montant payé',
      net: 'Net pour LEQ',
      netInconnu: 'non transmis',
      remboursements: 'Remboursements',
    },
    derniers: {
      titre: 'Les derniers paiements',
      vide: 'Aucun paiement pour le moment.',
      date: 'Date',
      personne: 'Personne',
      formule: 'Formule',
      type: 'Type',
      magasin: 'Store',
      montant: 'Montant',
      sansPrenom: 'Compte supprimé',
    },
    types: {
      achat: 'Achat',
      renouvellement: 'Renouvellement',
      remboursement: 'Remboursement',
      essai: 'Essai',
    },
    magasins: { apple: 'App Store', google: 'Play Store', autre: 'Autre' },
  },
  formules: {
    titre: 'Les formules',
    intro: "Ce que chaque formule permet. Le prix se fixe sur l'App Store et Google Play.",
    creer: 'Créer une formule',
    nouvelle: 'Nouvelle formule',
    modifierTitre: 'Modifier la formule',
    vide: 'Aucune formule pour le moment. Crée la première.',
    erreurChargement: 'Impossible de charger les formules.',
    modifier: 'Modifier',
    etapes: (n: number) => (n === 1 ? '1 défi par jour' : `${n} défis par jour`),
    etapesSansLimite: 'défis sans limite',
    debats: (n: number) => (n === 1 ? '1 face-à-face par mois' : `${n} face-à-face par mois`),
    debatsAucun: 'sans face-à-face',
    duree: (s: number) => `${Math.round(s / 60)}\u00a0min de parole par face-à-face`,
    creee: 'Formule créée.',
    enregistree: 'Formule enregistrée.',
    erreur: 'Enregistrement impossible.',
    erreurDoublon: 'Une formule porte déjà ce nom.',
    champs: {
      nom: 'Nom',
      ordre: 'Position',
      ordreAide: 'La formule en position 1 est celle de chaque nouvel inscrit.',
      etapes: 'Défis par jour',
      etapesAide: '0\u00a0: sans limite.',
      debats: 'Face-à-face par mois',
      debatsAide: '0\u00a0: aucun.',
      duree: 'Temps de parole par face-à-face',
      dureeAide: 'Seul le temps où la personne parle compte.',
      minutes: 'minutes',
      actif: 'Active',
      actifAide:
        'Désactivée, elle ne donne plus rien et ses abonnés passent à la formule gratuite.',
      actifParDefaut: 'La formule gratuite reste active\u00a0: tout le monde commence par elle.',
    },
  },
  recompenses: {
    titre: 'Les récompenses',
    intro:
      "Un coût en points par récompense. Mets un plafond mensuel sur celles qui te coûtent de l'argent réel.",
    creer: 'Créer une récompense',
    nouvelle: 'Nouvelle récompense',
    modifierTitre: 'Modifier la récompense',
    vide: 'Aucune récompense pour le moment. Crée la première.',
    erreurChargement: 'Impossible de charger les récompenses.',
    modifier: 'Modifier',
    cout: (points: number) => `${new Intl.NumberFormat('fr-FR').format(points)} pts`,
    sansCout: 'sans coût',
    plafond: (n: number) => (n === 1 ? '1 par mois' : `${n} par mois`),
    sansPlafond: 'sans plafond',
    cree: 'Récompense créée.',
    enregistre: 'Récompense enregistrée.',
    erreur: 'Enregistrement impossible.',
    erreurDoublon: 'Une récompense porte déjà cette clé.',
    champs: {
      type: 'Type',
      typeAide:
        "Contenu, réduction et atelier s'échangent contre des points. Une distinction s'attribue, sans coût.",
      ordre: 'Ordre dans la boutique',
      sousTitre: 'Sous-titre',
      image: 'Image',
      imageAide: 'Optionnel. Montrée dans la boutique, sur la carte de la récompense.',
      description: 'Description',
      cout: 'Coût en points',
      plafond: 'Plafond par mois',
      plafondAide:
        "Laisse vide pour ne pas limiter. À remplir dès que la récompense te coûte de l'argent réel.",
      distinctionAide: "Ni coût ni plafond : elle s'attribue, par exemple au n°1 du mois.",
      provisoireAide: "Coché, l'application signale que la récompense attend ta version.",
      actifAide: "Une récompense inactive n'apparaît plus dans la boutique.",
    },
  },

  echanges: {
    titre: 'Les échanges',
    intro: "Contacte la personne, puis marque l'échange honoré. L'annuler lui rend ses points.",
    tous: 'Tous',
    vide: 'Aucun échange dans cette liste.',
    erreurChargement: 'Impossible de charger les échanges.',
    par: (prenom: string) => `par ${prenom}`,
    sansPrenom: 'une personne sans prénom',
    honorer: 'Honorer',
    annuler: 'Annuler',
    annulerTitre: 'Annuler cet échange',
    annulerMessage: (titre: string, points: number) =>
      `${titre} : les ${new Intl.NumberFormat('fr-FR').format(points)} points reviennent à la personne. Continuer ?`,
    traite: 'Échange mis à jour.',
    erreur: "L'échange n'a pas pu être mis à jour.",
    statuts: {
      a_traiter: 'À traiter',
      honore: 'Honoré',
      annule: 'Annulé',
    },
  },

  grille: {
    nouveauCritere: 'Nouveau critère',
    modifierTitre: 'Modifier le critère',
    titre: 'La grille',
    intro:
      'Un brouillon se modifie critère par critère. Une fois publiée, une version ne bouge plus et note toutes les nouvelles prises.',
    vide: 'Aucune version pour le moment. Crée la première pour écrire tes critères.',
    erreurChargement: 'Impossible de charger la grille.',
    erreur: 'Enregistrement impossible.',
    premiereVersion: 'Créer la première version',
    nouvelleVersionDepuis: (v: number) => `Nouvelle version à partir de la ${v}`,
    version: (v: number) => `Version ${v}`,
    versionCreee: (v: number) => `Version ${v} créée, en brouillon.`,
    publieeLe: (date: string) => `publiée le ${date}`,
    publieeCourte: 'Publiée',
    brouillon: 'Brouillon',
    enService: 'En service pour les nouvelles prises',
    nbCriteres: (n: number) => (n === 1 ? '1 critère' : `${n} critères`),
    nbElements: (n: number) => (n === 1 ? '1 mesure' : `${n} mesures`),
    surMax: (max: number) => `sur ${max}`,
    lectureSeule:
      'Une version publiée ne se modifie plus. Crée une nouvelle version pour changer un critère.',
    ajouterCritere: 'Ajouter un critère',
    aucunCritere: 'Aucun critère dans cette version.',
    modifier: 'Modifier',
    supprimer: 'Supprimer',
    supprimerTitre: (nom: string) => `Supprimer le critère « ${nom} »`,
    supprimerMessage:
      'Il disparaît de ce brouillon. Les versions publiées ne changent pas. Continuer ?',
    publier: 'Publier cette version',
    publierTitre: (v: number) => `Publier la version ${v}`,
    publierMessage:
      'Chaque nouvelle prise sera notée avec cette version, et le défi du jour se validera sur ses notes. Une version publiée ne se dépublie pas. Continuer ?',
    publiee: 'Version publiée. Elle note les prochaines prises.',
    critereEnregistre: 'Critère enregistré.',
    critereSupprime: 'Critère supprimé.',
    champs: {
      cle: 'Clé technique',
      cleAide: 'En minuscules, sans espace. Elle nomme la sous-note dans chaque retour.',
      nom: 'Nom montré',
      scoreMax: 'Note maximale',
      scoreMaxAide: 'La somme des notes maximales des critères fait la note totale de la grille.',
      source: 'Comment cet axe est noté',
      sourceAide:
        "Mesuré\u00a0: calculé sur l'enregistrement. Jugé\u00a0: l'analyse le note contre tes deux exemples.",
      sourceMesure: "Mesuré sur l'enregistrement",
      sourceJugement: 'Jugé contre tes exemples',
      exemples: 'Tes deux exemples',
      exemplesAide:
        "Ils tiennent la note en place d'une prise à l'autre. Sans eux, l'analyse note contre sa propre idée d'un bon orateur.",
      exempleCinq: 'Une prestation qui vaut cinq sur cet axe',
      exempleDeux: 'Une prestation qui vaut deux sur cet axe',
      definition: 'Définition',
      definitionAide: 'En une phrase, montrée à côté du nom.',
      elements: 'Les mesures écoutées',
      elementsAide:
        'La note du critère est la moyenne pondérée des bandes, ramenée à la note maximale.',
      mesure: 'Mesure',
      mesureAide: "Le chiffre de l'analyse que ce critère écoute.",
      parType: 'un mot béquille précis…',
      mot: 'Le mot',
      poids: 'Poids',
      poidsAide: "Une mesure de poids 2 compte deux fois plus qu'une mesure de poids 1.",
      bandes: 'Les bandes',
      bandesAide:
        'De min inclus à max exclu. Laisse min ou max vide pour une bande ouverte ; une valeur hors de toute bande vaut 0.',
      min: 'min',
      max: 'max',
      score: 'note',
      ajouterBande: 'Ajouter une bande',
      retirerBande: (n: number) => `Retirer la bande ${n}`,
      ajouterElement: 'Ajouter une mesure',
      retirerElement: 'Retirer cette mesure',
    },
  },

  annonces: {
    titre: 'Les annonces',
    intro:
      'Deux annonces par mois au plus. Choisis des régions pour un atelier en salle, aucune pour un atelier en ligne.',
    compteur: (n: number, plafond: number) => `${n} sur ${plafond} ce mois-ci`,
    envoyer: 'Envoyer maintenant',
    apercu: 'Aperçu',
    apercuTitre: 'Le titre de ton annonce',
    apercuCorps: 'Tel que les gens le liront sur leur écran verrouillé.',
    apercuAide: "Une annonce ne se rattrape pas. Relis-la avant d'envoyer.",
    envoyee: 'Annonce envoyée. Elle arrivera sur les téléphones dans les prochaines minutes.',
    plafondAtteint:
      'Le plafond du mois est atteint. La prochaine annonce attendra le mois prochain.',
    erreur: "L'annonce n'a pas été envoyée.",
    erreurChamp: 'Vérifie ce champ.',
    erreurChargement: 'Impossible de charger les annonces.',
    historique: 'Envoyées',
    vide: 'Aucune annonce envoyée pour le moment.',
    videTexte: 'Tes annonces apparaîtront ici, avec le nombre de personnes touchées.',
    toutLeMonde: 'Elle part à toutes les personnes qui reçoivent tes annonces.',
    enCours: 'Envoi en cours',
    bilan: (envoyes: number, destinataires: number, echecs: number) =>
      echecs === 0
        ? `${envoyes} sur ${destinataires} reçues`
        : `${envoyes} sur ${destinataires} reçues, ${echecs} en échec`,
    champs: {
      titre: 'Titre',
      titreAide:
        'Assez court pour tenir sur un écran verrouillé. Par exemple : « Rebecca ouvre un atelier ».',
      corps: 'Message',
      corpsAide: "L'atelier, la date et les places, sur le ton d'une invitation.",
      atelier: 'Atelier lié',
      atelierAide:
        "Optionnel. L'application ouvrira sa fiche quand la personne touchera la notification.",
      sansAtelier: 'Aucun',
      image: 'Image',
      imageAide: "Optionnel. Elle apparaît dans la notification et sur la fiche de l'atelier.",
    },
  },

  ateliers: {
    titre: 'Les ateliers',
    intro: "Un atelier publié apparaît dans l'application. Un brouillon reste ici.",
    creer: 'Créer un atelier',
    modifierTitre: "Modifier l'atelier",
    vide: 'Aucun atelier. Crée le premier.',
    erreurChargement: 'Impossible de charger les ateliers.',
    erreur: 'Enregistrement impossible.',
    cree: 'Atelier créé.',
    enregistre: 'Atelier enregistré.',
    modifier: 'Modifier',
    publier: 'Publier',
    depublier: 'Dépublier',
    publie: 'Publié',
    brouillon: 'Brouillon',
    enLigne: 'En ligne',
    champs: {
      titre: 'Titre',
      sousTitre: 'Sous-titre',
      date: 'Date et heure',
      description: 'Description',
      image: 'Image',
      imageAide: "Optionnel. Montrée dans l'application, sur la carte de l'atelier.",
      descriptionAide: 'Deux phrases : le format, et ce que la personne en retire.',
      enLigne: 'En ligne',
      enLigneAide: 'Un atelier en ligne concerne tout le monde, sans filtre de région.',
      lieu: 'Lieu',
      lieuAide: 'La ville, ou « En ligne ».',
      region: 'Région',
      regionAide: 'Sert à filtrer les annonces par région.',
      sansRegion: 'Non précisée',
      places: 'Places',
      lien: 'Lien de réservation',
      lienAide: "La réservation se fait chez toi, hors de l'application.",
      recompense: 'Récompense qui donne une place',
      recompenseAide: "Optionnel. La récompense de la boutique qui s'échange contre une place ici.",
      sansRecompense: 'Aucune',
      publie: 'Publié',
      publieAide: "Visible dans l'application dès l'enregistrement.",
    },
  },

  utilisateurs: {
    titre: 'Les utilisateurs',
    intro:
      "Suspendre un compte coupe l'enregistrement et la boutique. La personne garde ses données et peut les supprimer.",
    nombre: (n: number) => (n === 1 ? '1 profil' : `${n} profils`),
    rechercher: 'Chercher un prénom ou un identifiant',
    filtres: { tous: 'Tous', suspendus: 'Suspendus', admins: 'Admins' },
    vide: 'Aucun profil dans cette liste.',
    erreurChargement: 'Impossible de charger les profils.',
    erreur: "L'opération n'a pas abouti.",
    sansPrenom: 'Sans prénom',
    admin: 'Admin',
    depuis: (date: string) => `depuis le ${date}`,
    suspenduDepuis: (date: string) => `suspendu le ${date}`,
    suspendre: 'Suspendre',
    reactiver: 'Réactiver',
    suspendreTitre: (nom: string) => `Suspendre ${nom}`,
    suspendreMessage:
      'Le motif reste interne. La personne verra seulement que son compte est suspendu.',
    motif: 'Motif',
    suspendu: 'Compte suspendu.',
    reactive: 'Compte réactivé.',
  },

  sujets: {
    titre: "Les sujets de l'Arène",
    intro:
      "Un sujet par semaine, dans cet ordre. Le suivant s'active quand la semaine du précédent est finie.",
    creer: 'Créer un sujet',
    modifierTitre: 'Modifier le sujet',
    vide: 'Aucun sujet pour le moment. Crée le premier.',
    erreurChargement: 'Impossible de charger les sujets.',
    erreur: 'Enregistrement impossible.',
    erreurDoublon: 'Un sujet porte déjà cette clé, ou cet ordre.',
    cree: 'Sujet créé.',
    enregistre: 'Sujet enregistré.',
    modifier: 'Modifier',
    duree: (secondes: number) => `${secondes} s de parole`,
    actifDepuis: (date: string) => `actif depuis le ${date}`,
    prevu: 'Jour de passage',
    prevuAide: "Le sujet passe en premier à partir de ce jour. Vide\u00a0: il suit l'ordre.",
    prevuLe: (jour: string) => `prévu le ${jour}`,
    // Weeks worth a prize (2026-10-11): the rules once for all of them, a prize per week, and
    // who won. The wording of the preview mirrors apps/mobile/src/i18n/fr.ts (arene.titre,
    // ongletSujet, ongletDuels, ongletFace, sujetSemaine, jour, aGagnerEtiquette, reglement,
    // enregistrer, podiumSurtitre, podiumGagnant, prixSemaine, reglementTitre, reglementApple):
    // what Rebecca previews is what people read.
    semainesAPrix: {
      titre: 'Semaines avec un prix',
      sansReglement:
        "Aucun prix ne s'affiche dans l'application tant que le règlement n'est pas écrit. Il vaut pour toutes les semaines qui ont un prix.",
      avecReglement: (n: number) =>
        n === 0
          ? "Le règlement est écrit. Donne un prix à une semaine dans sa fiche pour qu'il s'affiche."
          : n === 1
            ? 'Le règlement est écrit. Une semaine a un prix.'
            : `Le règlement est écrit. ${n} semaines ont un prix.`,
      ecrire: 'Écrire le règlement',
      modifier: 'Modifier le règlement',
      dialogueTitre: 'Règlement des semaines avec un prix',
      dialogueDescription:
        'Qui organise, qui peut participer, comment la première place est désignée, comment le prix est remis.',
      enregistre: 'Règlement enregistré.',
      erreur: 'Enregistrement impossible.',
      apercu: {
        titre: 'Ce que les gens verront',
        vide: "Tant que ce texte est vide, aucun prix ne s'affiche dans l'application.",
        sansPrix: "Aucune semaine n'a de prix pour l'instant.",
        sansSemaine: "Aucune semaine de l'Arène n'est ouverte en ce moment.",
        carte: 'La carte de la semaine en cours',
        carteProchaine: 'La carte de la prochaine semaine avec un prix',
        ecran: 'En touchant «\u202fRèglement\u202f»',
        pendant: 'Pendant la semaine',
        fin: 'À la fin de la semaine',
        prixSansReglement: "Ce prix s'affichera une fois le règlement écrit.",
        onglet: "L'Arène",
        segments: ['Le sujet', 'Mes duels', 'Face-à-face'],
        sujetSemaine: 'Sujet de la semaine',
        jour: (jour: number, total: number) => `Jour ${jour} sur ${total}`,
        enregistrer: (minutes: number) => `Enregistrer mon passage · ${minutes}\u00a0min`,
        podium: 'Le podium',
        prenom: 'Prénom',
        gagneLaSemaine: 'gagne la semaine.',
        sujetCite: (texte: string) => `«\u202f${texte}\u202f»`,
        prixSemaine: (prix: string) => `Prix de la semaine\u00a0: ${prix}`,
        aGagner: 'À gagner cette semaine',
        reglement: 'Règlement',
        reglementTitre: 'Règlement du concours',
        apple:
          "Apple n'organise pas ce concours, ne le parraine pas et n'y est associée d'aucune façon.",
        retour: 'Retour',
      },
    },
    prixLigne: (prix: string) => `À gagner\u00a0: ${prix}`,
    gagnant: (prenom: string, email: string) => `Gagné par ${prenom} · ${email}`,
    gagnantSansPrenom: (email: string) => `Gagné par ${email}`,
    sansGagnant: "Personne n'a reçu de vote cette semaine.",
    filtreEtat: 'Filtrer par état',
    filtreTous: 'Tous',
    etats: {
      passe: 'Passé',
      en_cours: 'En cours',
      a_venir: 'À venir',
      inactif: 'Inactif',
    },
    champs: {
      prevu: 'Jour de passage',
      prevuAide: "Le sujet passe en premier à partir de ce jour. Vide : il suit l'ordre.",
      texte: 'Le sujet',
      texteAide: 'La question, en une phrase, telle que les gens la liront.',
      consigne: 'Consigne',
      consigneAide: 'Optionnel. Ce que tu attends du passage, en une ligne.',
      ordre: 'Ordre de passage',
      ordreAide: 'Le prochain sujet activé sera le plus petit ordre pas encore passé.',
      duree: 'Durée maximale',
      provisoireAide: 'Coché, le sujet attend ta version.',
      actifAide: 'Un sujet inactif ne sera jamais activé.',
      prix: 'À gagner cette semaine',
      prixAide:
        "Optionnel. Ce que gagne la première place, par exemple «\u202f2 heures avec Rebecca\u202f». Il s'affiche si le règlement est écrit.",
    },
  },

  media: {
    deposer: 'Dépose une image, ou choisis un fichier',
    formats: 'JPEG, PNG, WebP ou AVIF, 5 Mo au maximum',
    envoi: 'Envoi en cours',
    remplacer: 'Remplacer',
    retirer: 'Retirer',
    refusType: "Ce format n'est pas accepté. Choisis un JPEG, un PNG, un WebP ou un AVIF.",
    refusTaille: 'Cette image dépasse 5 Mo. Choisis-en une plus légère.',
    erreur: "L'image n'a pas pu être envoyée.",
  },

  etats: {
    rechercher: 'Rechercher',
    resultats: (n: number) => (n === 1 ? '1 résultat' : `${n} résultats`),
    aucunResultat: 'Aucun résultat',
    aucunResultatTexte: 'Aucune ligne ne correspond à cette recherche.',
  },

  theses: {
    titre: 'Les thèses du face-à-face',
    intro:
      "Rétor défend la thèse, la personne la contredit. Les premières de la liste sont proposées dans l'application.",
    creer: 'Créer une thèse',
    creerAide: 'Rétor défendra cette thèse ; la personne la contredira.',
    modifierTitre: 'Modifier la thèse',
    vide: 'Aucune thèse pour le moment. Crée la première.',
    erreurChargement: 'Impossible de charger les thèses.',
    erreur: 'Enregistrement impossible.',
    erreurDoublon: 'Une thèse porte déjà cette clé, ou cet ordre.',
    cree: 'Thèse créée.',
    enregistre: 'Thèse enregistrée.',
    modifier: 'Modifier',
    proposees: "Proposées dans l'application",
    proposeesAide: 'Les trois premières thèses actives, dans leur ordre.',
    tons: {
      ferme: 'Ferme',
      provocateur: 'Provocateur',
      academique: 'Académique',
      bienveillant: 'Bienveillant',
    },
    champs: {
      texte: 'La thèse',
      texteAide: 'Une phrase affirmative, que Rétor va défendre et que la personne va contredire.',
      ton: 'Ton de Rétor',
      tonAide: 'Le ton proposé par défaut. La personne peut en choisir un autre.',
      ordre: 'Ordre',
      ordreAide: "L'application propose les premières thèses actives, dans cet ordre.",
      provisoireAide: 'Coché, la thèse attend ta version.',
      actifAide: "Une thèse inactive n'est jamais proposée.",
    },
  },

  parcours: {
    titre: 'Les règles du parcours',
    intro:
      "Chaque personne reçoit les défis pour tout le monde. Tes règles lui en ajoutent d'autres, selon ses réponses à l'accueil et son diagnostic. Une règle vaut pour les parcours créés ensuite.",
    reserver:
      'Pour réserver un défi aux règles, décoche \u00ab\u202fPour tout le monde\u202f\u00bb dans sa fiche.',
    versDefis: 'Ouvrir les défis',
    creer: 'Ajouter une règle',
    creerTitre: 'Nouvelle règle',
    modifierTitre: 'Modifier la règle',
    modifier: 'Modifier',
    supprimer: 'Supprimer',
    supprimerTitre: 'Supprimer cette règle\u202f?',
    supprimerMessage: 'Les parcours déjà créés ne changent pas.',
    vide: 'Aucune règle pour le moment.',
    videTexte: "Tout le monde reçoit les mêmes défis, dans l'ordre de la banque.",
    erreurChargement: 'Impossible de charger les règles.',
    erreur: 'Enregistrement impossible.',
    cree: 'Règle ajoutée.',
    enregistre: 'Règle enregistrée.',
    supprime: 'Règle supprimée.',
    erreurSuppression: "La règle n'a pas pu être supprimée.",
    nombreRegles: (n: number) => (n === 1 ? '1 règle' : `${n} règles`),
    acte: (ordre: number, titre: string) => `Acte ${ordre} · ${titre}`,
    questions: {
      contexte: 'Où la personne parle',
      blocage: 'Ce qui la bloque',
      objectif: "Ce qu'elle veut améliorer",
    },
    comparaisons: {
      au_dessus: 'au-dessus de',
      en_dessous: 'en dessous de',
    },
    effets: {
      inclure: 'Ajouté',
      avancer: "Ajouté en tête de l'acte",
    },
    mesures: {
      'debit.mots_par_minute': { nom: 'Débit', unite: 'mots/min' },
      'debit.stabilite': {
        nom: 'Irrégularité du débit',
        unite: '',
        aide: '0 pour un débit parfaitement régulier, 0,3 pour un débit qui varie nettement.',
      },
      'mots_bequilles.par_minute': { nom: 'Mots béquilles', unite: 'par minute' },
      'silences.tenus': { nom: "Silences d'une seconde ou plus", unite: 'silences' },
      'volume.ratio_chutes': { nom: 'Fins de phrase où la voix retombe', unite: '%' },
      'hauteur.plage_demi_tons': { nom: 'Étendue de la voix', unite: 'demi-tons' },
      'repetitions.total': { nom: 'Répétitions', unite: 'répétitions' },
      'phrases.longueur_moyenne_mots': { nom: 'Longueur moyenne des phrases', unite: 'mots' },
      temps_avant_demarrage_s: { nom: 'Temps avant de commencer', unite: 's' },
    },
    conditionReponse: (question: string, reponse: string) =>
      `${question}\u00a0: \u00ab\u202f${reponse}\u202f\u00bb`,
    conditionMesure: (mesure: string, comparaison: string, valeur: string) =>
      `Diagnostic\u00a0: ${mesure.toLowerCase()} ${comparaison} ${valeur}`,
    valeur: (seuil: string, unite: string) => (unite === '' ? seuil : `${seuil}\u00a0${unite}`),
    jamaisAjoute: (titre: string) =>
      `\u00ab\u202f${titre}\u202f\u00bb est réservé aux règles et aucune règle active ne l'ajoute. Personne ne le recevra.`,
    acteSansCommun: (acte: string) =>
      `\u00ab\u202f${acte}\u202f\u00bb n'a aucun défi pour tout le monde. Une personne qu'aucune règle n'y envoie reçoit l'acte entier.`,
    champs: {
      defi: 'Le défi',
      choisirDefi: 'Choisis un défi',
      source: 'Selon',
      sourceReponse: "Une réponse de l'accueil",
      sourceMesure: 'Une mesure du diagnostic',
      question: 'Question',
      reponse: 'Réponse',
      mesure: 'Mesure',
      comparaison: 'Comparaison',
      seuil: 'Valeur',
      effet: 'Effet',
      effetInclure: 'Ajouter le défi au parcours',
      effetAvancer: 'Ajouter le défi, en tête de son acte',
      dejaCommun:
        'Ce défi est déjà pour tout le monde. Pour que la règle compte, place-le en tête de son acte.',
      actif: 'Active',
      actifAide: "Une règle inactive ne s'applique plus aux nouveaux parcours.",
    },
    dictee: {
      ouvrir: 'Dicter des règles',
      titre: 'Dicter des règles',
      intro:
        "Dis à qui donner quels défis, comme tu l'expliquerais à une collègue. Tu choisis ensuite les règles à garder.",
      exemple: "Quelqu'un qui a le trac commence par la respiration basse.",
      proposer: 'Proposer des règles',
      aucune: 'Aucune règle trouvée dans ce que tu as dit. Précise le défi et à qui le donner.',
      nombre: (n: number) => (n === 1 ? '1 proposition' : `${n} propositions`),
      reserver: (titre: string) => `\u00ab\u202f${titre}\u202f\u00bb devient réservé aux règles`,
      dejaLa: 'Déjà dans tes règles',
      incompris: 'Pas transformé en règle',
      enregistrer: (n: number) =>
        n === 0
          ? 'Aucune proposition choisie'
          : n === 1
            ? 'Enregistrer la proposition choisie'
            : `Enregistrer les ${n} propositions choisies`,
      enregistre: (n: number) =>
        n === 1 ? 'Proposition enregistrée.' : `${n} propositions enregistrées.`,
      erreurEnregistrement: (n: number) =>
        n === 0
          ? "Rien n'a pu être enregistré."
          : n === 1
            ? "1 proposition enregistrée, les autres n'ont pas pu l'être."
            : `${n} propositions enregistrées, les autres n'ont pas pu l'être.`,
    },
    apercu: {
      titre: 'Aperçu',
      intro: "Choisis des réponses pour voir le parcours qu'elles donnent.",
      diagnostic: 'Au diagnostic',
      diagnosticAide: 'Laisse vide pour un parcours construit sans diagnostic.',
      nombreDefis: (n: number) => (n === 1 ? '1 défi' : `${n} défis`),
      ajoute: 'Ajouté par une règle',
      avance: 'Placé en tête par une règle',
      erreur: "L'aperçu n'a pas pu être calculé.",
      vide: 'Aucun défi actif dans la banque.',
    },
  },

  moderation: {
    titre: 'La modération',
    intro:
      "Le contrôle automatique retient une prise, tu décides. La politique, la religion et l'éthique ne sont pas des motifs de retrait.",
    tous: 'Toutes',
    vide: 'Rien dans cette liste.',
    erreurChargement: 'Impossible de charger les prises.',
    erreur: "La décision n'a pas pu être enregistrée.",
    traite: 'Décision enregistrée.',
    sansSujet: 'Sujet inconnu',
    audioSupprime: 'audio supprimé',
    publier: 'Publier',
    retirer: 'Retirer',
    relire: 'Relire',
    ecouter: 'Écouter',
    transcription: 'La transcription',
    transcriptionVide: 'Aucun mot transcrit.',
    filtre: 'Le contrôle automatique',
    filtreRas: 'Aucun signalement',
    nonFiltree: 'Non contrôlée',
    motifs: {
      sexuel: 'Contenu sexuel',
      harcelement: 'Harcèlement',
      haine: 'Haine',
      violence: 'Violence',
      automutilation: 'Mise en danger de soi',
      illicite: 'Contenu illicite',
    },
    retirerTitre: 'Retirer cette prise',
    retirerAide: "Le motif reste interne. La prise disparaît de l'Arène et son audio est supprimé.",
    motif: 'Motif',
    statuts: {
      signalee: 'Signalée',
      publiee: 'Publiée',
      retiree: 'Retirée',
    },
    contextes: {
      arene: 'Arène',
      duel: 'Duel',
    },
  },

  exports: {
    titre: 'Les demandes de données',
    intro: 'Prépare la copie, envoie-la par e-mail, puis marque la demande traitée.',
    voirTraitees: 'Voir les traitées',
    masquerTraitees: 'Masquer les traitées',
    vide: 'Aucune demande à traiter.',
    erreurChargement: 'Impossible de charger les demandes.',
    erreur: "La demande n'a pas pu être mise à jour.",
    sansEmail: 'Sans adresse',
    traiteeLe: (date: string) => `traitée le ${date}`,
    traitee: 'Traitée',
    aTraiter: 'À traiter',
    marquerTraitee: 'Marquer traitée',
    rouvrir: 'Rouvrir',
    misAJour: 'Demande mise à jour.',
  },
} as const
