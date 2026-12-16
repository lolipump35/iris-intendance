import type { StihlCare } from "./stihl-tools";

const batteryNote =
  "Les températures, le degré IP et les temps de charge exacts sont ceux de la notice du numéro de série et de la plaque signalétique. Les pages STIHL et la notice AP générale ne remplacent pas ce document.";

export const stihlCareBySlug: Record<string, StihlCare> = {
  "stihl-bga-110": {
    steps: [
      {
        title: "Avant utilisation",
        items: [
          "Batterie retirée pour tout contrôle. Grille d’aspiration libre, tube et poignée bien fixés.",
          "La notice des souffleurs AP (chapitre batterie, ex. BGA 86) demande une batterie sèche, stockée à l’intérieur, et une charge de 40 à 60 % si elle a été remisée.",
        ],
      },
      {
        title: "Après le chantier",
        items: [
          "Arrêter, retirer la batterie. Brosser délicatement la grille d’aspiration si elle est sale.",
          "Plastiques : chiffon légèrement humide, sans détergent ni solvant. Pas de nettoyeur haute pression, pas de jet d’eau.",
          "Logement et glissières de batterie : brosse souple ou chiffon doux et sec.",
        ],
      },
      {
        title: "Périodique",
        items: [
          "La notice BGA 86 ne fixe pas d’heure d’atelier pour le souffleur lui-même. Contrôle visuel à chaque prise en main.",
          "Réparation : revendeur STIHL. Ne pas ouvrir le carter moteur.",
        ],
      },
    ],
    dos: [
      "Garder la prise d’air dégagée pendant le travail.",
      "Faire sécher la machine si elle a pris l’humidité avant de la ranger.",
      "Ranger la batterie à part, voir la fiche Batteries AP.",
    ],
    donts: [
      "Ne pas laver le souffleur ni la batterie au haute pression.",
      "Ne pas souffler braises, cendres chaudes ou poussières toxiques.",
      "Ne pas boucher la grille arrière avec un vêtement, une écharpe ou un sac.",
    ],
    cadence: [
      { when: "Chaque fin de chantier", what: "Batterie sortie, grille brossée, chiffon humide sur les plastiques." },
      { when: "Dès que la grille s’encrasse", what: "Brosse souple, batterie retirée." },
      { when: "Hivernage", what: "Local sec. Batterie à 40–60 % si le remisage dure. Température de stockage : voir la fiche Batteries AP." },
      { when: "Panne ou voyant", what: "Revendeur agréé. Ne pas improviser un démontage." },
    ],
    notes: [
      "Le détail « IPX4 » déjà noté sur cette fiche vient du parc Iris : le confirmer sur la plaque du BGA 110, la notice BGA 86 citée ici ne suffit pas à l’attribuer à ce modèle.",
      batteryNote,
    ],
  },
  "stihl-fsa-120": {
    steps: [
      {
        title: "Avant utilisation",
        items: [
          "Retirer la batterie pour monter ou contrôler l’outil de coupe et le capot. Gants résistants : les arêtes coupent.",
          "La notice FSA 120.0 R demande de suivre l’entretien de l’outil de coupe décrit sur son propre manuel ou son emballage.",
          "Ne pas toucher le carter d’engrenage s’il est encore chaud.",
        ],
      },
      {
        title: "Après le chantier",
        items: [
          "Couper, retirer la batterie. Laisser sécher la machine si elle est mouillée, et la batterie si elle est humide (séchage batterie : fiche Batteries AP).",
          "Corps : chiffon humide. Ouïes : pinceau. Logement de batterie et contacts : chiffon humide, puis pinceau ou brosse souple.",
          "Capot et outil de coupe : chiffon humide ou brosse souple. Outil métallique : poser la protection de transport.",
        ],
      },
      {
        title: "Périodique",
        items: [
          "Notice FSA 120.0 R (0458-029-0101-A) : faire contrôler la machine par un revendeur STIHL tous les 12 mois. L’intervalle dépend des conditions de travail.",
          "Une autre édition de notice (marché US) montre un contrôle visuel de l’outil de coupe avant, après, et toutes les 50 h. Si votre PDF n’a pas ce tableau, ne pas l’imposer : suivre le chapitre de votre édition.",
        ],
      },
    ],
    dos: [
      "Nettoyer capot, tête et batterie seulement batterie retirée.",
      "Une batterie marquée IPX5 peut, si elle est très sale, être rincée brièvement à l’eau claire sans détergent, puis entièrement égouttée et séchée. STIHL précise que ce n’est pas un lavage habituel.",
    ],
    donts: [
      "Pas de jet d’eau, de produits agressifs ni d’objets pointus sur le carter, le capot, l’outil ou la batterie.",
      "Ne pas réparer soi-même la machine, le capot ou la batterie.",
      "Pas de fil ou de câble métallique dans la tête. Pas d’intervention près de la tête batterie en place.",
    ],
    cadence: [
      { when: "Chaque fin de chantier", what: "Batterie retirée, séchage si besoin, chiffon et pinceau, protection de transport si outil métallique." },
      { when: "Tous les 12 mois", what: "Contrôle revendeur, notice FSA 120.0 R récente." },
      { when: "Outil de coupe usé", what: "Remplacement ou affûtage selon la notice de cet outil, pas selon une habitude d’atelier." },
    ],
    notes: [
      "La fiche du parc s’appelle FSA 120 (guidon). Les gestes ci-dessus viennent de la notice FSA 120.0 R. Vérifier que le numéro de série correspond à cette génération avant d’appliquer le délai de 12 mois.",
    ],
  },
  "stihl-hla-86": {
    steps: [
      {
        title: "Avant utilisation",
        items: [
          "Batterie retirée. Gants de travail épais. Lames propres et affûtées. Écrous, vis et boulons resserrés après chaque usage (notice HLA 66 / 86).",
          "Contrôler l’absence de corps étrangers dans les glissières.",
        ],
      },
      {
        title: "Après le chantier",
        items: [
          "Couper et retirer la batterie. Plastiques : chiffon légèrement humide, sans détergent ni solvant.",
          "Glissières : brosse souple. Lames : solvant à résine STIHL des deux côtés, puis remettre la batterie et faire tourner quelques secondes (une édition de notice dit 5 secondes) pour répartir le produit. Pas d’eau ni de haute pression sur les lames.",
          "Batterie : logement et guides à la brosse souple ou au chiffon doux et sec.",
        ],
      },
      {
        title: "Périodique",
        items: [
          "Affûtage des lames. STIHL recommande le revendeur ; un tiers-point plat est évoqué seulement si la notice de votre édition l’autorise.",
          "Graissage du renvoi d’angle : toutes les 50 heures, par un revendeur agréé.",
          "Lames usées ou abîmées, et étiquettes de sécurité manquantes : remplacement chez le revendeur.",
        ],
      },
    ],
    dos: [
      "Toujours retirer la batterie avant d’incliner le lamier, de débourrer ou de transporter.",
      "Remettre le fourreau dès que les lames ne travaillent plus.",
    ],
    donts: [
      "Pas de nettoyeur haute pression ni de jet d’eau sur la perche ou les lames.",
      "Pas d’échelle. Pas de travail à moins de 15 m d’une ligne électrique : cette distance est déjà sur la fiche d’interdiction du parc ; la confirmer dans la notice du numéro de série.",
      "Ne pas affûter une lame tordue ou fissurée : la faire remplacer.",
    ],
    cadence: [
      { when: "Après chaque usage", what: "Resserrer la boulonnerie, solvant à résine sur les lames, fourreau." },
      { when: "Toutes les 50 h", what: "Graissage du renvoi chez le revendeur STIHL." },
      { when: "Dès qu’une dent est matte ou abîmée", what: "Affûtage ou remplacement, gants épais, batterie retirée." },
    ],
    notes: [
      "Sources : notices HLA 66 / 86, notamment 0458-185-8621-B et 0458-185-9821-B. Le délai de 5 secondes et le tiers-point n’apparaissent pas dans toutes les éditions.",
    ],
  },
  "stihl-rma-443-pv": {
    steps: [
      {
        title: "Avant utilisation",
        items: [
          "Machine propre et sèche, commandes non modifiées, lame fixée, non déformée, affûtée, sans bavure et équilibrée. Les cotes minimales et l’angle d’affûtage sont au chapitre spécifications de la notice : ne pas les inventer.",
          "Clé d’activation et batterie retirées avant tout basculement ou travail sous le carter.",
        ],
      },
      {
        title: "Après le chantier",
        items: [
          "Couper, retirer la clé puis la batterie. Hauteur de coupe au plus haut, bac déposé, guidon en position basse, puis basculer par la poignée de transport en maintenant le levier prévu.",
          "Corps : chiffon humide. Canal d’éjection : brosse souple ou chiffon humide. Ouïes et contacts : pinceau. Zone de lame : bâton, brosse souple ou chiffon humide. Gants.",
          "Batterie : chiffon humide. Pas de haute pression ni de jet d’eau sur la tondeuse.",
        ],
      },
      {
        title: "Périodique",
        items: [
          "Lame : dépose seulement clé et batterie retirées, lame bloquée avec une cale en bois. La notice RMA 443.2 demande de jeter la vis et la rondelle et d’en mettre des neuves au remontage. Vérifier que votre édition (443.2 ou 443.3) dit la même chose.",
          "Équilibrage et réparation : revendeur. Ne pas réparer soi-même le carter ni la batterie.",
        ],
      },
    ],
    dos: [
      "Attendre que la lame ait refroidi avant de l’affûter. Gants.",
      "Ranger clé et batterie hors de la machine, hors de portée des enfants.",
    ],
    donts: [
      "Pas de produits abrasifs, d’objets tranchants ni de jet d’eau pour laver la tondeuse.",
      "Ne pas tondre au-delà de la pente indiquée sur la fiche (25° / 46,6 % sur la notice déjà citée par le parc) sans relire le chapitre de votre PDF.",
      "Ne pas approcher les mains du canal d’éjection ou de la lame tant que la batterie et la clé sont en place.",
    ],
    cadence: [
      { when: "Chaque fin de tonte", what: "Clé et batterie retirées, dessous et lame dégagés, bac vidé." },
      { when: "Lame émoussée ou voilée", what: "Affûtage selon les cotes de la notice, ou remplacement. Équilibrage chez le revendeur." },
      { when: "Hivernage", what: "Machine sèche, à l’abri. Batterie à part, 40–60 %." },
    ],
    notes: [
      "Sources croisées : notices RMA 443.2 PV (0478-131-9948-D) et RMA 443.3 PV (0478-131-9670-B). Le parc peut avoir l’une ou l’autre : l’épaisseur mini de lame et le couple de la vis sont dans le chapitre 21 de la notice papier, pas ici.",
    ],
  },
  "stihl-re-150-plus": {
    steps: [
      {
        title: "Avant utilisation",
        items: [
          "Arrivée d’eau en place avant de lancer la pompe. Tamis d’arrivée présent. Filtre à eau si l’eau vient d’une cuve, d’une citerne ou est sableuse.",
          "Flexible et raccords clipsés. Ne pas démarrer lance ouverte vers une personne ou une prise.",
        ],
      },
      {
        title: "Après le chantier",
        items: [
          "Si un détergent a été utilisé : vider le bac selon la notice du produit, rincer le bac à l’eau claire, puis rincer la machine à l’eau claire environ 30 secondes (buse éventail vers « − », doseur à 0 %).",
          "Débrancher la prise. Machine, flexible, pistolet et accessoires : chiffon humide. Raccords aussi. Ouïes : pinceau.",
          "Buse et lance : rinçage à l’eau courante, séchage au chiffon. Buse bouchée : aiguille de nettoyage.",
        ],
      },
      {
        title: "Périodique",
        items: [
          "Une fois par mois : nettoyer le tamis d’arrivée d’eau (déposer le raccord, rincer le tamis, remonter à la main). La notice précise que l’intervalle dépend des conditions.",
          "Filtre à eau, s’il est monté : le démonter, rincer joints, bouchon, cartouche et corps, graisser les joints avec une graisse pour robinetterie, remonter.",
          "Aucune réparation du RE par l’utilisateur. Pièce abîmée : revendeur.",
        ],
      },
    ],
    dos: [
      "Purger la pression à la gâchette après l’arrêt, avant de débrancher le flexible.",
      "Protéger la pompe du gel : la notice de votre édition décrit la vidange. Ne pas la laisser dehors pleine d’eau par temps de gel sans avoir lu ce chapitre.",
    ],
    donts: [
      "Ne jamais faire tourner la pompe sans eau.",
      "Pas de buse rotative sur bois tendre, peinture ou joints fragiles : le jet concentré creuse.",
      "Ne pas rouler sur le flexible ni le débrancher encore sous pression.",
    ],
    cadence: [
      { when: "Chaque fin de chantier", what: "Rinçage 30 s si détergent, chiffon, buse rincée, pression purgée, prise retirée." },
      { when: "Chaque mois", what: "Tamis d’arrivée d’eau. Plus souvent si l’eau est sale : la notice lie l’intervalle aux conditions." },
      { when: "Avant l’hiver", what: "Vidange antigel selon le chapitre stockage de la notice RE 150 PLUS du numéro de série." },
    ],
    notes: [
      "Sources : notices RE 150 PLUS / 170 PLUS, 0458-663-9621-B (français) et 0458-663-0101-A. Le RE 150 PLUS du parc et le RE 150.0 PLUS ne sont pas forcément la même génération.",
    ],
  },
  "stihl-ap": {
    steps: [
      {
        title: "Avant utilisation",
        items: [
          "Lire les LED (bouton, environ 5 secondes). LED verte qui clignote : charger.",
          "Chargeur AL compatible, local sec, de préférence entre 5 °C et 40 °C. Ne pas charger sous −20 °C ni au-dessus de 50 °C.",
          "Pas de première charge « spéciale » dans la notice AP consultée. Ne pas imposer 80–100 % au premier cycle si la notice du numéro de série ne le dit pas.",
        ],
      },
      {
        title: "Sur le chantier",
        items: [
          "Utilisation conseillée de −10 °C à +40 °C. Interdit sous −20 °C et au-dessus de +50 °C.",
          "Rotation : la notice d’outil AP demande de ne pas laisser dormir les batteries de rechange. Alterner AP 200 et AP 300 pour limiter la chaleur est une organisation de chantier, pas une règle de modèle publiée.",
          "Batterie mouillée : séchage au moins 48 h, 15 à 50 °C, humidité sous 70 %, avant charge ou stockage.",
        ],
      },
      {
        title: "Stockage",
        items: [
          "Propre, sèche, à part de l’outil, local fermé, hors de portée des enfants.",
          "40 à 60 % (2 LED vertes). STIHL indique qu’à ce niveau le vieillissement et l’autodécharge restent bas, et qu’un stockage jusqu’à deux ans est envisageable. Recharger juste avant la reprise.",
          "Durée de vie maximale citée vers 10–20 °C (environ 20 °C sur la page technologie STIHL). Plage de stockage recommandée −20 °C à +50 °C. Ne pas stocker sous −20 °C ni au-dessus de +70 °C.",
        ],
      },
    ],
    dos: [
      "Laisser le BMS gérer la mise en veille : il coupe la décharge si la tension des cellules tombe trop bas. L’autodécharge annoncée par STIHL est de l’ordre de 1 à 3 % par an.",
      "Charger une batterie vide avant de la remiser, puis l’amener vers 2 LED si le stockage doit durer.",
    ],
    donts: [
      "Pas de stockage prolongé à 4 LED ni à 0 LED.",
      "Pas de chargeur laissé branché avec une batterie dedans pour l’hiver. Si elle reste enclenchée, fiche retirée et charge 40–60 %.",
      "Pas d’ouverture, pas de court-circuit des contacts, pas de jet haute pression. Rinçage à l’eau claire : seulement si la plaque indique IPX5, et seulement en dépannage, pas en routine.",
    ],
    cadence: [
      { when: "Chaque jour", what: "Lecture des LED, batterie sortie de l’outil le soir." },
      { when: "Plus d’un mois sans usage", what: "Ramener à 40–60 %." },
      { when: "Voyant ou erreur", what: "Notice du numéro de série, puis revendeur. Ne pas forcer une charge si la LED du chargeur reste rouge." },
    ],
    notes: [
      batteryNote,
      "Sources : notice batterie AP (SI-001, éditions 2017/2024), notice AL 301/501, pages STIHL « stockage batterie lithium » et « connaissances de base ». L’AP 300.0 P annonce un autre chargeur rapide (AL 1802 MO) pour le temps « 80 % en 9 min » : ne pas attribuer ce temps à l’AL 501.",
    ],
  },
  "stihl-al-501": {
    steps: [
      {
        title: "Avant utilisation",
        items: [
          "Intérieur sec seulement. Chargeur propre, ouïes libres, câble sans blessure, pas couvert.",
          "Prise avec terre et différentiel 30 mA / 30 ms, comme l’écrit la notice.",
        ],
      },
      {
        title: "Pendant la charge",
        items: [
          "Démarrage automatique à l’insertion, arrêt automatique batterie pleine. Le ventilateur peut cycler : c’est décrit dans la notice, ce n’est pas une panne.",
          "Ne pas couvrir. Température de charge conseillée 5 à 40 °C. Interdit sous −20 °C et au-dessus de 50 °C.",
        ],
      },
      {
        title: "Après et entretien",
        items: [
          "Débrancher avant de nettoyer. Chiffon humide, ouïes au pinceau, contacts à la brosse souple.",
          "Câble enroulé et fixé. Local fermé, sec, hors de portée des enfants. Laisser refroidir si le boîtier est chaud.",
          "Pour un stockage de la batterie dans le chargeur : fiche secteur retirée et batterie à 40–60 %. La retirer une fois pleine, en rotation de chantier, n’est pas interdit par la notice.",
        ],
      },
    ],
    dos: [
      "Surveiller que les ouïes restent ouvertes pendant une charge rapide.",
      "LED rouge clignotante : sortir la batterie, nettoyer les contacts, réessayer une fois.",
    ],
    donts: [
      "Pas de pluie, pas de surface combustible, pas de cache posé dessus.",
      "Pas de jet d’eau ni de détergent agressif.",
      "Ne pas ouvrir, ne pas porter l’appareil par le câble.",
    ],
    cadence: [
      { when: "Chaque charge", what: "Ouïes et câble contrôlés, chargeur découvert." },
      { when: "Contacts douteux ou LED rouge", what: "Nettoyage des contacts, puis revendeur si la charge ne reprend pas." },
      { when: "Rangement", what: "Débranché, sec, câble enroulé." },
    ],
    notes: [
      "Notice AL 301 / AL 501, 0458-010-9921-B, et fiche produit stihl.fr (230 V, 2,6 A, 570 W, 12 A, ventilateur). Les minutes de charge ne sont pas recopiées ici : elles varient avec la température et sont publiées sur stihl.com/charging-times.",
    ],
  },
  "stihl-ra-110": {
    steps: [
      {
        title: "Avant utilisation",
        items: [
          "Buse correspondant au RE. Pour un RE 150 ou 150 PLUS, la notice RA 90 / RA 110 indique la buse noire.",
          "p max et t max de l’accessoire non dépassés par la machine. Essai sur un coin peu visible.",
        ],
      },
      {
        title: "Pendant",
        items: [
          "Patins ou brosse au contact du sol. Avancer lentement. Graviers sous la cloche : inclinaison brève vers 45° pour les chasser.",
        ],
      },
      {
        title: "Après",
        items: [
          "RE arrêté, pression purgée à la gâchette, gâchette verrouillée, accessoire démonté.",
          "Corps au chiffon humide. Buses déposées, rincées, séchées. Orifice bouché : aiguille du nettoyeur STIHL. Porte-buses rincé et séché.",
          "Ranger sans écraser les brosses.",
        ],
      },
    ],
    dos: [
      "Choisir la buse du tableau avant de monter l’accessoire sur un autre RE du parc.",
      "Nettoyer les buses dès que le jet devient irrégulier.",
    ],
    donts: [
      "Ne pas passer la main sous la cloche pendant que l’eau tourne.",
      "Ne pas travailler l’accessoire décollé de la surface.",
      "Ne pas forcer une buse partiellement bouchée : l’orifice est très fin.",
    ],
    cadence: [
      { when: "Chaque fin de chantier", what: "Pression purgée, buses rincées et séchées, corps au chiffon." },
      { when: "Dès qu’une buse se bouche", what: "Aiguille de nettoyage, machine arrêtée." },
      { when: "Rangement", what: "Brosses non comprimées." },
    ],
    notes: [
      "Source : notice courte RA 90 / RA 110, 0457-367-0059-B (2024). Elle ne donne pas d’intervalle en heures. La pression maxi est marquée sur la pièce, pas dans cette fiche.",
    ],
  },
};
