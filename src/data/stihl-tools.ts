import { stihlCareBySlug } from "./stihl-care";

export interface StihlKpi {
  label: string;
  value: string;
  sub: string;
}

export interface StihlCare {
  steps: { title: string; items: string[] }[];
  dos: string[];
  donts: string[];
  cadence: { when: string; what: string }[];
  notes: string[];
}

export interface StihlTool {
  id: string;
  slug: string;
  badge: string;
  title: string;
  subtitle: string;
  kpis: StihlKpi[];
  svg: string;
  before: string[];
  during: string[];
  after: string[];
  stepTitles?: [string, string, string];
  tableTitle?: string;
  donts: { title: string; desc: string }[];
  tableHeaders: string[];
  tableRows: string[][];
  checklist: string[];
  care: StihlCare;
}

const tools: Omit<StihlTool, "care">[] = [
  {
    id: "bga110",
    slug: "stihl-bga-110",
    badge: "Gamme Pro • Système AP",
    title: "STIHL BGA 110",
    subtitle:
      "Souffleur à batterie silencieux haute performance pour l'entretien paysager, les allées et les zones sensibles au bruit.",
    kpis: [
      { label: "Force de soufflage", value: "19 N", sub: "Mode Boost inclus" },
      { label: "Débit d'air max.", value: "914 m³/h", sub: "Buse ronde standard" },
      { label: "Poids (sans batterie)", value: "2,4 kg", sub: "Tube coudé anti-torsion" },
      { label: "Niveau sonore", value: "56 dB(A)", sub: "Mesuré à 15 m • IPX4" },
    ],
    svg: `<svg viewBox="0 0 420 185" width="100%" height="165" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Schéma technique STIHL BGA 110">
      <rect x="45" y="56" width="135" height="66" rx="22" fill="#f37021" />
      <rect x="35" y="64" width="22" height="50" rx="8" fill="#1e293b" />
      <line x1="42" y1="72" x2="42" y2="108" stroke="#94a3b8" stroke-width="2" />
      <line x1="47" y1="72" x2="47" y2="108" stroke="#94a3b8" stroke-width="2" />
      <rect x="78" y="40" width="54" height="24" rx="6" fill="#334155" stroke="#94a3b8" stroke-width="1.5" />
      <rect x="86" y="44" width="38" height="6" rx="2" fill="#f37021" />
      <path d="M 105 56 C 115 22, 165 22, 175 60" fill="none" stroke="#e2e8f0" stroke-width="12" stroke-linecap="round" />
      <path d="M 176 90 L 265 90 L 285 104 L 345 104" fill="none" stroke="#cbd5e1" stroke-width="22" stroke-linecap="round" stroke-linejoin="round" />
      <path d="M 332 104 L 355 104" fill="none" stroke="#1e293b" stroke-width="24" stroke-linecap="round" />
      <path class="anim-flow" d="M 365 94 Q 388 90 412 94" fill="none" stroke="#38bdf8" stroke-width="2.5" stroke-linecap="round" />
      <path class="anim-flow" d="M 368 104 Q 392 104 416 104" fill="none" stroke="#7dd3fc" stroke-width="3" stroke-linecap="round" />
      <path class="anim-flow" d="M 365 114 Q 388 118 412 114" fill="none" stroke="#38bdf8" stroke-width="2.5" stroke-linecap="round" />
      <g class="hotspot" data-hotspot="1. Grille d’aspiration arrière : À garder dégagée de toute feuille ou vêtement ample pendant le travail.">
        <circle cx="44" cy="90" r="9" fill="#f37021" stroke="#fff" stroke-width="2" /><text x="44" y="94" text-anchor="middle" font-size="10" font-weight="bold" fill="#0f172a">1</text>
      </g>
      <g class="hotspot" data-hotspot="2. Logement Batterie AP : Compatible AP 200 à AP 500 S. Retirer avant stockage ou transport.">
        <circle cx="105" cy="46" r="9" fill="#f37021" stroke="#fff" stroke-width="2" /><text x="105" y="50" text-anchor="middle" font-size="10" font-weight="bold" fill="#0f172a">2</text>
      </g>
      <g class="hotspot" data-hotspot="3. Commande 3 niveaux + Mode Boost : Sélection électronique de puissance et gâchette Boost à la demande.">
        <circle cx="144" cy="28" r="9" fill="#f37021" stroke="#fff" stroke-width="2" /><text x="144" y="32" text-anchor="middle" font-size="10" font-weight="bold" fill="#0f172a">3</text>
      </g>
      <g class="hotspot" data-hotspot="4. Tube coudé anti-torsion (3 positions) : Évite la rotation du poignet sous la poussée de 19 N.">
        <circle cx="275" cy="97" r="9" fill="#f37021" stroke="#fff" stroke-width="2" /><text x="275" y="101" text-anchor="middle" font-size="10" font-weight="bold" fill="#0f172a">4</text>
      </g>
    </svg>`,
    before: [
      "<strong>EPI obligatoires :</strong> Lunettes de protection ajustées (EN 166) et chaussures antidérapantes.",
      "<strong>Périmètre :</strong> Éloigner toute personne et animal dans un rayon de <strong>15 mètres</strong>.",
      "<strong>Tube réglable :</strong> Verrouiller la longueur du tube (3 crans) selon votre taille.",
    ],
    during: [
      "<strong>Gestion de puissance :</strong> Niveaux 1-2 sur gravier et feuilles sèches ; niveau 3 et <strong>Boost</strong> réservés aux feuilles humides.",
      "<strong>Angle de travail :</strong> Balayer de gauche à droite, buse inclinée vers le sol, dos au vent.",
      "<strong>Pluie fine :</strong> Utilisation autorisée sous la pluie grâce à la certification <strong>IPX4</strong>.",
    ],
    after: [
      "<strong>Retrait batterie :</strong> Retirer systématiquement la batterie AP avant transport ou rangement.",
      "<strong>Grille d'air :</strong> Nettoyer la grille d'aspiration arrière à sec avec une brosse douce.",
      "<strong>Stockage :</strong> Suspendre au mur via l'œillet intégré sous la poignée.",
    ],
    donts: [
      { title: "Ne jamais diriger le jet vers des personnes, animaux ou vitrages", desc: "Projection de gravillons et débris à haute vitesse (risque de blessures oculaires ou bris de verre)." },
      { title: "Ne jamais obstruer la grille arrière d'aspiration", desc: "Risque d'aspiration de cheveux longs, écharpes, vêtements amples ou sacs plastiques." },
      { title: "Ne pas souffler de braises, cendres chaudes ou produits chimiques", desc: "Interdiction absolue sur matières inflammables, poussières toxiques ou solvants." },
      { title: "Ne jamais nettoyer au nettoyeur haute pression ni immerger", desc: "IPX4 protège contre la pluie, pas contre les jets sous pression qui détruisent l'électronique." },
    ],
    tableHeaders: ["Batterie STIHL", "Capacité", "Autonomie (Niv. 1 → Boost)", "Usage recommandé"],
    tableRows: [
      ["AP 200 / AP 200 S", "187 Wh", "Jusqu'à 25 min → ~8 min", "Finitions rapides, terrasses, allées courtes"],
      ["AP 300 / AP 300 S", "227 – 281 Wh", "Jusqu'à 38 min → ~12 min", "Entretien résidentiel standard"],
      ["AP 500 S", "337 Wh", "Jusqu'à 46 min → ~15 min", "Feuilles humides, grands terrains, usage intensif"],
    ],
    checklist: [
      "Lunettes de protection ajustées (EN 166) portées",
      "Périmètre de 15 m vérifié (enfants/animaux)",
      "Grille d'aspiration arrière propre et dégagée",
      "Tube coudé verrouillé sur le bon cran",
      "Mode éco (niveau 1-2) utilisé sur gravier",
      "Batterie retirée avant transport dans le véhicule",
    ],
  },
  {
    id: "fsa120",
    slug: "stihl-fsa-120",
    badge: "Gamme Pro • Système AP",
    title: "STIHL FSA 120 (Guidon)",
    subtitle:
      "Débroussailleuse à batterie puissante à guidon ergonomique pour le fauchage de grandes surfaces d'herbe dense et broussailles légères.",
    kpis: [
      { label: "Poignée", value: "Guidon", sub: "Fauchage de surfaces" },
      { label: "Diamètre de coupe", value: "380 mm", sub: "Avec tête fil AutoCut" },
      { label: "Poids (sans batterie)", value: "4,5 kg", sub: "Harnais double fourni" },
      { label: "Vitesse moteur", value: "2 niveaux", sub: "Reconnaissance d'outil • IPX4" },
    ],
    svg: `<svg viewBox="0 0 420 185" width="100%" height="165" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Schéma technique STIHL FSA 120">
      <rect x="28" y="64" width="68" height="44" rx="14" fill="#f37021" />
      <rect x="42" y="50" width="38" height="18" rx="5" fill="#334155" stroke="#94a3b8" stroke-width="1.5" />
      <line x1="94" y1="86" x2="305" y2="110" stroke="#cbd5e1" stroke-width="10" stroke-linecap="round" />
      <path d="M 155 92 L 155 52 M 130 56 Q 155 46 180 56" fill="none" stroke="#e2e8f0" stroke-width="7" stroke-linecap="round" />
      <circle cx="180" cy="56" r="5" fill="#f37021" />
      <path d="M 285 98 Q 320 90 345 106" fill="none" stroke="#f37021" stroke-width="9" stroke-linecap="round" />
      <g class="anim-spin">
        <circle cx="315" cy="112" r="10" fill="#1e293b" stroke="#94a3b8" stroke-width="2" />
        <line x1="278" y1="112" x2="352" y2="112" stroke="#38bdf8" stroke-width="2.5" stroke-dasharray="6 4" />
      </g>
      <g class="hotspot" data-hotspot="1. Carter moteur &amp; filtre métallique : Garde l’électronique au frais. Nettoyer régulièrement la grille d’air.">
        <circle cx="52" cy="86" r="9" fill="#f37021" stroke="#fff" stroke-width="2" /><text x="52" y="90" text-anchor="middle" font-size="10" font-weight="bold" fill="#0f172a">1</text>
      </g>
      <g class="hotspot" data-hotspot="2. Guidon ergonomique réglable sans outil : Permet un mouvement de fauche régulier de droite à gauche avec le harnais.">
        <circle cx="155" cy="48" r="9" fill="#f37021" stroke="#fff" stroke-width="2" /><text x="155" y="52" text-anchor="middle" font-size="10" font-weight="bold" fill="#0f172a">2</text>
      </g>
      <g class="hotspot" data-hotspot="3. Sélecteur 2 vitesses (Éco / Max) : La machine reconnaît automatiquement l’outil monté (fil ou couteau métallique).">
        <circle cx="184" cy="64" r="9" fill="#f37021" stroke="#fff" stroke-width="2" /><text x="184" y="68" text-anchor="middle" font-size="10" font-weight="bold" fill="#0f172a">3</text>
      </g>
      <g class="hotspot" data-hotspot="4. Capot de protection homologué : Obligatoire et spécifique à chaque outil (fil nylon, PolyCut ou couteau à herbe).">
        <circle cx="315" cy="96" r="9" fill="#f37021" stroke="#fff" stroke-width="2" /><text x="315" y="100" text-anchor="middle" font-size="10" font-weight="bold" fill="#0f172a">4</text>
      </g>
    </svg>`,
    before: [
      "<strong>EPI obligatoires :</strong> Lunettes EN 166 ou visière, pantalon long résistant, chaussures de sécurité (embout acier obligatoire avec couteau métallique) et harnais réglé.",
      "<strong>Périmètre de sécurité :</strong> Aucun tiers ni animal dans un rayon de <strong>15 mètres</strong>.",
      "<strong>Couple capot / outil :</strong> Vérifier que le capot correspond exactement à l'outil monté et que le couteau limiteur de fil est présent.",
    ],
    during: [
      "<strong>Mouvement de fauche :</strong> Balayer en demi-cercle de droite à gauche en gardant l'outil parallèle au sol.",
      "<strong>2 vitesses :</strong> Utiliser la vitesse 1 (Éco) pour les bordures et l'herbe fine afin d'allonger l'autonomie.",
      "<strong>Sous la pluie :</strong> Conception étanche <strong>IPX4</strong> permettant le travail par temps humide.",
    ],
    after: [
      "<strong>Retrait batterie :</strong> Retirer impérativement la batterie avant de dégager des herbes enroulées ou de ranger l'outil.",
      "<strong>Filtre à air métallique :</strong> Brosser la grille d'aération du carter moteur.",
      "<strong>Entretien fil nylon :</strong> Conserver les bobines de fil dans un endroit légèrement humide pour préserver leur souplesse.",
    ],
    donts: [
      { title: "Ne jamais monter de câble ou fil métallique dans la tête faucheuse", desc: "Risque mortel de rupture et de projection d'éclats métalliques à très haute vitesse." },
      { title: "Ne jamais travailler sans capot de protection homologué", desc: "Le capot protège l'utilisateur des projections et limite automatiquement la longueur du fil." },
      { title: "Ne jamais toucher l'outil pendant sa phase d'inertie", desc: "L'outil continue de tourner plusieurs secondes après avoir relâché la gâchette." },
      { title: "Ne jamais dégager l'outil de coupe batterie en place", desc: "Toujours extraire la batterie AP avant toute manipulation près de la tête ou du couteau." },
    ],
    tableHeaders: ["Outil de coupe compatible", "Capot requis", "Vitesse conseillée", "Application terrain"],
    tableRows: [
      ["Tête faucheuse AutoCut C 26-2 (fil 2,4 mm)", "Capot pour têtes faucheuses", "Niveau 1 ou 2", "Finitions bordures, pieds de murs, herbe tendre"],
      ["Tête PolyCut 28-2 (lames polymère)", "Capot universel / PolyCut", "Niveau 1 (Éco)", "Herbes hautes denses avec autonomie maximale"],
      ["Couteau à herbe 230-2 / 230-4 (métal)", "Capot métallique / butée", "Niveau 2", "Herbes épaisses, orties, ronces légères"],
    ],
    checklist: [
      "Lunettes / visière + pantalon long + chaussures de sécurité",
      "Harnais double ajusté et point d'équilibre vérifié",
      "Capot homologué conforme à l'outil installé",
      "Périmètre de 15 m totalement dégagé",
      "Filtre à grille métallique du moteur propre",
      "Batterie retirée avant nettoyage ou transport",
    ],
  },
  {
    id: "re150",
    slug: "stihl-re-150-plus",
    badge: "Nettoyage Pro • Électrique 230V",
    title: "STIHL RE 150 PLUS",
    subtitle:
      "Nettoyeur haute pression robuste avec pompe laiton, manomètre intégré, réglage de pression/débit et enrouleur de flexible acier de 12 m.",
    kpis: [
      { label: "Pression de service", value: "140 bars", sub: "Max. 180 bars • Pompe laiton" },
      { label: "Débit d'eau max.", value: "612 l/h", sub: "Régulation directe sur machine" },
      { label: "Flexible haute pression", value: "12 m", sub: "Tressé acier sur enrouleur" },
      { label: "Poids / Câble", value: "31 kg", sub: "Câble 5 m • Réservoir détergent" },
    ],
    svg: `<svg viewBox="0 0 420 185" width="100%" height="165" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Schéma technique STIHL RE 150 PLUS">
      <rect x="45" y="48" width="95" height="96" rx="16" fill="#f37021" />
      <rect x="55" y="24" width="75" height="28" rx="8" fill="#1e293b" />
      <circle cx="92" cy="38" r="14" fill="#334155" stroke="#94a3b8" stroke-width="2" />
      <circle cx="65" cy="144" r="18" fill="#1e293b" stroke="#cbd5e1" stroke-width="3" />
      <path d="M 140 105 Q 185 145 230 110" fill="none" stroke="#334155" stroke-width="6" stroke-linecap="round" />
      <line x1="225" y1="112" x2="345" y2="88" stroke="#cbd5e1" stroke-width="8" stroke-linecap="round" />
      <rect x="220" y="106" width="28" height="14" rx="4" fill="#1e293b" />
      <path class="anim-flow" d="M 352 86 L 412 72" fill="none" stroke="#38bdf8" stroke-width="3" stroke-linecap="round" />
      <path class="anim-flow" d="M 354 88 L 415 88" fill="none" stroke="#7dd3fc" stroke-width="3.5" stroke-linecap="round" />
      <path class="anim-flow" d="M 352 90 L 412 104" fill="none" stroke="#38bdf8" stroke-width="3" stroke-linecap="round" />
      <g class="hotspot" data-hotspot="1. Enrouleur intégré (flexible 12 m tressé acier) : Dérouler intégralement le flexible avant mise sous pression.">
        <circle cx="92" cy="38" r="9" fill="#f37021" stroke="#fff" stroke-width="2" /><text x="92" y="42" text-anchor="middle" font-size="10" font-weight="bold" fill="#0f172a">1</text>
      </g>
      <g class="hotspot" data-hotspot="2. Régulateur pression/débit + Manomètre : Permet d’adapter la puissance aux supports fragiles (bois, crépi).">
        <circle cx="115" cy="76" r="9" fill="#f37021" stroke="#fff" stroke-width="2" /><text x="115" y="80" text-anchor="middle" font-size="10" font-weight="bold" fill="#0f172a">2</text>
      </g>
      <g class="hotspot" data-hotspot="3. Raccord rapide anti-vrille &amp; lance rotative : Empêche le flexible de s’entortiller pendant le nettoyage de terrasses.">
        <circle cx="234" cy="112" r="9" fill="#f37021" stroke="#fff" stroke-width="2" /><text x="234" y="116" text-anchor="middle" font-size="10" font-weight="bold" fill="#0f172a">3</text>
      </g>
      <g class="hotspot" data-hotspot="4. Buse rotative vs Buse à jet plat : Buse rotative uniquement sur pierre/béton dur ; jet plat réglable sur bois et façades.">
        <circle cx="345" cy="88" r="9" fill="#f37021" stroke="#fff" stroke-width="2" /><text x="345" y="92" text-anchor="middle" font-size="10" font-weight="bold" fill="#0f172a">4</text>
      </g>
    </svg>`,
    before: [
      "<strong>Purge de l'air :</strong> Raccorder l'eau, dérouler complètement les 12 m de flexible et appuyer sur la gâchette <strong>avant d'allumer le moteur</strong> pour chasser l'air.",
      "<strong>Branchement électrique :</strong> Raccorder uniquement sur une prise protégée par un différentiel <strong>30 mA</strong> (dérouler totalement toute rallonge).",
      "<strong>EPI :</strong> Lunettes de protection, chaussures fermées antidérapantes et pantalon.",
    ],
    during: [
      "<strong>Choix de la buse :</strong> Utiliser la <strong>buse à jet plat</strong> (avec pression réduite) sur terrasses bois, bardages et volets ; réserver la <strong>buse rotative</strong> au béton et pavés.",
      "<strong>Cloche RA 110 (si équipée) :</strong> Maintenir la cloche à plat au sol sans appuyer excessivement pour éviter les traces circulaires.",
      "<strong>Pauses :</strong> Ne pas laisser tourner l'appareil gâchette relâchée plus de 2 à 3 minutes (risque de surchauffe pompe).",
    ],
    after: [
      "<strong>Décompression obligatoire :</strong> Couper l'interrupteur, fermer le robinet d'eau, puis <strong>actionner la gâchette</strong> pour vider la pression résiduelle avant de débrancher.",
      "<strong>Rinçage détergent :</strong> Rincer le circuit à l'eau claire après utilisation du réservoir de détergent.",
      "<strong>Stockage hors gel :</strong> Vidanger complètement la pompe et la lance en hiver (le gel fissure la tête en laiton).",
    ],
    donts: [
      { title: "Ne jamais faire tourner la pompe à sec (sans alimentation d'eau)", desc: "Détruit les joints et pistons de la pompe haute pression en quelques secondes." },
      { title: "Ne jamais utiliser la buse rotative sur bois tendre, peinture ou joints de voiture", desc: "Le jet concentré rotatif creuse le bois et décolle les revêtements instantanément." },
      { title: "Ne jamais diriger le jet vers des personnes, animaux ou prises électriques", desc: "Un jet à 140 bars provoque des lésions cutanées graves et des risques d'électrocution." },
      { title: "Ne jamais débrancher le flexible sous pression ni rouler sur le flexible", desc: "Toujours purger la pression à la gâchette après arrêt de la machine." },
    ],
    tableHeaders: ["Accessoire / Buse", "Pression conseillée", "Supports adaptés", "Précaution clé"],
    tableRows: [
      ["Buse à jet plat réglable", "50 – 110 bars", "Terrasses bois, composite, portails, volets", "Tester sur une zone discrète à 30 cm"],
      ["Buse rotative (fraise)", "120 – 140 bars", "Dalles béton, pavés autobloquants, murets pierre", "Jamais sur bois, enduit fragile ou vitres"],
      ["Nettoyeur de surfaces RA 110", "100 – 140 bars", "Grandes terrasses dallées et allées", "Rincer le sol à la lance après passage"],
    ],
    checklist: [
      "Flexible de 12 m déroulé intégralement avant démarrage",
      "Circuit purgé à l'eau claire avant mise sous tension",
      "Prise électrique protégée par différentiel 30 mA",
      "Buse adaptée au support (jet plat sur bois/fragile)",
      "Pression purgée à la gâchette après arrêt du moteur",
      "Appareil stocké à l'abri du gel",
    ],
  },
  {
    id: "hla83",
    slug: "stihl-hla-86",
    badge: "Gamme Pro • Perche AP",
    title: "STIHL HLA 83 / HLA 86",
    subtitle:
      "Taille-haie sur perche télescopique à batterie (référence officielle HLA 86, évolution du HLA 85) pour haies hautes et larges sans échafaudage.",
    kpis: [
      { label: "Longueur totale", value: "260–330 cm", sub: "Tube télescopique sans outil" },
      { label: "Barre de coupe", value: "50 cm", sub: "Orientable de -45° à +70°" },
      { label: "Poids (sans batterie)", value: "4,4 kg", sub: "Moteur EC • Harnais RTS" },
      { label: "Écartement dents", value: "33 mm", sub: "Double tranchant • IPX4" },
    ],
    svg: `<svg viewBox="0 0 420 185" width="100%" height="165" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Schéma technique STIHL HLA 86">
      <rect x="24" y="96" width="64" height="38" rx="12" fill="#f37021" />
      <rect x="34" y="82" width="38" height="16" rx="5" fill="#334155" stroke="#94a3b8" stroke-width="1.5" />
      <line x1="86" y1="112" x2="275" y2="66" stroke="#cbd5e1" stroke-width="10" stroke-linecap="round" />
      <rect x="172" y="83" width="22" height="12" rx="4" fill="#f37021" transform="rotate(-14 183 89)" />
      <line x1="125" y1="102" x2="165" y2="93" stroke="#1e293b" stroke-width="13" stroke-linecap="round" />
      <circle cx="280" cy="65" r="10" fill="#1e293b" stroke="#f37021" stroke-width="2.5" />
      <g class="anim-cut">
        <rect x="288" y="54" width="98" height="10" rx="3" fill="#94a3b8" transform="rotate(-22 288 59)" />
        <line x1="292" y1="50" x2="380" y2="14" stroke="#38bdf8" stroke-width="2.5" stroke-dasharray="4 4" />
      </g>
      <g class="hotspot" data-hotspot="1. Logement Batterie AP à l’arrière : Fait contrepoids au lamier pour soulager les bras en hauteur.">
        <circle cx="53" cy="90" r="9" fill="#f37021" stroke="#fff" stroke-width="2" /><text x="53" y="94" text-anchor="middle" font-size="10" font-weight="bold" fill="#0f172a">1</text>
      </g>
      <g class="hotspot" data-hotspot="2. Verrouillage télescopique rapide : Permet d’allonger la perche de 2,60 m à 3,30 m sans outil.">
        <circle cx="183" cy="89" r="9" fill="#f37021" stroke="#fff" stroke-width="2" /><text x="183" y="93" text-anchor="middle" font-size="10" font-weight="bold" fill="#0f172a">2</text>
      </g>
      <g class="hotspot" data-hotspot="3. Tête orientable sur 115° (-45° à +70°) : Inclinaison rapide pour tailler le sommet des haies à plat ou rabattre en transport.">
        <circle cx="280" cy="65" r="9" fill="#f37021" stroke="#fff" stroke-width="2" /><text x="280" y="69" text-anchor="middle" font-size="10" font-weight="bold" fill="#0f172a">3</text>
      </g>
      <g class="hotspot" data-hotspot="4. Lamier double tranchant 50 cm : Toujours glisser le fourreau de protection avant transport.">
        <circle cx="345" cy="36" r="9" fill="#f37021" stroke="#fff" stroke-width="2" /><text x="345" y="40" text-anchor="middle" font-size="10" font-weight="bold" fill="#0f172a">4</text>
      </g>
    </svg>`,
    before: [
      "<strong>Lignes électriques :</strong> Respecter une distance de sécurité d'au moins <strong>15 mètres</strong> par rapport aux lignes aériennes sous tension.",
      "<strong>EPI obligatoires :</strong> Lunettes EN 166 (indispensables contre les brindilles tombant d'en haut), gants résistants et chaussures antidérapantes.",
      "<strong>Réglage tête &amp; perche :</strong> Régler l'angle du lamier (jusqu'à 115°) et la longueur du tube <strong>avant</strong> d'insérer la batterie.",
    ],
    during: [
      "<strong>Posture &amp; équilibre :</strong> Garder les deux pieds au sol, angle de travail inférieur à <strong>60°</strong> par rapport à l'horizontale.",
      "<strong>Technique de taille :</strong> Tailler d'abord les côtés de bas en haut en mouvement de fauche, puis le sommet à plat grâce au lamier incliné.",
      "<strong>Résine &amp; sève :</strong> Vaporiser régulièrement du solvant résine STIHL Superclean pour éviter le grippage des lames.",
    ],
    after: [
      "<strong>Retrait batterie &amp; fourreau :</strong> Retirer la batterie AP, rabattre le lamier en position transport et enfiler immédiatement le <strong>fourreau de protection</strong>.",
      "<strong>Nettoyage lamier :</strong> Nettoyer les lames après chaque chantier et appliquer un spray lubrifiant anticorrosion.",
      "<strong>Contrôle visserie :</strong> Vérifier le serrage des vis de guidage du lamier.",
    ],
    donts: [
      { title: "Ne jamais travailler sur une échelle instable ou un escabeau", desc: "La perche est conçue pour travailler les deux pieds fermement ancrés au sol." },
      { title: "Ne jamais approcher la perche à moins de 15 m d'une ligne électrique", desc: "Risque mortel d'électrocution par amorçage électrique sans même toucher le câble." },
      { title: "Ne jamais orienter le lamier ni dégager une branche batterie en place", desc: "Toujours extraire la batterie AP avant d'actionner le mécanisme d'inclinaison ou de débloquer les dents." },
      { title: "Ne jamais transporter l'outil sans le fourreau de lame", desc: "Les dents à double tranchant coupent au moindre contact même moteur arrêté." },
    ],
    tableHeaders: ["Position du lamier", "Angle", "Application sur haie", "Conseil ergonomie"],
    tableRows: [
      ["Droit dans l'axe", "0°", "Tailles verticales latérales hautes", "Garder les coudes près du corps"],
      ["Incliné vers le bas", "+45° à +70°", "Taille horizontale du sommet des haies", "Régler la perche pour voir le dessus de la haie"],
      ["Replié le long du tube", "-45° / transport", "Rangement dans le véhicule utilitaire", "Batterie retirée + fourreau verrouillé"],
    ],
    checklist: [
      "Absence de lignes électriques dans un rayon de 15 m vérifiée",
      "Lunettes de protection + gants + chaussures antidérapantes",
      "Angle du lamier et longueur télescopique verrouillés",
      "Deux pieds au sol (jamais sur une échelle)",
      "Lamier nettoyé et lubrifié (anti-résine) après chantier",
      "Batterie retirée et fourreau de protection enfilé",
    ],
  },
  {
    id: "rma443",
    slug: "stihl-rma-443-pv",
    badge: "Gamme Pro • Système AP • Vario",
    title: "STIHL RMA 443 PV",
    subtitle:
      "Tondeuse à batterie 4-en-1 (ramassage, éjection arrière/latérale, mulching) avec entraînement Vario (2,0–4,5 km/h), coupe 41 cm et double logement batterie séquentiel.",
    kpis: [
      { label: "Largeur de coupe", value: "41 cm", sub: "4-en-1 + Mulching" },
      { label: "Entraînement Vario", value: "2,0–4,5 km/h", sub: "Coupe 20 à 100 mm" },
      { label: "Bac de ramassage", value: "52 L", sub: "Indicateur remplissage" },
      { label: "Poids (sans batterie)", value: "27 kg", sub: "29 kg avec batterie • 2 batteries" },
    ],
    svg: `<svg viewBox="0 0 420 185" width="100%" height="165" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Schéma technique STIHL RMA 443 PV">
      <path d="M 75 112 L 135 36 L 175 36" fill="none" stroke="#e2e8f0" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" />
      <rect x="142" y="28" width="28" height="10" rx="3" fill="#f37021" />
      <path d="M 135 66 L 205 66 L 198 106 L 130 106 Z" fill="#334155" stroke="#94a3b8" stroke-width="2" />
      <path d="M 192 94 L 315 94 Q 332 94 332 114 L 332 126 L 192 126 Z" fill="#f37021" />
      <rect x="220" y="78" width="54" height="16" rx="4" fill="#1e293b" stroke="#94a3b8" stroke-width="1.5" />
      <g class="anim-blade">
        <line x1="224" y1="124" x2="266" y2="124" stroke="#38bdf8" stroke-width="3" stroke-linecap="round" />
      </g>
      <circle cx="212" cy="136" r="18" fill="#1e293b" stroke="#cbd5e1" stroke-width="3" />
      <circle cx="212" cy="136" r="12" class="anim-wheel" fill="none" stroke="#f37021" stroke-width="2" />
      <circle cx="305" cy="138" r="15" fill="#1e293b" stroke="#cbd5e1" stroke-width="3" />
      <circle cx="305" cy="138" r="9" class="anim-wheel" fill="none" stroke="#f37021" stroke-width="2" />
      <g class="hotspot" data-hotspot="1. Guidon EasyBac &amp; commandes Vario : Réglage en hauteur sans outil, rabattable, vitesse d’avancement de 2,0 à 4,5 km/h.">
        <circle cx="156" cy="33" r="9" fill="#f37021" stroke="#fff" stroke-width="2" /><text x="156" y="37" text-anchor="middle" font-size="10" font-weight="bold" fill="#0f172a">1</text>
      </g>
      <g class="hotspot" data-hotspot="2. Bac de ramassage 52 L : Bac pliable avec indicateur de niveau de remplissage et aération orientée vers le bas.">
        <circle cx="168" cy="86" r="9" fill="#f37021" stroke="#fff" stroke-width="2" /><text x="168" y="90" text-anchor="middle" font-size="10" font-weight="bold" fill="#0f172a">2</text>
      </g>
      <g class="hotspot" data-hotspot="3. Double logement batterie AP (décharge séquentielle) : Bascule automatiquement sur la 2e batterie. Retirer batterie + clé avant entretien.">
        <circle cx="247" cy="86" r="9" fill="#f37021" stroke="#fff" stroke-width="2" /><text x="247" y="90" text-anchor="middle" font-size="10" font-weight="bold" fill="#0f172a">3</text>
      </g>
      <g class="hotspot" data-hotspot="4. Carter 41 cm (20–100 mm) &amp; roues Vario : Ramassage, éjection arrière/latérale ou mulching ; pente max. autorisée 25° (46,6 %).">
        <circle cx="295" cy="112" r="9" fill="#f37021" stroke="#fff" stroke-width="2" /><text x="295" y="116" text-anchor="middle" font-size="10" font-weight="bold" fill="#0f172a">4</text>
      </g>
    </svg>`,
    stepTitles: ["Avant de démarrer", "Pendant la tonte", "Après la tonte"],
    tableTitle: "3. Tableau récapitulatif — Surfaces indicatives par batterie AP",
    before: [
      "<strong>EPI :</strong> Chaussures solides fermées à semelle antidérapante, pantalon long (pas de vêtements amples, bijoux ou écharpes) et masque si poussière.",
      "<strong>Terrain :</strong> Retirer pierres, branches et objets ; repérer racines, souches et obstacles cachés ; éloigner tiers et animaux.",
      "<strong>Réglages :</strong> Ajuster le guidon <strong>EasyBac</strong> à votre taille et régler la hauteur de coupe centralisée (<strong>20–100 mm</strong>).",
    ],
    during: [
      "<strong>Vario &amp; Éco :</strong> Régler la vitesse des roues (<strong>2,0–4,5 km/h</strong>) selon la pelouse ; utiliser le mode <strong>Éco</strong> pour optimiser l'autonomie.",
      "<strong>Décharge séquentielle :</strong> Avec deux batteries AP, la tondeuse passe automatiquement à la seconde batterie lorsque la première est vide.",
      "<strong>Pentes :</strong> Ne jamais tondre sur une pente supérieure à <strong>25° (46,6 %)</strong>.",
    ],
    after: [
      "<strong>Batterie &amp; clé :</strong> Retirer systématiquement la batterie et la clé de sécurité avant toute pause, transport, nettoyage ou entretien.",
      "<strong>Nettoyage :</strong> Vider le bac de <strong>52 L</strong> et nettoyer l'herbe sous le carter après arrêt complet.",
      "<strong>Rangement :</strong> Poser à plat sur surface stable, replier le guidon et protéger les batteries AP.",
    ],
    donts: [
      { title: "Ne jamais toucher la lame en rotation ni approcher mains/pieds ou canal d'éjection", desc: "Respecter la distance de sécurité donnée par le guidon et ne jamais approcher les extrémités de la lame ou de l'éjection." },
      { title: "Ne jamais intervenir lame bloquée sans retirer batterie et clé de sécurité", desc: "En cas de blocage, arrêter la tondeuse, retirer la clé de sécurité et enlever la batterie avant de dégager l'obstacle." },
      { title: "Ne pas tondre au-delà de 25° (46,6 %) ni détourner l'usage de la machine", desc: "Interdiction d'utiliser la tondeuse sur buissons/haies, plantes grimpantes, toits ou balcons, ou de la relâcher sur une pente instable." },
      { title: "Ne pas exposer les batteries AP aux liquides, chaleur, chocs ou courts-circuits", desc: "Ne jamais immerger la batterie, ne pas l'ouvrir ni approcher ses contacts d'objets métalliques, et ne pas la laisser sans surveillance." },
    ],
    tableHeaders: ["Batterie AP", "Surface indicative", "Usage adapté", "Rappel sécurité / réglage"],
    tableRows: [
      ["AP 200", "~360 m²", "Petites pelouses, tonte d'entretien régulière", "Retirer batterie + clé avant de vider/nettoyer sous carter"],
      ["AP 300 / AP 300 S", "~430 – 530 m²", "Pelouses petites à moyennes avec traction Vario", "Adapter la vitesse (2,0–4,5 km/h) et la hauteur (20–100 mm)"],
      ["AP 500 S", "~640 m²", "Moyennes surfaces ou binôme en décharge séquentielle", "Ne pas dépasser 25° (46,6 %) de pente ; protéger la batterie"],
    ],
    checklist: [
      "Chaussures fermées antidérapantes & pantalon long portés",
      "Zone dégagée de pierres/objets, tiers et animaux à distance",
      "Guidon EasyBac et hauteur de coupe (20–100 mm) réglés",
      "Pente inférieure à 25° (46,6 %) vérifiée",
      "Bac de 52 L vidé et carter nettoyé après arrêt",
      "Batterie et clé de sécurité retirées avant pause/transport/stockage",
    ],
  },
];

const spareSvg = `<svg viewBox="0 0 320 180" role="img" aria-hidden="true"><rect width="320" height="180" fill="#162436"/><rect x="70" y="48" width="180" height="84" rx="12" fill="none" stroke="#f37021" stroke-width="3"/><rect x="88" y="66" width="28" height="48" rx="4" fill="#f37021"/><rect x="124" y="66" width="28" height="48" rx="4" fill="#f8fafc" opacity="0.85"/><rect x="160" y="66" width="28" height="48" rx="4" fill="#f8fafc" opacity="0.45"/><rect x="196" y="66" width="28" height="48" rx="4" fill="none" stroke="#f8fafc"/></svg>`;

tools.push(
  {
    id: "ap",
    slug: "stihl-ap",
    badge: "Batteries • AP & ALLPRO",
    title: "Batteries STIHL AP",
    subtitle: "AP 200, AP 300 et variantes ALLPRO : charge, stockage et rotation. Les indices de protection et les temps de charge dépendent de la référence exacte.",
    kpis: [
      { label: "Technologie", value: "Li-ion", sub: "36 V nominaux, notice AP" },
      { label: "Stockage", value: "40–60 %", sub: "2 LED vertes, notice STIHL" },
      { label: "Charge conseillée", value: "5 à 40 °C", sub: "plage recommandée" },
      { label: "Limite de charge", value: "−20 à +50 °C", sub: "au-delà : ne pas charger" },
    ],
    svg: spareSvg,
    stepTitles: ["Avant la journée", "Sur le chantier", "Après le chantier"],
    before: [
      "Contrôler le niveau : un appui sur le bouton allume les LED vertes environ 5 secondes (1 LED = 0–20 % ou 20–40 % selon le voyant qui clignote ou reste fixe ; 2 LED = 40–60 % ; 3 = 60–80 % ; 4 = 80–100 %). Une LED qui clignote en vert : recharger.",
      "Ne charger qu’avec un chargeur STIHL AL prévu pour les batteries AP (AL 101, AL 301, AL 301-4, AL 500 ou AL 501, selon la notice de la batterie).",
      "La notice consultée ne décrit pas de première charge différente des suivantes. Quatre LED indiquent 80–100 %. Si une consigne de mise en service figure sur la notice du numéro de série, c’est elle qui prime.",
    ],
    during: [
      "Plage d’utilisation recommandée : −10 °C à +40 °C. En dehors, les performances peuvent baisser. Ne pas utiliser en dessous de −20 °C ni au-dessus de +50 °C.",
      "Bonne pratique de terrain, distincte d’une spécification de modèle : alterner les batteries (par exemple une AP 200 et une AP 300) dès qu’une batterie chauffe, plutôt que d’enchaîner les cycles sur la même. La notice des outils AP dit de ne pas laisser des batteries de rechange inutilisées et de les faire tourner.",
      "Si la batterie est mouillée : la laisser sécher au moins 48 h entre 15 °C et 50 °C, humidité inférieure à 70 %, avant de la charger ou de la stocker. Une humidité plus forte allonge ce délai.",
    ],
    after: [
      "Retirer la batterie de l’outil. La stocker à part, propre et sèche, dans un local fermé, hors de portée des enfants.",
      "Pour un stockage prolongé, STIHL recommande 40 à 60 % (2 LED vertes). À ce niveau, la page officielle STIHL indique qu’une batterie peut rester jusqu’à deux ans avec un vieillissement et une autodécharge réduits. L’autodécharge des cellules actuelles est décrite comme faible (de l’ordre de 1 à 3 % par an) ; le BMS coupe la décharge si la tension des cellules tombe trop bas.",
      "Pour la durée de vie maximale, les notices d’outils AP citent un stockage vers 10 à 20 °C, avec 40 à 60 % de charge. La plage de stockage recommandée va de −20 °C à +50 °C ; ne pas stocker sous −20 °C ni au-dessus de +70 °C.",
    ],
    donts: [
      { title: "Pas de jet d’eau ni d’immersion, sauf rinçage bref prévu pour une batterie IPX5", desc: "Le degré de protection est inscrit sur la plaque signalétique. Seule une batterie certifiée IPX5 peut, si elle est très sale, être rincée brièvement à l’eau claire, sans détergent, puis séchée. Ce n’est pas un nettoyage régulier, et cela ne vaut pas pour toutes les AP 200 ou AP 300." },
      { title: "Ne pas stocker pleine ou vide sur une longue période", desc: "STIHL déconseille le stockage à charge maximale comme à charge très faible. Viser 2 LED vertes. Une batterie déchargée doit être rechargée avant le stockage." },
      { title: "Ne pas charger ni ranger dans le chargeur encore branché", desc: "Si la batterie reste dans le chargeur pour le stockage, débrancher la fiche secteur et ne la laisser qu’entre 40 et 60 %." },
      { title: "Ne pas ouvrir la batterie ni ponter les contacts", desc: "Réparation et ouverture : revendeur STIHL. Éloigner les contacts de tout objet métallique." },
    ],
    tableTitle: "3. Repères officiels (notice batterie AP et pages STIHL)",
    tableHeaders: ["Sujet", "Ce que dit la documentation", "À ne pas extrapoler"],
    tableRows: [
      ["LED", "0–20, 20–40, 40–60, 60–80, 80–100 %", "Le clignotement vert demande une charge"],
      ["Stockage long", "40–60 %, local propre, sec, fermé", "Pas de durée unique pour tous les modèles au-delà du conseil STIHL (jusqu’à 2 ans à ce niveau)"],
      ["Températures", "Charge 5–40 °C conseillée ; interdit hors −20 / +50 °C", "La plaque et la notice du n° de série priment"],
      ["Rotation", "Ne pas laisser des batteries de rechange dormir", "L’ordre AP 200 / AP 300 n’est pas imposé par une spécification de modèle"],
    ],
    checklist: [
      "Niveau lu sur les LED avant le départ",
      "Chargeur AL compatible, local sec, 5 °C au minimum pour charger",
      "Batterie sèche ; sinon séchage 48 h avant charge",
      "Fin de journée : batterie sortie de l’outil",
      "Remisage : 2 LED vertes, local hors gel extrême et hors forte chaleur",
    ],
  },
  {
    id: "al501",
    slug: "stihl-al-501",
    badge: "Chargeur • Système AP",
    title: "Chargeur STIHL AL 501",
    subtitle: "Charge rapide des batteries AK, AP et AR. Le ventilateur et l’arrêt en fin de charge viennent de la notice AL 301 / AL 501.",
    kpis: [
      { label: "Réseau", value: "230 V", sub: "fiche produit STIHL, plaque à contrôler" },
      { label: "Courant de charge", value: "12 A", sub: "fiche produit AL 501" },
      { label: "Puissance", value: "570 W", sub: "fiche produit, 2,6 A nominaux" },
      { label: "Fin de charge", value: "Arrêt auto", sub: "notice : batterie pleine" },
    ],
    svg: spareSvg,
    stepTitles: ["Avant de brancher", "Pendant la charge", "Après la charge"],
    before: [
      "Chargeur propre et sec. L’utiliser seulement à l’intérieur, au sec. Pas sous la pluie, pas en atmosphère humide, inflammable ou explosive, pas sur une surface facilement combustible.",
      "Ne pas couvrir le chargeur : la notice avertit qu’un mauvais dégagement de la chaleur peut le faire surchauffer.",
      "Câble à plat, prise de terre et, comme l’exige la notice, différentiel 30 mA / 30 ms. Ne pas utiliser un chargeur ou un câble endommagé.",
    ],
    during: [
      "La charge démarre quand la fiche est dans la prise et la batterie insérée. Elle s’arrête toute seule lorsque la batterie est pleine.",
      "La batterie et le chargeur chauffent. Le ventilateur intégré peut se mettre en marche et s’arrêter pendant la charge. Ne pas boucher les ouïes.",
      "Le temps réel dépend de la température de la batterie et de l’air. La notice renvoie à stihl.com/charging-times et aux plages conseillées : charge 5 °C à 40 °C. Ne pas charger sous −20 °C ni au-dessus de 50 °C.",
    ],
    after: [
      "On peut retirer la batterie une fois chargée : la notice ne l’interdit pas. La laisser sur le chargeur n’est prévu pour le stockage que fiche débranchée et batterie entre 40 et 60 %.",
      "Débrancher, enrouler le câble et le fixer au chargeur. Ranger au sec, dans un local fermé, hors de portée des enfants. Ne pas suspendre l’appareil par le câble.",
      "Si le chargeur est chaud, le laisser refroidir avant de le ranger. Ne pas le stocker sous −20 °C ni au-dessus de +70 °C.",
    ],
    donts: [
      { title: "Ne pas laver au jet ni aux détergents agressifs", desc: "La notice interdit le jet d’eau et les produits agressifs. Débrancher, chiffon humide, ouïes au pinceau, contacts à la brosse souple." },
      { title: "Ne pas couvrir ni utiliser dehors", desc: "Intérieur sec seulement. Ne pas recouvrir le boîtier pendant la charge." },
      { title: "LED rouge clignotante", desc: "Pas de contact électrique, ou défaut du chargeur. Retirer la batterie, nettoyer les contacts, réinsérer. Si ça continue : ne plus utiliser et voir un revendeur STIHL." },
      { title: "Ne pas ouvrir le chargeur", desc: "Aucune réparation par l’utilisateur. Odeur ou fumée anormale : débrancher." },
    ],
    tableTitle: "3. Entretien du chargeur (notice AL 301 / AL 501)",
    tableHeaders: ["Quand", "Geste", "Source"],
    tableRows: [
      ["Avant chaque charge", "Contrôle visuel, ouïes libres, câble intact", "Notice, mise en route"],
      ["Si les contacts sont sales", "Brosse ou pinceau souple, chargeur débranché", "Tableau de dépannage"],
      ["Ouïes", "Pinceau, jamais au jet", "Chapitre nettoyage"],
      ["Stockage", "Propre, sec, local fermé, câble enroulé", "Chapitre rangement"],
    ],
    checklist: [
      "Prise et câble sans blessure, local sec",
      "Ouïes de ventilation dégagées",
      "Batterie compatible AK, AP ou AR",
      "Charge non lancée en dessous de 5 °C si on vise le rendement conseillé",
      "Fiche retirée avant de ranger le chargeur",
    ],
  },
  {
    id: "ra110",
    slug: "stihl-ra-110",
    badge: "Accessoire • RE",
    title: "Nettoyeur de surface STIHL RA 110",
    subtitle: "Accessoire rotatif pour surfaces planes, uniquement avec un nettoyeur STIHL RE ou REA dont la pression et la température ne dépassent pas celles marquées sur l’accessoire.",
    kpis: [
      { label: "Usage", value: "Surfaces planes", sub: "et verticales carrelées, notice RA" },
      { label: "Machine", value: "RE / REA", sub: "p max et t max à respecter" },
      { label: "Buse RE 150", value: "Noire", sub: "notice : RE 150 / 150 PLUS" },
      { label: "Nettoyage", value: "Chiffon humide", sub: "buses à l’eau claire" },
    ],
    svg: spareSvg,
    stepTitles: ["Avant le passage", "Pendant", "Après"],
    before: [
      "Choisir la buse indiquée pour la machine. La notice du RA 90 / RA 110 associe la buse noire aux RE 150, 150 PLUS, 170 et 170 PLUS. Une mauvaise buse peut endommager le nettoyeur.",
      "La pression (p max) et la température (t max) du RE ne doivent pas dépasser celles inscrites sur l’accessoire.",
      "Retirer les objets de la zone. Régler la pression pour ne pas abîmer le support, d’abord sur un endroit peu visible.",
    ],
    during: [
      "Garder le patin au contact de la surface. Ne pas passer la main dessous.",
      "Avancer lentement, de façon régulière. Sur un mur carrelé, tenir l’accessoire comme le montre la notice, pouce autour de la poignée.",
      "Si des graviers s’accumulent sous le carter : l’incliner brièvement jusqu’à environ 45° pour les évacuer, puis reposer à plat.",
    ],
    after: [
      "Couper le RE, presser la gâchette pour purger la pression, verrouiller la gâchette, puis démonter.",
      "Nettoyer le corps au chiffon humide. Déposer les buses, les rincer à l’eau courante et les sécher. Buse bouchée : aiguille de nettoyage du nettoyeur STIHL utilisé.",
      "Rincer et sécher le porte-buses. Ranger l’accessoire sans écraser les brosses.",
    ],
    donts: [
      { title: "Ne pas glisser la main sous le carter", desc: "Le jet tourne sous la cloche. La notice l’interdit explicitement." },
      { title: "Ne pas décoller l’accessoire de la surface", desc: "Il doit rester en contact, sinon les projections partent sur le côté." },
      { title: "Ne pas dépasser p max et t max", desc: "Ces valeurs sont gravées sur l’accessoire, pas à estimer." },
      { title: "Ne pas forcer avec une buse bouchée", desc: "Les orifices sont très fins. Les nettoyer dès qu’ils se bouchent, machine arrêtée et pression purgée." },
    ],
    tableTitle: "3. Entretien (notice RA 90 / RA 110)",
    tableHeaders: ["Pièce", "Geste", "Quand"],
    tableRows: [
      ["Corps", "Chiffon humide", "Après usage"],
      ["Buses", "Dépose, rinçage, séchage ; aiguille si bouchage", "Dès que le jet faiblit"],
      ["Porte-buses", "Rinçage à l’eau claire puis chiffon", "Avec les buses"],
      ["Brosses", "Stockage sans les écraser", "Rangement"],
    ],
    checklist: [
      "Buse noire si le RE est un 150 PLUS, sinon relire le tableau de la notice",
      "p max et t max de l’accessoire non dépassés",
      "Zone débarrassée, essai sur un coin discret",
      "Pression purgée avant de démonter les buses",
      "Brosses libres au rangement",
    ],
  },
);

export function listStihlTools(): StihlTool[] {
  return tools.map((tool) => {
    const care = stihlCareBySlug[tool.slug];
    if (!care) throw new Error(`Fiche entretien manquante : ${tool.slug}`);
    return { ...tool, care };
  });
}

export function getStihlTool(slug: string): StihlTool | undefined {
  return listStihlTools().find((tool) => tool.slug === slug);
}
