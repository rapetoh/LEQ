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
    signalements: 'Signalements',
    exports: 'Demandes de données',
    formules: 'Formules',
    abonnements: 'Abonnements',
    villeCreer: 'Créer une scène',
    villeScenes: 'Scènes',
    villeJeux: 'Jeux',
    villeLieux: 'Lieux',
    villePersonnages: 'Personnages',
    seDeconnecter: 'Se déconnecter',
    groupes: {
      parcours: 'Le parcours',
      arene: "L'Arène et le face-à-face",
      ville: 'La Ville',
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
      parties: (n: number) => (n === 1 ? 'Scène jouée' : 'Scènes jouées'),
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
        ville: 'La Ville',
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
    intro: "Tes changements s'appliquent dès que tu les enregistres.",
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
      ville: 'La Ville',
      parcours: 'Défis',
      diagnostic: "Prise de départ, à l'inscription",
      analyse: 'Analyse et note',
      serie: 'Série',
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
      points_par_partie_ville: {
        libelle: 'Scène de La Ville gagnée',
        aide: 'Une fois par scène et par difficulté.',
        unite: 'points',
      },
      points_par_vote: { libelle: "Vote dans l'Arène", unite: 'points' },
      points_podium_arene_1: {
        libelle: "1re place de la semaine dans l'Arène",
        unite: 'points',
      },
      points_podium_arene_2: { libelle: '2e place de la semaine', unite: 'points' },
      points_podium_arene_3: { libelle: '3e place de la semaine', unite: 'points' },
      essais_max_etape_par_jour: {
        libelle: 'Essais sur un même défi',
        unite: 'par jour',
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
      ville_tout_ouvert: {
        libelle: 'Ouvrir toute la ville à tout le monde',
        aide: 'Éteint, chacun commence avec trois lieux et en ouvre un par victoire.',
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
        libelle: "Heure de l'alerte « série en danger »",
        aide: "Seulement si la personne n'a pas encore parlé de la journée.",
        unite: 'h',
      },
      recuperations_serie_par_mois: {
        libelle: 'Jours manqués rattrapables sans perdre sa série',
        unite: 'par mois',
      },
      duree_sujet_arene_jours: { libelle: "Durée d'un sujet", unite: 'jours' },
      prises_ecoutees_par_jour: {
        libelle: 'Passages à écouter',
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
        aide: "Si l'application se ferme ou que le réseau tombe. Passé ce délai, il compte dans les face-à-face du mois.",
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
        libelle: 'Effacer un profil sans compte, après',
        unite: 'jours sans venir',
      },
      expiration_file_locale_jours: {
        libelle: 'Effacer du téléphone une prise restée sans réseau, après',
        unite: 'jours',
      },
      balayage_audio_heures: {
        libelle: "Effacer un enregistrement que l'analyse n'a pas pu traiter, après",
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
      detailEchec: (libelle: string, raison: string) => `${libelle} : ${raison}`,
    },
    champ: {
      annulerPour: (libelle: string) => `Revenir à la valeur enregistrée\u00a0: ${libelle}`,
      enregistrerPour: (cle: string) => `Enregistrer ${cle}`,
    },
  },

  drapeaux: {
    titre: 'Les fonctions',
    intro: 'Chaque changement arrive sur les téléphones en quelques secondes.',
    vide: "Aucune fonction n'est encore réglable ici.",
    erreurChargement: 'Impossible de charger les fonctions.',
    etats: {
      enLigne: 'En ligne',
      horsLigne: 'Hors ligne',
      absent: 'Non configuré',
    },
    basculer: (objet: string) => `Mettre ${objet} en ligne ou hors ligne`,
    confirmationTitre: (objet: string, actif: boolean) =>
      actif ? `Mettre ${objet} en ligne\u202f?` : `Mettre ${objet} hors ligne\u202f?`,
    mettreEnLigne: 'Mettre en ligne',
    mettreHorsLigne: 'Mettre hors ligne',
    items: {
      arene: {
        nom: "L'Arène",
        objet: "l'Arène",
        description: 'Le sujet de la semaine, les prises publiques et les votes.',
        confirmation: "L'Arène deviendra visible par tous les utilisateurs.",
      },
      duels: {
        nom: 'Les duels',
        objet: 'les duels',
        description: "Deux personnes répondent au même sujet, l'analyse rend le verdict.",
        confirmation: 'Les duels deviendront visibles par tous les utilisateurs.',
      },
      face_a_face: {
        nom: 'Le face-à-face',
        objet: 'le face-à-face',
        description: 'Le débat en direct avec Rétor.',
        confirmation: 'Le face-à-face deviendra visible par tous les utilisateurs.',
      },
      jeux: {
        nom: 'Les jeux',
        objet: 'les jeux',
        description: "Les défis joués comme des jeux, sur le parcours et dans l'onglet Défis.",
        confirmation:
          "Les jeux entreront dans le parcours de chacun. Un jeu placé avant l'étape où en est la personne compte comme fait, et reste jouable.",
      },
      ville: {
        nom: 'La Ville',
        objet: 'La Ville',
        description: 'Les scènes jouées à voix haute, à la place des défis et des jeux.',
        confirmation:
          'La Ville prendra la place des onglets Défis et Jeux, pour tous les utilisateurs.',
        confirmationRetrait:
          'Les onglets Défis et Jeux reviendront à la place de La Ville, pour tous les utilisateurs.',
      },
      quartier: {
        nom: 'Le quartier',
        objet: 'le quartier',
        description:
          'Les maisons des autres joueurs dans La Ville, et les duels lancés depuis leur porte.',
        confirmation:
          'Les joueurs de La Ville verront les maisons des autres, et pourront se défier, se signaler et se bloquer.',
      },
    },
    toasts: {
      succes: (nom: string, actif: boolean) =>
        actif ? `${nom}\u00a0: en ligne.` : `${nom}\u00a0: hors ligne.`,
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
      magasin: 'Plateforme',
      montant: 'Montant',
      sansPrenom: 'Sans prénom',
      compteSupprime: 'Compte supprimé',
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
    intro: "Les prix se fixent sur l'App Store et Google Play.",
    creer: 'Créer une formule',
    nouvelle: 'Nouvelle formule',
    modifierTitre: (nom: string) => `Modifier la formule ${nom}`,
    vide: 'Aucune formule pour le moment. Crée la première.',
    erreurChargement: 'Impossible de charger les formules.',
    modifier: 'Modifier',
    inactive: 'Inactive',
    droits: {
      etapes: 'Défis',
      scenes: 'Scènes à voix haute',
      debats: 'Face-à-face',
      duree: 'Temps de parole',
    },
    parJour: (n: number) => (n === 0 ? 'Sans limite' : `${n} par jour`),
    debats: (n: number) => (n === 0 ? 'Aucun' : `${n} par mois`),
    duree: (s: number, debats: number) => {
      const min = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(s / 60)
      return debats === 1 ? `${min}\u00a0min` : `${min}\u00a0min chacun`
    },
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
      scenes: 'Scènes à voix haute par jour',
      scenesAide: '0\u00a0: sans limite. Les scènes sans parler ne comptent pas.',
      debats: 'Face-à-face par mois',
      debatsAide: '0\u00a0: aucun.',
      duree: 'Temps de parole par face-à-face',
      dureeAide: 'Seul le temps où la personne parle compte.',
      minutes: 'minutes',
      actif: 'Active',
      actifAide: 'Désactivée, ses abonnés passent à la formule gratuite.',
      actifParDefaut: 'La formule gratuite reste toujours active.',
    },
  },
  recompenses: {
    titre: 'Les récompenses',
    intro: "Mets un plafond par mois sur celles qui te coûtent de l'argent réel.",
    // La Ville on: what a person earns, so that a price reads against it. The number is the
    // setting `points_par_partie_ville`, never written here.
    gainVille: (points: number) =>
      `Une scène de La Ville gagnée rapporte ${new Intl.NumberFormat('fr-FR').format(points)} points.`,
    creer: 'Créer une récompense',
    nouvelle: 'Nouvelle récompense',
    modifierTitre: 'Modifier la récompense',
    vide: 'Aucune récompense pour le moment. Crée la première.',
    erreurChargement: 'Impossible de charger les récompenses.',
    modifier: 'Modifier',
    cout: (points: number) => `${new Intl.NumberFormat('fr-FR').format(points)} pts`,
    plafond: (n: number) => (n === 1 ? '1 par mois' : `${n} par mois`),
    sansPlafond: 'sans plafond',
    horsBoutique: 'Retirée de la boutique',
    toutesProvisoires:
      'Les textes de ces récompenses sont provisoires. Remplace-les par les tiens.',
    dictee: {
      ouvrir: 'Dicter la récompense',
      modifier: 'Dicter une modification',
      fermer: 'Remplir moi-même',
      intro:
        "Décris la récompense : ce qu'elle offre, son prix en points, combien par mois. Tu relis la fiche avant de l'enregistrer.",
      introModifier: 'Dis ce qui change. Le reste est gardé.',
      exemple: 'Ma vidéo de quarante minutes sur la voix, à mille points.',
      proposer: 'Préparer la récompense',
      erreur: "La récompense n'a pas pu être préparée. Réessaie dans un instant.",
    },
    cree: 'Récompense créée.',
    enregistre: 'Récompense enregistrée.',
    erreur: 'Enregistrement impossible.',
    erreurDoublon: 'Une récompense porte déjà ce titre.',
    champs: {
      type: 'Type',
      ordre: 'Position dans la boutique',
      sousTitre: 'Sous-titre',
      image: 'Image',
      imageAide: 'Optionnel. Montrée dans la boutique, sur la carte de la récompense.',
      description: 'Description',
      cout: 'Coût en points',
      plafond: 'Plafond par mois',
      plafondAide: 'Laisse vide pour ne pas limiter.',
      distinctionAide: "C'est toi qui la remets : elle n'a ni coût ni plafond.",
      provisoire: 'Texte provisoire',
      provisoireAide: 'Désactive-le quand ce texte est le tien.',
      actif: 'Dans la boutique',
    },
  },

  echanges: {
    titre: 'Les échanges',
    intro: "Contacte la personne, puis marque l'échange honoré. L'annuler lui rend ses points.",
    filtrer: 'Filtrer les échanges',
    filtres: {
      a_traiter: 'À traiter',
      honore: 'Honorés',
      annule: 'Annulés',
      tous: 'Tous',
    },
    vides: {
      a_traiter: 'Rien à traiter.',
      honore: 'Aucun échange honoré.',
      annule: 'Aucun échange annulé.',
      tous: 'Aucun échange pour le moment.',
    },
    erreurChargement: 'Impossible de charger les échanges.',
    sansPrenom: 'Sans prénom',
    compteSupprime: 'Compte supprimé',
    ecrire: 'Écrire',
    objetCourriel: (titre: string) => `Ta récompense LEQ : ${titre}`,
    honorer: 'Honorer',
    annuler: 'Annuler',
    rouvrir: 'Remettre à traiter',
    annulerTitre: 'Annuler cet échange ?',
    annulerMessage: (titre: string, points: number, prenom: string) =>
      `Les ${new Intl.NumberFormat('fr-FR').format(points)} points de « ${titre} » reviennent à ${prenom}.`,
    laPersonne: 'la personne',
    confirmerAnnulation: "Annuler l'échange",
    garder: "Garder l'échange",
    honore: 'Échange honoré.',
    annule: 'Échange annulé. Les points sont rendus.',
    rouvert: "L'échange est de nouveau à traiter.",
    erreur: "L'échange n'a pas pu être mis à jour.",
    pointsInsuffisants: "La personne n'a plus assez de points pour cet échange.",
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
    // What the grid scores, said once at the top. With La Ville on there are no défis left to
    // validate: it scores the Arena takes, the duel answers and the first take of a new account
    // (`analyserTentative` scores every take; with the défis gone, those are the takes left).
    intro: (ville: boolean) =>
      ville
        ? "Ta grille note les prises de l'Arène, les réponses aux duels et la première prise de chaque nouveau compte."
        : "Ta grille note chaque prise : les défis, l'Arène, les duels et la première prise de chaque nouveau compte.",
    sansVersionPubliee:
      "Aucune version n'est publiée : les prises n'ont pas de note et les duels se terminent sans vainqueur.",
    vide: 'Aucune version pour le moment. Crée la première pour écrire tes critères.',
    erreurChargement: 'Impossible de charger la grille.',
    erreur: 'Enregistrement impossible.',
    premiereVersion: 'Créer la première version',
    nouvelleVersionDepuis: (v: number) => `Nouvelle version à partir de la ${v}`,
    versions: 'Versions de la grille',
    version: (v: number) => `Version ${v}`,
    versionCreee: (v: number) => `Version ${v} créée, en brouillon.`,
    publieeLe: (date: string) => `publiée le ${date}`,
    publieeCourte: 'Publiée',
    brouillon: 'Brouillon',
    enService: 'Note les nouvelles prises',
    nbCriteres: (n: number) =>
      n === 0 ? 'Aucun critère' : n === 1 ? '1 critère' : `${n} critères`,
    noteSur: (total: number) => `note sur ${total}`,
    surMax: (max: number) => `sur ${max}`,
    sources: {
      mesure: 'Mesuré',
      jugement: 'Jugé',
    },
    lectureSeule:
      'Une version publiée ne se modifie plus. Crée une nouvelle version pour changer un critère.',
    ajouterCritere: 'Ajouter un critère',
    brouillonVide: 'Ce brouillon est vide.',
    brouillonVideTexte:
      'Dis ce qui compte pour toi dans une prise. Tu reçois une grille complète, à corriger avant de la publier.',
    ajouterALaMain: 'Ajouter un critère à la main',
    modifier: 'Modifier',
    supprimer: 'Supprimer',
    supprimerTitre: (nom: string) => `Supprimer le critère « ${nom} »`,
    supprimerMessage:
      'Il disparaît de ce brouillon. Les versions publiées ne changent pas. Continuer ?',
    supprimerBrouillon: 'Supprimer ce brouillon',
    supprimerBrouillonTitre: (v: number) => `Supprimer la version ${v}`,
    supprimerBrouillonMessage: 'Le brouillon et ses critères disparaissent. Continuer ?',
    brouillonSupprime: 'Brouillon supprimé.',
    publier: 'Publier cette version',
    publierTitre: (v: number) => `Publier la version ${v}`,
    publierMessage: (ville: boolean) =>
      ville
        ? 'Chaque nouvelle prise sera notée avec cette version, et les duels départagés sur sa note. Une version publiée ne se dépublie pas. Continuer ?'
        : 'Chaque nouvelle prise sera notée avec cette version : le défi du jour se validera sur sa note et les duels seront départagés dessus. Une version publiée ne se dépublie pas. Continuer ?',
    publiee: 'Version publiée. Elle note les prochaines prises.',
    critereEnregistre: 'Critère enregistré.',
    critereSupprime: 'Critère supprimé.',
    // The grid drafted by the assistant (`grille` of /admin-api/assistant, 2026-10-11): she
    // speaks or writes, a whole grid comes back, she keeps it in the draft and corrects it there.
    dictee: {
      ouvrir: 'Dicter la grille',
      titre: 'Dicter la grille',
      intro:
        "Dis ce qui compte pour toi dans une prise, comme tu l'expliquerais à une collègue. Sans consigne, la grille part de ce que tu as décidé en septembre : six axes notés sur 5.",
      introCorriger: 'Dis ce qui doit changer dans cette version. Le reste est gardé.',
      exemple:
        "Au-dessus de 170 mots par minute, c'est trop rapide. Les silences au milieu des phrases me gênent plus que les euh.",
      proposer: 'Proposer une grille',
      attente: "Jusqu'à deux minutes d'attente.",
      erreur: "La grille n'a pas pu être préparée. Réessaie dans un instant.",
      echec:
        "Aucune grille cohérente n'a pu être préparée. Réessaie en précisant ce qui compte pour toi.",
      calibrage: 'Avec cette grille',
      profils: {
        debutant: 'Un débutant',
        correct: 'Une prise correcte',
        entraine: 'Un orateur entraîné',
      },
      note: (note: string, max: string) => `${note} sur ${max}`,
      exemples: 'Les deux exemples',
      exempleCinq: 'Vaut cinq',
      exempleDeux: 'Vaut deux',
      questions: 'À trancher',
      garder: 'Garder cette grille',
      remplacer: 'Remplacer le brouillon par cette grille',
      garde: (v: number) => `Grille enregistrée dans la version ${v}. Relis-la, puis publie-la.`,
      erreurGarder: "La grille n'a pas pu être enregistrée. Réessaie.",
    },
    // A measure by the name Rebecca reads, never by its path in the analysis.
    mesures: {
      duree_totale_s: { nom: 'Durée de la prise', libelle: 'Durée de la prise, en secondes' },
      duree_parole_s: { nom: 'Temps de parole', libelle: 'Temps de parole, en secondes' },
      temps_avant_demarrage_s: {
        nom: 'Temps avant de commencer',
        libelle: 'Temps avant le premier mot, en secondes',
      },
      'debit.mots_par_minute': { nom: 'Débit', libelle: 'Débit, en mots par minute' },
      'debit.stabilite': {
        nom: 'Irrégularité du débit',
        libelle: 'Irrégularité du débit, 0 pour un débit parfaitement régulier',
      },
      'mots_bequilles.total': {
        nom: 'Mots béquilles, en tout',
        libelle: 'Mots béquilles, sur toute la prise',
      },
      'mots_bequilles.par_minute': {
        nom: 'Mots béquilles',
        libelle: 'Mots béquilles, par minute de parole',
      },
      'silences.total': { nom: 'Pauses, en tout', libelle: 'Pauses, sur toute la prise' },
      'silences.tenus': {
        nom: "Silences d'une seconde ou plus, en tout",
        libelle: "Silences d'une seconde ou plus, sur toute la prise",
      },
      'silences.tenus_par_minute': {
        nom: "Silences d'une seconde ou plus",
        libelle: "Silences d'une seconde ou plus, par minute de parole",
      },
      'silences.hesitations': {
        nom: 'Hésitations, en tout',
        libelle: "Hésitations au milieu d'une phrase, sur toute la prise",
      },
      'silences.hesitations_par_minute': {
        nom: 'Hésitations',
        libelle: "Hésitations au milieu d'une phrase, par minute de parole",
      },
      'silences.duree_moyenne_s': {
        nom: 'Durée moyenne des silences',
        libelle: "Durée moyenne d'un silence, en secondes",
      },
      'silences.duree_max_s': {
        nom: 'Plus long silence',
        libelle: 'Plus long silence, en secondes',
      },
      'souffle.longueur_max_s': {
        nom: 'Plus long passage sans pause',
        libelle: 'Plus long passage sans pause, en secondes',
      },
      'volume.moyen_db': { nom: 'Volume moyen', libelle: 'Volume moyen, en décibels' },
      'volume.ecart_type_db': {
        nom: 'Variations de volume',
        libelle: 'Variations de volume, en décibels',
      },
      'volume.chutes_fin_phrase': {
        nom: 'Fins de phrase où la voix retombe, en tout',
        libelle: 'Fins de phrase où la voix retombe, sur toute la prise',
      },
      'volume.ratio_chutes': {
        nom: 'Fins de phrase où la voix retombe',
        libelle: 'Fins de phrase où la voix retombe, part de 0 à 1',
      },
      'hauteur.f0_median_hz': {
        nom: 'Hauteur de la voix',
        libelle: 'Hauteur de la voix, en hertz',
      },
      'hauteur.f0_ecart_type_demi_tons': {
        nom: 'Mélodie de la voix',
        libelle: 'Mélodie de la voix, en demi-tons',
      },
      'hauteur.plage_demi_tons': {
        nom: 'Étendue de la voix',
        libelle: 'Étendue de la voix, en demi-tons',
      },
      'hauteur.ratio_voise': {
        nom: 'Part de voix',
        libelle: 'Part du temps où la voix sonne, de 0 à 1',
      },
      'repetitions.total': {
        nom: 'Répétitions, en tout',
        libelle: 'Répétitions, sur toute la prise',
      },
      'repetitions.reprises': {
        nom: 'Phrases reprises',
        libelle: 'Phrases reprises, sur toute la prise',
      },
      'repetitions.par_minute': {
        nom: 'Répétitions',
        libelle: 'Répétitions et reprises, par minute de parole',
      },
      'phrases.nombre': { nom: 'Nombre de phrases', libelle: 'Nombre de phrases' },
      'phrases.longueur_moyenne_mots': {
        nom: 'Longueur des phrases',
        libelle: 'Longueur moyenne des phrases, en mots',
      },
      'phrases.longueur_max_mots': {
        nom: 'Plus longue phrase',
        libelle: 'Plus longue phrase, en mots',
      },
    },
    mesureMot: (mot: string) => `« ${mot} », sur toute la prise`,
    champs: {
      nom: 'Nom montré',
      scoreMax: 'Note maximale',
      scoreMaxAide: 'La somme des notes maximales des critères fait la note totale de la grille.',
      source: 'Comment ce critère est noté',
      sourceMesure: "Mesuré sur l'enregistrement",
      sourceJugement: 'Jugé contre tes exemples',
      exemples: 'Tes deux exemples',
      exemplesAide:
        'Deux prises sur le même sujet, écrites comme on parle : la première vaut cinq sur ce critère, la seconde deux.',
      exempleCinq: 'Une prestation qui vaut cinq',
      exempleDeux: 'Une prestation qui vaut deux',
      definition: 'Définition',
      definitionAide: 'En une phrase, montrée à côté du nom.',
      elements: 'Les mesures écoutées',
      elementsAide:
        'La note du critère est la moyenne pondérée des bandes, ramenée à la note maximale.',
      mesure: 'Mesure',
      parType: 'Un mot béquille précis…',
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
    // The cap is the setting `plafond_annonces_par_mois`: what is left of it, said as a sentence.
    restantes: (n: number) =>
      n === 0
        ? 'Tu as envoyé toutes tes annonces du mois. La prochaine pourra partir le mois prochain.'
        : n === 1
          ? 'Encore 1 annonce possible ce mois-ci.'
          : `Encore ${n} annonces possibles ce mois-ci.`,
    envoyer: "Envoyer l'annonce",
    confirmerTitre: 'Envoyer cette annonce ?',
    confirmerMessage:
      'Elle part tout de suite vers les téléphones qui reçoivent tes annonces. Une fois partie, elle ne peut plus être retirée.',
    confirmer: 'Envoyer',
    revenir: 'Revenir',
    apercu: 'Aperçu',
    compteur: (n: number, max: number) => `${n}/${max}`,
    dictee: {
      ouvrir: "Dicter l'annonce",
      modifier: 'Dicter une modification',
      fermer: 'Écrire moi-même',
      intro:
        "Dis ce que tu veux annoncer, comme à quelqu'un en face de toi : l'atelier, la date, les places. Tu relis l'annonce avant de l'envoyer.",
      introModifier: 'Dis ce qui change. Le reste est gardé.',
      exemple: "Annonce l'atelier de Lyon du 4 décembre, il reste quatre places.",
      proposer: "Préparer l'annonce",
      erreur: "L'annonce n'a pas pu être préparée. Réessaie dans un instant.",
    },
    envoyee: 'Annonce envoyée. Elle arrivera sur les téléphones dans les prochaines minutes.',
    plafondAtteint:
      'Le plafond du mois est atteint. La prochaine annonce attendra le mois prochain.',
    erreur: "L'annonce n'a pas été envoyée.",
    erreurChamp: 'Vérifie ce champ.',
    erreurChargement: 'Impossible de charger les annonces.',
    historique: 'Envoyées',
    vide: 'Aucune annonce envoyée pour le moment.',
    enCours: 'Envoi en cours',
    // `destinataires` counts the phones the push went to, not people: one person may have two.
    bilan: (envoyes: number, destinataires: number, echecs: number) =>
      destinataires === 0
        ? 'Aucun téléphone à joindre'
        : echecs === 0
          ? envoyes === 1
            ? 'Envoyée à 1 téléphone'
            : `Envoyée à ${envoyes} téléphones`
          : `Envoyée à ${envoyes} téléphones sur ${destinataires}`,
    champs: {
      titre: 'Titre',
      titreAide:
        'Assez court pour tenir sur un écran verrouillé. Par exemple : « Rebecca ouvre un atelier ».',
      corps: 'Message',
      corpsAide: "L'atelier, la date et les places, sur le ton d'une invitation.",
      image: 'Image',
      imageAide: "Optionnel. Elle accompagne l'annonce dans l'application.",
    },
  },

  ateliers: {
    titre: 'Les ateliers',
    creer: 'Créer un atelier',
    modifierTitre: "Modifier l'atelier",
    vide: 'Aucun atelier pour le moment.',
    videTexte:
      "Publié, un atelier apparaît dans l'application avec le lien pour réserver chez toi.",
    erreurChargement: 'Impossible de charger les ateliers.',
    erreur: 'Enregistrement impossible.',
    cree: 'Atelier créé.',
    enregistre: 'Atelier enregistré.',
    publieFait: "Atelier publié. Il apparaît dans l'application.",
    depublieFait: "Atelier retiré de l'application.",
    modifier: 'Modifier',
    publier: 'Publier',
    depublier: 'Dépublier',
    publie: 'Publié',
    brouillon: 'Brouillon',
    passe: 'Passé',
    enLigne: 'En ligne',
    places: (n: number) => (n === 1 ? '1 place' : `${n} places`),
    dictee: {
      ouvrir: "Dicter l'atelier",
      modifier: 'Dicter une modification',
      fermer: 'Remplir moi-même',
      intro:
        "Décris l'atelier comme tu le présenterais : quand, où, combien de places, ce qu'on y fait. Tu relis la fiche avant de l'enregistrer.",
      introModifier: 'Dis ce qui change. Le reste est gardé.',
      exemple: 'Un atelier pitch à Lyon, le jeudi 4 décembre à 19 h, douze places.',
      proposer: "Préparer l'atelier",
      erreur: "L'atelier n'a pas pu être préparé. Réessaie dans un instant.",
    },
    champs: {
      titre: 'Titre',
      date: 'Date et heure',
      heure: 'Heure',
      description: 'Description',
      descriptionAide: 'Deux phrases : le format, et ce que la personne en retire.',
      image: 'Image',
      imageAide: "Optionnel. Montrée dans l'application, sur la carte de l'atelier.",
      enLigne: 'En ligne',
      lieu: 'Lieu',
      lieuAide: 'La ville, par exemple : Lyon.',
      places: 'Places',
      placesAide: 'Laisse vide pour ne pas afficher de nombre.',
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
    nombre: (n: number) => (n === 1 ? '1 compte' : `${n} comptes`),
    rechercher: 'Chercher une personne',
    filtrer: 'Filtrer les comptes',
    filtres: { tous: 'Tous', suspendus: 'Suspendus', admins: 'Admins' },
    vides: {
      tous: 'Aucun compte pour le moment.',
      suspendus: 'Aucun compte suspendu.',
      admins: 'Aucun admin.',
    },
    erreurChargement: 'Impossible de charger les comptes.',
    erreur: "Le compte n'a pas pu être mis à jour.",
    sansPrenom: 'Sans prénom',
    pasInscrit: 'Pas encore inscrit·e',
    admin: 'Admin',
    suspendu: 'Suspendu',
    depuis: (date: string) => `Depuis le ${date}`,
    suspenduLe: (date: string) => `suspendu le ${date}`,
    suspendre: 'Suspendre',
    reactiver: 'Réactiver',
    suspendreTitre: (prenom: string | null) =>
      prenom === null ? 'Suspendre ce compte' : `Suspendre le compte de ${prenom}`,
    suspendreMessage: (prenom: string) =>
      `${prenom} ne pourra plus enregistrer ni utiliser ses points. Le motif ne s'affiche que dans ton espace.`,
    laPersonne: 'La personne',
    motif: 'Motif',
    suspenduFait: 'Compte suspendu.',
    reactive: 'Compte réactivé.',
    // A plan Rebecca gives, to the students of her course for instance.
    offre: {
      enCours: (formule: string, fin: string | null) =>
        fin === null ? `${formule} offert` : `${formule} offert jusqu'au ${fin}`,
      uneFormule: 'une formule',
      offrir: (formule: string) => `Offrir ${formule}`,
      titre: (formule: string, prenom: string | null) =>
        prenom === null ? `Offrir ${formule} à ce compte` : `Offrir ${formule} à ${prenom}`,
      formule: 'Formule',
      duree: 'Durée',
      durees: {
        un_mois: '1 mois',
        trois_mois: '3 mois',
        six_mois: '6 mois',
        un_an: '1 an',
        sans_fin: 'Sans fin',
      },
      resume: (qui: string, formule: string, fin: string | null) =>
        fin === null
          ? `${qui} aura ${formule} sans date de fin.`
          : `${qui} aura ${formule} jusqu'au ${fin}.`,
      offert: (formule: string, prenom: string | null) =>
        prenom === null ? `${formule} offert.` : `${formule} offert à ${prenom}.`,
      erreur: "L'offre n'a pas pu être enregistrée. Réessaie dans un instant.",
      retirer: "Retirer l'offre",
      retirerTitre: "Retirer l'offre ?",
      retirerMessage: (qui: string, formule: string) => `${qui} repasse à la formule ${formule}.`,
      retirerGarde: (qui: string, formule: string) =>
        `${qui} garde la formule ${formule} par son abonnement.`,
      retire: 'Offre retirée.',
      erreurRetrait: "L'offre n'a pas pu être retirée. Réessaie dans un instant.",
      erreurChargement: 'Impossible de charger les formules des comptes.',
    },
  },

  sujets: {
    titre: "Les sujets de l'Arène",
    intro: "Un sujet par semaine, dans l'ordre de la liste.",
    banqueVide:
      "Aucun sujet neuf en attente : l'Arène reprend un ancien sujet chaque semaine jusqu'à ce que tu en ajoutes un.",
    banqueEnAttente: (n: number, jour: string) =>
      n === 1
        ? `Un sujet neuf en attente, de quoi tenir jusqu'au ${jour}.`
        : `${n} sujets neufs en attente, de quoi tenir jusqu'au ${jour}.`,
    horsLigne: "L'Arène est hors ligne. Personne ne voit ces sujets en ce moment.",
    voirFonctions: 'Voir les fonctions',
    creer: 'Créer un sujet',
    modifierTitre: 'Modifier le sujet',
    vide: 'Aucun sujet pour le moment. Crée le premier.',
    videFiltre: {
      en_cours: 'Aucun sujet en cours.',
      a_venir: 'Aucun sujet à venir.',
      passe: 'Aucun sujet passé.',
      inactif: 'Aucun sujet inactif.',
    },
    aucunResultat: 'Aucun sujet ne correspond à cette recherche.',
    erreurChargement: 'Impossible de charger les sujets.',
    erreur: 'Enregistrement impossible.',
    erreurDoublon: 'Un autre sujet a déjà cet ordre de passage.',
    cree: 'Sujet créé.',
    enregistre: 'Sujet enregistré.',
    modifier: 'Modifier',
    duree: (secondes: number) => `${secondes} s de parole`,
    reprise: 'Reprise',
    actifDepuis: (date: string) => `depuis le ${date}`,
    semaineDu: (date: string) => `semaine du ${date}`,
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
        "Aucun prix ne s'affiche dans l'application tant que le règlement n'est pas écrit.",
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
    filtres: {
      libelle: 'Afficher les sujets',
      tous: 'Tous',
      en_cours: 'En cours',
      a_venir: 'À venir',
      passe: 'Passés',
      inactif: 'Inactifs',
    },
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
      provisoireAide: "Laisse-le activé tant que le texte n'est pas le tien.",
      actifAide: "Désactivé, le sujet ne passe jamais dans l'Arène.",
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
    resultats: (n: number) => (n <= 1 ? `${n} résultat` : `${n} résultats`),
    aucunResultat: 'Aucun résultat',
    aucunResultatTexte: 'Aucune ligne ne correspond à cette recherche.',
    /** A filter with what is waiting under it: « À traiter · 3 ». */
    avecNombre: (libelle: string, n: number) => (n === 0 ? libelle : `${libelle} · ${n}`),
  },

  theses: {
    titre: 'Les thèses du face-à-face',
    intro: "L'application propose les thèses actives dans l'ordre de la liste, douze au plus.",
    horsLigne: 'Le face-à-face est hors ligne. Personne ne voit ces thèses en ce moment.',
    creer: 'Créer une thèse',
    modifierTitre: 'Modifier la thèse',
    vide: 'Aucune thèse pour le moment. Crée la première.',
    aucunResultat: 'Aucune thèse ne correspond à cette recherche.',
    erreurChargement: 'Impossible de charger les thèses.',
    erreur: 'Enregistrement impossible.',
    erreurDoublon: 'Une autre thèse a déjà cet ordre.',
    cree: 'Thèse créée.',
    enregistre: 'Thèse enregistrée.',
    modifier: 'Modifier',
    tonLigne: (ton: string) => `Ton ${ton.toLowerCase()}`,
    inactive: 'Inactive',
    nonProposee: 'Pas proposée',
    tons: {
      ferme: 'Ferme',
      provocateur: 'Provocateur',
      academique: 'Académique',
      bienveillant: 'Bienveillant',
    },
    champs: {
      texte: 'La thèse',
      texteAide: 'Une phrase affirmative, que Rétor défendra et que la personne contredira.',
      ton: 'Ton de Rétor',
      tonAide: 'Le ton proposé par défaut. La personne peut en choisir un autre.',
      ordre: 'Ordre',
      ordreAide: "La place de la thèse dans ce que l'application propose.",
      provisoireAide: "Laisse-le activé tant que la thèse n'est pas la tienne.",
      active: 'Active',
      actifAide: "Désactivée, la thèse n'est plus proposée.",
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
    filtres: {
      libelle: 'Afficher les prises',
      signalee: 'À relire',
      publiee: 'Publiées',
      retiree: 'Retirées',
      tous: 'Toutes',
    },
    vides: {
      signalee: 'Aucune prise à relire.',
      publiee: 'Aucune prise publiée.',
      retiree: 'Aucune prise retirée.',
      tous: "Aucune prise de l'Arène ou d'un duel pour le moment.",
    },
    erreurChargement: 'Impossible de charger les prises.',
    erreur: "La décision n'a pas pu être enregistrée.",
    traite: 'Décision enregistrée.',
    sansSujet: 'Sujet inconnu',
    audioSupprime: 'audio supprimé',
    audioErreur: "L'audio n'a pas pu être chargé.",
    motifLigne: (motif: string) => `motif : ${motif}`,
    publier: 'Publier',
    retirer: 'Retirer',
    relire: 'Relire',
    ecouter: 'Écouter',
    transcription: 'La transcription',
    transcriptionDe: (prenom: string) => `La transcription · ${prenom}`,
    transcriptionVide: 'Aucun mot transcrit.',
    transcriptionErreur: "La transcription n'a pas pu être chargée.",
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
    retirerAide:
      'La prise est retirée et son audio supprimé. La personne en est prévenue, sans le motif.',
    retirerAideSansAudio: 'La prise est retirée. La personne en est prévenue, sans le motif.',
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

  // The reports a player sends from a house of La Ville (« Le quartier »).
  signalements: {
    titre: 'Les signalements',
    filtrer: 'Afficher les signalements',
    filtres: { ouvert: 'À traiter', traite: 'Traités', tous: 'Tous' },
    vides: {
      ouvert: 'Aucun signalement à traiter.',
      traite: 'Aucun signalement traité.',
      tous: 'Aucun signalement pour le moment.',
    },
    erreurChargement: 'Impossible de charger les signalements.',
    erreur: "Le signalement n'a pas pu être mis à jour.",
    motifs: {
      nom: 'Prénom inapproprié',
      harcelement: 'Harcèlement',
      autre: 'Autre raison',
    },
    sansPrenom: 'Sans prénom',
    adresse: (numero: number, rue: string) => `${numero}\u00a0${rue}`,
    signalePar: (prenom: string | null, adresse: string | null) =>
      prenom && adresse
        ? `Signalé par ${prenom}, du ${adresse}`
        : prenom
          ? `Signalé par ${prenom}`
          : adresse
            ? `Signalé depuis le ${adresse}`
            : 'Signalé par un compte sans prénom',
    signaleLe: (date: string) => `Signalé le ${date}`,
    traiteLe: (date: string) => `traité le ${date}`,
    detail: (texte: string) => `«\u202f${texte}\u202f»`,
    marquerTraite: 'Marquer traité',
    traite: 'Signalement traité.',
    suspendre: 'Suspendre le compte',
    suspendu: 'Suspendu',
    suspenduFait: 'Compte suspendu. Ses signalements sont traités.',
  },

  exports: {
    titre: 'Les demandes de données',
    intro:
      "Télécharge la copie, envoie-la à l'adresse de la demande, puis marque la demande traitée.",
    filtrer: 'Filtrer les demandes',
    filtres: { a_traiter: 'À traiter', traitees: 'Traitées' },
    vides: {
      a_traiter: 'Aucune demande à traiter.',
      traitees: 'Aucune demande traitée pour le moment.',
    },
    erreurChargement: 'Impossible de charger les demandes.',
    erreur: "La demande n'a pas pu être mise à jour.",
    sansEmail: 'Sans adresse',
    demandeeLe: (date: string) => `Demandée le ${date}`,
    plusieurs: (n: number, date: string) => `${n} demandes, la dernière le ${date}`,
    traiteeLe: (date: string) => `Traitée le ${date}`,
    telecharger: 'Télécharger la copie',
    telechargee: (email: string) => `Copie téléchargée. Envoie-la à ${email}.`,
    telechargeeSansEmail: 'Copie téléchargée.',
    erreurCopie: "La copie n'a pas pu être préparée.",
    marquerTraitee: 'Marquer traitée',
    rouvrir: 'Rouvrir',
    traiteeFait: 'Demande traitée.',
    rouverte: 'Demande rouverte.',
    // Read by the person in the file they receive, at the top.
    copie: {
      audio:
        "Aucun enregistrement n'est joint. Chaque prise est effacée dès qu'elle est mesurée, seuls les résultats sont conservés.",
      autresPersonnes:
        "Rien qui appartienne à quelqu'un d'autre n'est joint. Un duel donne les deux passages sans le compte de l'autre, et les votes émis sont donnés sans dire pour quelle voix.",
    },
  },

  // La Ville (2026-11-01): Rebecca writes the city's scenes by voice, and keeps its places and
  // characters. The names of the mechanics are hers to read, never the code's.
  ville: {
    sansParler: 'Sans parler',
    personne: 'la personne',
    duree: (secondes: number) =>
      secondes < 60
        ? `${secondes} s`
        : secondes % 60 === 0
          ? `${secondes / 60} min`
          : `${Math.floor(secondes / 60)} min ${secondes % 60}`,
    cite: (texte: string) => `« ${texte} »`,
    liste: (elements: readonly string[]) => elements.join(', '),
    tirage: (options: readonly string[]) => options.join(' · '),
    mecaniques: {
      plaider: 'La plaidoirie',
      repondre: 'Les questions',
      tenir: 'Tenir la foule',
      dialoguer: 'La conversation',
      dire: 'Le texte à dire',
      improviser: "L'improvisation",
      raconter: "L'histoire",
      debattre: 'Le débat',
      echauffer: "L'échauffement",
      choisir: 'Le choix',
      juger: 'Le jugement',
      ordonner: "L'ordre du discours",
      reperer: 'Les mots béquilles',
      observer: "L'observation",
      couper: "Va à l'essentiel",
      reflexe: 'Du tac au tac',
      ecouter_ton: 'Le ton juste',
      lire_salle: 'Lis la salle',
      pauses: 'Place les pauses',
      memoire: 'Sans notes',
      tri: 'Trie les idées',
    },
    etape: (n: number, nom: string) => `Étape ${n} · ${nom}`,
    horsLigne: 'Hors ligne',
    erreurs: {
      requis: 'Ce champ est obligatoire.',
      long: (max: number) => `${max} caractères au plus.`,
      tiret: 'Remplace le tiret long par une virgule ou un point.',
      entier: 'Saisis un nombre entier.',
      victoires: 'Une victoire au moins.',
      carriere: 'Choisis une carrière.',
    },
    enLigneLe: (date: string) => `En ligne le ${date}`,
    // Dictation in the dialog of a place or a character, worded as on the other pages.
    fiche: {
      ouvrir: 'Dicter une modification',
      fermer: 'Modifier moi-même',
      intro: 'Dis ce qui change. Le reste est gardé.',
    },
    lieuActivite: (lieu: string, activite: string) => `${lieu} · ${activite}`,

    // What each step holds, as Rebecca reads it in a draft.
    champs: {
      titre: 'Titre',
      accroche: 'Accroche',
      situation: 'Situation',
      enScene: 'En scène',
      lieu: 'Lieu',
      activite: 'Jeu',
      consigne: 'Consigne',
      conseil: 'Pour la prochaine fois',
      cache: 'Jamais montré à la personne',
      juge: 'Juge',
      duree: 'Durée',
      pieces: 'Les pièces',
      poids: {
        decisive: 'Décisive',
        utile: 'Utile',
        faible: 'Faible',
        adverse: "De l'autre partie",
      },
      objection: 'Objection',
      objectionPar: (nom: string, secondes: number) => `${nom}, après ${secondes} s`,
      reponduAvec: (pieces: string) => `Se réfute avec : ${pieces}`,
      siGagnee: 'Si elle gagne',
      siPerdue: 'Si elle perd',
      questionsDe: 'Questions de',
      questions: 'Les questions',
      question: (n: number) => `Question ${n}`,
      conseilDe: (conseil: string) => `Si elle la rate : ${conseil}`,
      attendu: 'Une bonne réponse contient',
      pourGagner: 'Pour gagner',
      bonnesReponses: (min: number, total: number) =>
        total === 1 ? 'Une bonne réponse.' : `${min} bonnes réponses sur ${total}.`,
      sujet: 'Sujet',
      foule: (part: number) =>
        `Garder ${new Intl.NumberFormat('fr-FR', { style: 'percent' }).format(part)} de la foule.`,
      motsImposes: 'Mots à placer',
      avec: 'Avec',
      objectif: 'Objectif',
      ouverture: 'Première réplique',
      coulisses: 'Ce que le personnage veut, et ce qui le fait céder',
      reussite: 'Objectif atteint quand',
      tours: (n: number) => `${n} échanges au plus`,
      texte: 'Le texte',
      dureeCible: (secondes: number) => `En ${secondes} s environ`,
      sujets: 'Sujets tirés au sort',
      preparation: (preparation: number, parole: string) =>
        `${preparation} s de préparation, puis ${parole}`,
      structure: 'Avec un plan annoncé',
      interdits: 'Mots interdits',
      cartes: 'Cartes tirées au sort',
      pauseFinale: 'Une pause avant la dernière phrase',
      these: 'Thèse',
      camp: { pour: 'La personne est pour.', contre: 'La personne est contre.' },
      adversaire: 'Adversaire',
      toursDebat: (tours: number, secondes: number) => `${tours} tours de ${secondes} s`,
      exercices: {
        virelangue: (texte: string) => `Virelangue : « ${texte} »`,
        souffle: (secondes: number) => `Souffle tenu ${secondes} s`,
        volume: 'Paliers de volume',
        sirene: 'Sirène',
      },
      aChoisir: (n: number) => (n === 1 ? 'Une option à choisir' : `${n} options à choisir`),
      juste: 'Juste',
      bonsChoix: (min: number) => (min === 1 ? 'Un bon choix.' : `${min} bons choix.`),
      plaidoiries: 'Plaidoiries',
      neTientPas: 'Ne tient pas',
      morceaux: 'Les morceaux, dans le bon ordre',
      erreurs: (n: number) =>
        n === 0 ? 'Sans erreur.' : n === 1 ? 'Une erreur au plus.' : `${n} erreurs au plus.`,
      voix: 'Voix',
      cibles: 'À attraper',
      attrapes: (n: number) => (n === 1 ? 'Un mot attrapé.' : `${n} mots attrapés.`),
      regarder: (secondes: number) => `${secondes} s pour regarder`,
      details: "Ce qu'il y a à voir",
      autreDecor: 'Dans un autre décor',
      passage: (n: number) => `Passage ${n}`,
      pourquoi: 'Pourquoi',
      carte: (n: number) => `Carte ${n}`,
      parCarte: (secondes: number) => `${secondes} s par carte`,
      bonne: 'Bonne réponse',
      mauvaise: 'Mauvaise réponse',
      manche: (n: number) => `Manche ${n}`,
      ditePar: (nom: string) => `Dite par ${nom}`,
      tons: 'Les tons',
      /** The register the spoken take is held to, beside each version's direction. */
      registres: { vif: 'Voix vive', pose: 'Voix posée', plat: 'Voix plate' },
      public: 'Le public',
      personneN: (n: number) => `Personne ${n}`,
      visages: {
        neutre: 'Visage neutre',
        joie: 'Sourire',
        doute: 'Air sceptique',
        ennui: 'Air ennuyé',
        colere: 'Air fâché',
      },
      gestes: {
        aucun: null,
        main_levee: 'main levée',
        detourne: 'regard ailleurs',
        tete_baissee: 'tête baissée',
        bras_croises: 'bras croisés',
      },
      attitude: (visage: string, geste: string | null) => (geste ? `${visage}, ${geste}` : visage),
      auditeur: (qui: string, attitude: string) => `${qui} · ${attitude}`,
      aReperer: 'À repérer',
      ensuite: 'Ensuite',
      pause: 'Pause',
      tolerance: (n: number) =>
        n === 0
          ? 'Une pause compte au mot près.'
          : n === 1
            ? 'Une pause compte à un mot près.'
            : `Une pause compte à ${n} mots près.`,
      plan: 'Le plan',
      lirePlan: (secondes: number) => `${secondes} s pour lire le plan`,
      leurres: 'Les leurres',
    },

    longueurs: {
      titre: 'Titre',
      accroche: 'Accroche',
      situation: 'Situation',
      consigne: 'Consigne',
      piece: 'Titre de pièce',
      fait: 'Fait',
      explication: 'Explication',
      replique: 'Réplique',
      question: 'Question',
      attendu: 'Élément attendu',
      objectif: 'Objectif',
      coulisses: 'Coulisses',
      reussite: 'Objectif atteint quand',
      conseil: 'Pour la prochaine fois',
      texte: 'Texte à dire',
      segment: 'Morceau de passage',
      pourquoi: 'Pourquoi couper ce morceau',
      situation_carte: 'Situation de carte',
      reponse_carte: 'Réponse de carte',
      point: 'Point du plan',
      element: 'Idée à trier',
    },
    depassement: (libelle: string, longueur: number, max: number) =>
      `${libelle}\u00a0: ${longueur} caractères, ${max} au plus.`,
    champEtape: (etape: number, libelle: string) => `Étape ${etape} · ${libelle}`,

    apercu: {
      titre: 'Aperçu du décor',
      portrait: (nom: string) => `Portrait de ${nom}`,
      chargement: 'Chargement du décor',
      erreur: "Le décor n'a pas pu s'afficher.",
    },

    creer: {
      titre: 'Créer une scène',
      intro:
        "Décris la scène comme tu la raconterais à une collègue : où elle se passe, qui la personne a en face d'elle, ce qu'elle doit obtenir.",
      exemple:
        "Au marché, la personne marchande un vélo d'occasion avec Mamadou. Il cède si elle lui parle de l'entretien.",
      activite: 'Jeu',
      activiteLibre: "D'après ce que tu dis",
      proposer: 'Préparer la scène',
      attente: "Jusqu'à deux minutes d'attente.",
      erreurPreparation: "La scène n'a pas pu être préparée. Réessaie dans un instant.",
      erreurMiseAJour: "La scène n'a pas pu être mise à jour. Réessaie dans un instant.",
      erreurChargement: 'Impossible de charger la ville.',
      aRaccourcir: 'À raccourcir',
      aVerifier: 'À vérifier',
      aPreciser: 'À préciser',
      repondre: "Réponds aux questions, ou dis ce qu'il faut changer",
      changer: 'Quelque chose à changer ?',
      reponseExemple: "Rends l'adversaire plus coriace, et raccourcis la situation.",
      mettreAJour: 'Mettre à jour la scène',
      incompris: 'Pas utilisé pour cette scène',
      publier: 'Publier la scène',
      erreurPublication: "La scène n'a pas pu être publiée.",
      publiee: (titre: string) => `« ${titre} » est en ligne.`,
      autre: 'Créer une autre scène',
      voirScene: 'Voir la scène',
      abandon: {
        titre: 'Recommencer ?',
        message: 'La scène en cours sera effacée.',
        garder: 'Garder la scène',
      },
    },

    scenes: {
      titre: 'Les scènes',
      intro: 'Tes changements arrivent tout de suite sur les téléphones.',
      creer: 'Créer une scène',
      lieu: 'Lieu',
      tousLieux: 'Tous les lieux',
      activite: 'Jeu',
      toutesActivites: 'Tous les jeux',
      etat: 'État',
      tousEtats: 'Tous les états',
      rechercher: 'Chercher un titre',
      nombre: (n: number, aRelire: number) => {
        const scenes = n <= 1 ? `${n} scène` : `${n} scènes`
        if (aRelire === 0) return scenes
        return aRelire === n ? `${scenes} à relire` : `${scenes}, dont ${aRelire} à relire`
      },
      nombreLieu: (n: number) => (n <= 1 ? `${n} scène` : `${n} scènes`),
      etats: {
        provisoire: 'À relire',
        validee: 'Validée',
        rebecca: 'Écrite par toi',
        generateur: 'Affaire du jour',
      },
      filtreEtats: {
        provisoire: 'À relire',
        validee: 'Validées',
        rebecca: 'Écrites par toi',
        generateur: 'Affaires du jour',
      },
      sansLieu: 'Sans lieu',
      sansActivite: 'Sans jeu',
      vide: 'Aucune scène pour le moment.',
      erreurChargement: 'Impossible de charger les scènes.',
      introuvable: "Cette scène n'existe plus.",
      retour: 'Retour aux scènes',
      basculer: (titre: string) => `Mettre « ${titre} » en ligne ou hors ligne`,
      enLigne: 'Scène en ligne.',
      horsLigneFait: 'Scène hors ligne.',
      modifier: 'Modifier',
      modifierTextes: 'Modifier les textes',
      appliquer: 'Appliquer',
      valider: 'Valider la scène',
      validee: 'Scène validée.',
      quitter: {
        titre: 'Quitter sans enregistrer ?',
        message: 'Tes changements sur cette scène seront perdus.',
        confirmer: 'Quitter',
        rester: 'Rester',
      },
      conseilQuestion: (n: number) => `Si elle rate la question ${n}`,
      explicationPassage: (n: number) => `Pourquoi couper, passage ${n}`,
      pourquoiMorceau: (n: number, k: number) => `Morceau en trop ${k}, passage ${n}`,
      situationCarte: (n: number) => `Situation, carte ${n}`,
      pourquoiCarte: (n: number) => `Pourquoi, carte ${n}`,
      questionManche: (n: number) => `Question, manche ${n}`,
      explicationVersion: (n: number, k: number) => `Pourquoi, manche ${n}, ton ${k}`,
      explicationManche: (n: number) => `Explication, manche ${n}`,
      explicationElement: (n: number) => `Pourquoi, idée ${n}`,
      enregistre: 'Scène enregistrée.',
      erreur: "La scène n'a pas pu être enregistrée. Réessaie dans un instant.",
      invalide: "La scène ne passe pas les vérifications. Rien n'a été changé.",
    },

    jeux: {
      titre: 'Les jeux',
      nouveau: 'Nouveau jeu',
      rechercher: 'Chercher un jeu',
      nombre: (n: number) => (n <= 1 ? `${n} jeu` : `${n} jeux`),
      nombreLieu: (n: number) => (n === 0 ? 'Aucun jeu' : n === 1 ? '1 jeu' : `${n} jeux`),
      scenes: (n: number) => (n === 0 ? 'Aucune scène' : n === 1 ? '1 scène' : `${n} scènes`),
      vide: 'Aucun jeu pour le moment.',
      videLieu: 'Aucun jeu dans ce lieu.',
      nouveauIci: 'Créer un jeu ici',
      erreurChargement: 'Impossible de charger les jeux.',
      sansLieu: 'Sans lieu',
      modifier: 'Modifier',
      creerScene: 'Créer une scène',
      modifierTitre: 'Modifier le jeu',
      champs: {
        lieu: 'Lieu',
        choisirLieu: 'Choisis un lieu',
        lieuHorsLigne: (nom: string) => `${nom} · hors ligne`,
        mecanique: 'Type de jeu',
        choisirMecanique: 'Choisis un type',
        aVoixHaute: 'À voix haute',
        mecaniqueFixe: (n: number) =>
          n === 1
            ? 'Le jeu a déjà une scène, son lieu et son type ne changent plus.'
            : `Le jeu a déjà ${n} scènes, son lieu et son type ne changent plus.`,
        titre: 'Titre',
        description: 'Description',
        competences: 'Compétences travaillées',
        ordre: 'Position',
        actif: 'En ligne',
        actifAide: 'Hors ligne, le jeu disparaît de la ville.',
      },
      erreurs: {
        lieu: 'Choisis un lieu.',
        mecanique: 'Choisis un type de jeu.',
        competences: 'Coche une compétence au moins.',
      },
      dictee: {
        ouvrir: 'Dicter le jeu',
        fermer: 'Remplir moi-même',
        intro:
          "Décris le jeu comme tu l'expliquerais à une collègue : où il se joue, ce que la personne y fait, ce qu'il fait travailler.",
        exemple: "Un jeu au marché où on négocie le prix d'un tapis.",
        exempleModifier: "Dis plutôt qu'on y négocie, et ajoute la compétence Débit.",
        proposer: 'Préparer le jeu',
        mettreAJour: 'Mettre à jour le jeu',
        erreur: "Le jeu n'a pas pu être préparé. Réessaie dans un instant.",
        incompris: 'Pas utilisé pour ce jeu',
      },
      creer: 'Créer le jeu',
      cree: (titre: string) => `« ${titre} » est créé.`,
      creeSuite: 'Il apparaîtra dans la ville avec sa première scène.',
      premiereScene: 'Créer sa première scène',
      enregistre: 'Jeu enregistré.',
      erreur: "Le jeu n'a pas pu être enregistré. Réessaie dans un instant.",
      erreurCreation: "Le jeu n'a pas pu être créé. Réessaie dans un instant.",
    },

    lieux: {
      titre: 'Les lieux',
      vide: 'Aucun lieu pour le moment.',
      erreurChargement: 'Impossible de charger les lieux.',
      modifier: 'Modifier',
      modifierTitre: 'Modifier le lieu',
      ouvertures: {
        toujours: 'Ouvert dès le départ',
        victoires: (n: number) => (n === 1 ? 'Après une victoire' : `Après ${n} victoires`),
        rang: (rang: number, carriere: string) => `Au rang ${rang} de la carrière ${carriere}`,
        porte: (reponse: string) => `dès l'accueil pour « ${reponse} »`,
      },
      champs: {
        nom: 'Nom',
        description: 'Description',
        ouverture: 'Ouverture',
        ouvertureAccueil: (reponse: string) =>
          `Ouvert dès le départ pour qui a répondu « ${reponse} » à l'accueil.`,
        porte: "Ouvert dès l'accueil",
        genres: {
          toujours: 'Dès le départ',
          victoires: 'Après un nombre de victoires',
          rang: "À un rang d'une carrière",
        },
        victoires: 'Victoires',
        victoiresAide: 'Scènes gagnées, partout dans la ville.',
        carriere: 'Carrière',
        choisirCarriere: 'Choisis une carrière',
        rang: 'Rang',
        rangValeur: (rang: number, titres: string) => `${rang} · ${titres}`,
        ordre: 'Position',
        actif: 'En ligne',
        actifAide: 'Hors ligne, le lieu disparaît de la carte.',
      },
      dictee: {
        exemple: "Ouvre-le après trois victoires, et dis plutôt qu'on y marchande.",
        proposer: 'Mettre à jour le lieu',
        erreur: "Le lieu n'a pas pu être mis à jour. Réessaie dans un instant.",
        incompris: 'Pas utilisé pour ce lieu',
      },
      enregistre: 'Lieu enregistré.',
      erreur: "Le lieu n'a pas pu être enregistré. Réessaie dans un instant.",
    },

    personnages: {
      titre: 'Les personnages',
      rechercher: 'Chercher un personnage',
      nombre: (n: number) => (n <= 1 ? `${n} personnage` : `${n} personnages`),
      vide: 'Aucun personnage pour le moment.',
      erreurChargement: 'Impossible de charger les personnages.',
      modifier: 'Modifier',
      modifierTitre: 'Modifier le personnage',
      champs: {
        nom: 'Nom',
        role: 'Rôle',
        roleAide: 'Qui il est dans la ville, en une ligne.',
        caractere: 'Caractère',
        caractereAide: 'Ses répliques suivent ce portrait dans les conversations et les débats.',
        voix: 'Voix',
      },
      dictee: {
        exemple: 'Rends-le plus bourru. Il ne cède que si on parle de ses fruits.',
        proposer: 'Mettre à jour le personnage',
        erreur: "Le personnage n'a pas pu être mis à jour. Réessaie dans un instant.",
        incompris: 'Pas utilisé pour ce personnage',
      },
      ecoute: {
        ecouter: 'Écouter',
        arreter: 'Arrêter',
        erreur: "La voix n'a pas pu être jouée. Réessaie dans un instant.",
        // What the character says when she listens to a voice: a line in their mouth.
        echantillon: (nom: string, role: string) =>
          `Bonjour. Je suis ${nom}, ${role.charAt(0).toLocaleLowerCase('fr-FR')}${role.slice(1)}.`,
      },
      enregistre: 'Personnage enregistré.',
      erreur: "Le personnage n'a pas pu être enregistré. Réessaie dans un instant.",
    },
  },
} as const
