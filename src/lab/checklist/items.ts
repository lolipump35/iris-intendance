export interface ChecklistField {
  id: string;
  label: string;
  placeholder?: string;
  secret?: boolean;
}

export interface ChecklistLink {
  href: string;
  label: string;
}

export interface ChecklistItem {
  id: string;
  label: string;
  detail?: string;
  /** `yesno` affiche Oui et Non à la place de la case. */
  kind?: "check" | "yesno";
  fields?: ChecklistField[];
  links?: ChecklistLink[];
  steps?: string[];
}

export interface ChecklistGroup {
  id: string;
  title: string;
  intro: string;
  items: ChecklistItem[];
}

function value(id: string, label: string, placeholder?: string, secret = false): ChecklistField {
  return { id, label, placeholder, secret };
}

function legal(prefix: string): ChecklistItem[] {
  return [
    {
      id: `${prefix}-siret`,
      label: "SIRET réel",
      detail: "Celui affiché aujourd’hui est fictif.",
      fields: [value(`${prefix}-siret-value`, "SIRET", "14 chiffres")],
    },
    {
      id: `${prefix}-siege`,
      label: "Adresse du siège",
      fields: [value(`${prefix}-siege-value`, "Adresse")],
    },
    {
      id: `${prefix}-email`,
      label: "E-mail de la structure",
      fields: [value(`${prefix}-email-value`, "E-mail", "nom@domaine.fr")],
    },
    {
      id: `${prefix}-phone`,
      label: "Téléphone",
      fields: [value(`${prefix}-phone-value`, "Téléphone")],
    },
    {
      id: `${prefix}-iban`,
      label: "IBAN",
      fields: [value(`${prefix}-iban-value`, "IBAN")],
    },
    {
      id: `${prefix}-bic`,
      label: "BIC",
      fields: [value(`${prefix}-bic-value`, "BIC")],
    },
    {
      id: `${prefix}-sap`,
      label: "Numéro de déclaration ou d’agrément SAP",
      fields: [value(`${prefix}-sap-value`, "Numéro SAP")],
    },
    {
      id: `${prefix}-rc-assureur`,
      label: "Assureur RC Pro",
      detail: "Encore indiqué « RC Pro démonstration ».",
      fields: [value(`${prefix}-rc-assureur-value`, "Assureur")],
    },
    {
      id: `${prefix}-rc-police`,
      label: "Numéro de police RC Pro",
      fields: [value(`${prefix}-rc-police-value`, "Numéro de police")],
    },
  ];
}

const urssafLink: ChecklistLink = {
  href: "https://www.autoentrepreneur.urssaf.fr/portail/accueil.html",
  label: "Espace autoentrepreneur URSSAF",
};

const stripeLinks: ChecklistLink[] = [
  { href: "https://dashboard.stripe.com/register", label: "Créer le compte" },
  { href: "https://dashboard.stripe.com/payment-links", label: "Liens de paiement" },
  { href: "https://dashboard.stripe.com/apikeys", label: "Clés API" },
];

function stripeSteps(name: string): string[] {
  return [
    `Ouvre la création de compte dans une fenêtre où tu n’es pas déjà connecté à l’autre société, avec l’e-mail de ${name}.`,
    `Renseigne ${name} : nom, SIRET, adresse du siège et RIB de cette société seulement.`,
    "Dans Liens de paiement, crée un lien d’essai pour vérifier que le compte peut encaisser.",
    "Dans Clés API, relève la clé secrète de test. Elle ira dans le fichier d’environnement, pas dans un e-mail.",
    "Note l’e-mail du compte dans le champ, puis coche la ligne.",
  ];
}

/** Éléments à fournir avant de brancher le reste du dashboard. */
export const checklist: ChecklistGroup[] = [
  {
    id: "facture-iris",
    title: "Iris, avant une facture réelle",
    intro: "Saisis les valeurs, puis coche quand la ligne est prête à remplacer la mention de démonstration.",
    items: legal("iris"),
  },
  {
    id: "facture-greenwave",
    title: "Greenwave, avant une facture réelle",
    intro: "Même liste, pour la seconde micro-entreprise.",
    items: legal("gw"),
  },
  {
    id: "durees",
    title: "Durées terrain",
    intro: "Les chiffres actuels sont des hypothèses. Écris ton temps réel, puis coche.",
    items: [
      {
        id: "duree-interieurs",
        label: "Intérieurs",
        detail: "Hypothèse : 20 min + 1 min/m². 80 m² font 1 h 40 de travail, plus le forfait matériel.",
        fields: [value("duree-interieurs-value", "Ton temps", "ex. 1 min/m²")],
      },
      {
        id: "duree-vitres",
        label: "Vitres",
        detail: "Hypothèse : 6 min par vitre, + 4 min si elle est en hauteur.",
        fields: [value("duree-vitres-value", "Ton temps")],
      },
      {
        id: "duree-terrasses",
        label: "Terrasses",
        detail: "Hypothèse : 15 min + 1,2 min/m².",
        fields: [value("duree-terrasses-value", "Ton temps")],
      },
      {
        id: "duree-tonte",
        label: "Tonte",
        detail: "Hypothèse : 15 min + 0,25 min/m². Gazon haut : × 1,65.",
        fields: [value("duree-tonte-value", "Ton temps")],
      },
      {
        id: "duree-haie",
        label: "Haie",
        detail: "Hypothèse : 1,5 min par mètre et par face, pour 1,5 m de haut.",
        fields: [value("duree-haie-value", "Ton temps")],
      },
      {
        id: "duree-arbustes",
        label: "Arbustes",
        detail: "Hypothèse : 8 min, puis 4 min par mètre au-dessus de 1 m.",
        fields: [value("duree-arbustes-value", "Ton temps")],
      },
      {
        id: "duree-ouverture",
        label: "Visite de contrôle",
        detail: "Hypothèse : 45 min, plus le forfait matériel.",
        fields: [value("duree-ouverture-value", "Ton temps")],
      },
      {
        id: "duree-materiel",
        label: "Forfait matériel",
        detail: "15 min aujourd’hui, une seule fois par passage.",
        fields: [value("duree-materiel-value", "Minutes", "15")],
      },
    ],
  },
  {
    id: "urssaf",
    title: "URSSAF",
    intro: "Le chiffre d’affaires est déjà suivi. Le montant dû attend le taux lu dans ton espace.",
    items: [
      {
        id: "urssaf-iris-taux",
        label: "Taux de cotisations Iris",
        links: [urssafLink],
        fields: [value("urssaf-iris-taux-value", "Taux", "ex. 21,2 %")],
      },
      {
        id: "urssaf-iris-liberatoire",
        label: "Versement libératoire Iris",
        detail: "Option d’impôt payée avec les cotisations. Oui s’il est activé sur le compte Iris.",
        kind: "yesno",
      },
      {
        id: "urssaf-gw-taux",
        label: "Taux de cotisations Greenwave",
        links: [urssafLink],
        fields: [value("urssaf-gw-taux-value", "Taux", "ex. 21,2 %")],
      },
      {
        id: "urssaf-gw-liberatoire",
        label: "Versement libératoire Greenwave",
        detail: "Oui s’il est activé sur le compte Greenwave.",
        kind: "yesno",
      },
    ],
  },
  {
    id: "paiements",
    title: "Paiements et e-mails",
    intro: "Un paiement part sur le compte de la société qui a émis la facture. L’e-mail part à l’émission, pas à la signature.",
    items: [
      {
        id: "stripe-iris",
        label: "Compte Stripe Iris",
        detail: "Un compte distinct, avec les liens de paiement activés.",
        links: stripeLinks,
        fields: [value("stripe-iris-email", "E-mail du compte Stripe")],
        steps: stripeSteps("Iris"),
      },
      {
        id: "stripe-greenwave",
        label: "Compte Stripe Greenwave",
        detail: "Second compte. Ne réutilise pas la session du compte Iris.",
        links: stripeLinks,
        fields: [value("stripe-gw-email", "E-mail du compte Stripe")],
        steps: stripeSteps("Greenwave"),
      },
      {
        id: "stripe-terminal",
        label: "Tap to Pay",
        detail: "Après les liens de paiement. L’app Android vient ensuite.",
        links: [
          { href: "https://dashboard.stripe.com/terminal", label: "Terminal Stripe" },
          {
            href: "https://docs.stripe.com/terminal/payments/setup-integration?terminal-sdk-platform=android",
            label: "Tap to Pay sur Android",
          },
        ],
        steps: [
          "Sur le compte Iris, ouvre Terminal et regarde si Tap to Pay sur Android est proposé.",
          "Refais la même lecture sur le compte Greenwave.",
          "Note Oui seulement si les deux comptes l’affichent pour la France.",
          "Laisse l’app Android de côté tant que les liens de paiement des deux comptes ne sont pas cochés.",
        ],
        kind: "yesno",
      },
      {
        id: "resend",
        label: "Resend",
        detail: "Domaine d’envoi vérifié, puis clé API.",
        links: [
          { href: "https://resend.com/signup", label: "Créer le compte" },
          { href: "https://resend.com/domains", label: "Domaines" },
          { href: "https://resend.com/api-keys", label: "Clés API" },
        ],
        fields: [
          value("resend-from", "Adresse d’envoi", "contact@iris-intendance.fr"),
          value("resend-domain", "Domaine", "iris-intendance.fr"),
        ],
        steps: [
          "Crée le compte Resend.",
          "Ajoute le domaine iris-intendance.fr.",
          "Chez l’hébergeur du domaine, copie les enregistrements DNS indiqués (SPF et DKIM).",
          "Attends que Resend marque le domaine comme vérifié.",
          "Crée une clé API. Elle ira dans le fichier d’environnement.",
          "Note l’adresse d’envoi, puis coche.",
        ],
      },
    ],
  },
  {
    id: "agenda",
    title: "Agenda, connexion et alertes",
    intro: "Un seul calendrier, le même que sur le téléphone. Les titres personnels seront visibles dans l’admin.",
    items: [
      {
        id: "calendar",
        label: "Calendrier Google à partager",
        links: [
          { href: "https://calendar.google.com/calendar/u/0/r", label: "Ouvrir l’agenda" },
          { href: "https://calendar.google.com/calendar/u/0/r/settings", label: "Réglages de l’agenda" },
        ],
        fields: [value("calendar-id", "Identifiant de l’agenda", "souvent ton e-mail Google")],
        steps: [
          "Ouvre Google Agenda avec le compte déjà présent sur le téléphone.",
          "Vérifie que les rendez-vous personnels et les prestations sont dans ce même agenda.",
          "Ouvre les réglages de cet agenda, puis Intégrer l’agenda.",
          "Copie l’identifiant de l’agenda dans le champ.",
          "Coche quand c’est bien cet agenda-là, et pas un agenda séparé.",
        ],
      },
      {
        id: "calendar-oauth",
        label: "Accès OAuth de ce calendrier",
        detail: "Un projet Google Cloud, l’API Agenda, puis un identifiant d’application Web.",
        links: [
          { href: "https://console.cloud.google.com/", label: "Google Cloud" },
          {
            href: "https://console.cloud.google.com/apis/library/calendar-json.googleapis.com",
            label: "Activer l’API Agenda",
          },
          { href: "https://console.cloud.google.com/apis/credentials/consent", label: "Écran de consentement" },
          { href: "https://console.cloud.google.com/apis/credentials", label: "Identifiants" },
        ],
        fields: [
          value("calendar-client-id", "Identifiant client"),
          value("calendar-client-secret", "Secret client", undefined, true),
        ],
        steps: [
          "Dans Google Cloud, crée un projet, par exemple Iris agenda.",
          "Active l’API Google Calendar.",
          "Configure l’écran de consentement. Ajoute ton e-mail comme utilisateur test.",
          "Crée un identifiant OAuth, type Application Web.",
          "Ajoute ces URI de redirection : http://localhost:4321/api/auth/google/callback et https://iris-intendance.fr/api/auth/google/callback.",
          "Ajoute la lecture de l’agenda aux scopes, en plus de openid, email et profile.",
          "Colle l’identifiant et le secret, puis coche.",
        ],
      },
      {
        id: "login-oauth",
        label: "Connexion Google du site",
        detail: "Le bouton existe déjà. Le même identifiant que l’agenda suffit si les scopes openid, email et profile y sont.",
        links: [
          { href: "https://console.cloud.google.com/apis/credentials", label: "Identifiants OAuth" },
          { href: "http://localhost:4321/compte", label: "Page de connexion du site" },
        ],
        fields: [
          value("login-client-id", "Identifiant client", "le même que l’agenda si tu réutilises le projet"),
          value("login-client-secret", "Secret client", undefined, true),
        ],
        steps: [
          "Reprends l’identifiant créé pour l’agenda, ou crée-en un second sur la même page Identifiants.",
          "Vérifie que les URI de redirection sont celles indiquées à la ligne au-dessus.",
          "Ouvre la page de connexion du site et clique Continuer avec Google.",
          "La connexion aboutit quand l’identifiant et le secret sont enregistrés côté site. Coche à ce moment-là.",
        ],
      },
      {
        id: "firebase",
        label: "Projet Firebase",
        detail: "Pour l’alerte sur le téléphone dès qu’une demande arrive.",
        links: [
          { href: "https://console.firebase.google.com/", label: "Console Firebase" },
          { href: "https://console.firebase.google.com/project/_/settings/cloudmessaging", label: "Cloud Messaging" },
        ],
        fields: [value("firebase-project", "Nom du projet")],
        steps: [
          "Crée un projet Firebase.",
          "Ajoute une application Android. Le nom du paquet viendra avec le projet Android.",
          "Ouvre Cloud Messaging et vérifie qu’il est disponible pour ce projet.",
          "Note le nom du projet, puis coche.",
        ],
      },
      {
        id: "android",
        label: "Projet Android Studio",
        detail: "À installer maintenant. Le projet de l’app se fait quand le dashboard web est calé.",
        links: [{ href: "https://developer.android.com/studio", label: "Télécharger Android Studio" }],
        steps: [
          "Télécharge Android Studio et installe-le sur cet ordinateur.",
          "Au premier lancement, laisse-le installer le SDK Android.",
          "Coche quand l’installation est terminée. On créera le projet ensemble ensuite.",
        ],
      },
    ],
  },
  {
    id: "production",
    title: "Avant d’ouvrir aux vrais clients",
    intro: "Le jeu de démonstration reste actif tant que ces points ne sont pas faits.",
    items: [
      { id: "dev-seed", label: "Couper la démo", detail: "DEV_SEED=0." },
      {
        id: "pilotage-json",
        label: "Retirer les dossiers de test",
        detail: "Supprimer data/pilotage.json s’il ne contient que la démo.",
      },
      {
        id: "comptes-demo",
        label: "Retirer les comptes de démo",
        detail: "admin@iris-intendance.fr et music.theory35@gmail.com.",
      },
      {
        id: "soldes-2026",
        label: "Déjà encaissé en 2026 ?",
        detail: "Non s’il n’y a encore rien. Oui, puis les quatre montants, pour partir du vrai 70/30.",
        kind: "yesno",
        fields: [
          value("solde-iris-sap", "Iris, SAP encaissé", "euros"),
          value("solde-iris-hors", "Iris, hors SAP encaissé", "euros"),
          value("solde-gw-sap", "Greenwave, SAP encaissé", "euros"),
          value("solde-gw-hors", "Greenwave, hors SAP encaissé", "euros"),
        ],
      },
    ],
  },
];

export const checklistCount = checklist.reduce((sum, group) => sum + group.items.length, 0);
