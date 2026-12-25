import {
  ABYSSES,
  ALGUES,
  COURANTS,
  CRIQUE,
  EPAVE,
  PALAIS,
  PORT,
  RECIF,
  SOL,
  type Niveau,
} from '../regles';
import { remplir, semer, type Theme } from './decor';
import type { NomSprite } from './sprites';
import { taille } from './sprites';

type Nom = NomSprite | `-${NomSprite}`;
/** Une partie du niveau : d'où, jusqu'où, un objet tous les combien de pixels, et lesquels. */
type Partie = [de: number, a: number, pas: number, ...noms: Nom[]];

/** Tous les niveaux de la mer partagent leurs dessins ; chacun a ses lieux et ses lumières. */
function sousLEau(
  n: Niveau,
  parties: Partie[],
  loin: [grands: NomSprite[], petits: NomSprite[]],
  ambiances: Theme['ambiances'],
  soleil: number,
  nuits?: Theme['nuits'],
): Theme {
  // Rien au-dessus d'une faille ni devant une source : elles doivent sauter aux yeux.
  const trous = [...n.boue, ...(n.souffles ?? []).map((x) => ({ x: x - 16, l: 32 }))];
  return {
    lointains: [
      {
        nom: 'fonds-marins',
        vitesse: 0.2,
        y: SOL + 4 - taille('fonds-marins').h,
        decalage: n.longueur % 500,
      },
    ],
    sol: { nom: 'sol-mer', dessus: 16 },
    passerelle: { nom: 'nenuphar-pendu', dessus: 86, coupe: 60, suspendue: true },
    barricade: 'barricade-mer',
    flaque: ['#0b3a52', '#0f4a60', '#5c98a0'],
    wagon: 'tortue',
    pendu: 'boule-pics',
    neige: false,
    chauvesSouris: false,
    eau: soleil,
    ...(nuits && { nuits }),
    // L'eau est très claire : il faut une teinte franche pour changer d'endroit.
    ambiances: ambiances.map(({ x, c: [r, v, b, a] }) => ({
      x,
      c: [r, v, b, Math.min(0.5, a * 1.6)],
    })),
    milieu: [
      ...semer(loin[0], 128, SOL - 20, n.longueur * 0.55, 40),
      ...semer(loin[1], 92, SOL - 8, n.longueur * 0.55, 96),
      ...semer(['bancs-poissons'], 370, SOL - 172, n.longueur * 0.55, 210),
      ...semer(['bancs-poissons'], 530, SOL - 226, n.longueur * 0.55, 420),
    ],
    proche: parties.flatMap(([de, a, pas, ...noms]) => remplir(trous, de, a, pas, ...noms)),
    avant: semer(['avant-algues', 'avant-coraux', 'avant-ancre'], 640, 0, n.longueur * 1.6, 260),
  };
}

const RECIF_FETE: Nom[] = ['corail-orange', 'amplis-coraux', 'corail-tubes', 'coffre-mais'];
const JARDIN_CORAIL: Nom[] = [
  'anemones',
  'corail-orange',
  'varech',
  '-corail-tubes',
  'perle-geante',
];

export const THEME_RECIF = sousLEau(
  RECIF,
  [
    [80, 1400, 84, 'maison-bidons', 'corail-orange', 'anemones', 'amplis-coraux', '-corail-tubes'],
    [1420, 2060, 88, ...RECIF_FETE, 'lampe-abysse'],
    [2080, 3020, 78, ...JARDIN_CORAIL],
    [3040, 3700, 88, 'amplis-coraux', 'coffre-mais', '-corail-orange', 'huitre-lueur'],
    [3720, 5160, 82, 'corail-tubes', 'maison-bidons', 'varech', 'anemones', '-corail-orange'],
    [5200, RECIF.longueur, 86, 'amplis-coraux', 'lampe-abysse', 'corail-orange', '-amplis-coraux'],
  ],
  [
    ['arche-corail', 'corail-bleu', 'cuve-hublot', 'algues-hautes', 'corail-bleu'],
    ['etoiles-mer', 'corail-cerveau', 'coquillage', 'corail-cerveau'],
  ],
  [
    { x: 0, c: [0, 150, 170, 0.14] },
    { x: 2000, c: [0, 150, 170, 0.14] },
    { x: 2400, c: [230, 90, 130, 0.16] },
    { x: 3000, c: [230, 90, 130, 0.16] },
    { x: 3800, c: [255, 170, 60, 0.13] },
    { x: 4900, c: [255, 170, 60, 0.13] },
    { x: 5400, c: [130, 60, 190, 0.22] },
  ],
  0.2,
);

export const THEME_ALGUES = sousLEau(
  ALGUES,
  [
    [80, 1460, 66, 'varech', 'varech', 'anemones', '-varech', 'tonneaux-mer'],
    [1480, 2060, 82, 'varech', 'amplis-coraux', '-varech', 'huitre-lueur'],
    [2080, 3400, 62, 'varech', '-varech', 'oeufs-fenouil', 'varech', 'cristaux-mer'],
    [3420, 4000, 82, 'lampe-abysse', 'varech', 'amplis-coraux', '-varech'],
    [4020, 5760, 64, 'varech', 'ancre-rouille', '-varech', 'varech', 'huitre-lueur'],
    [5800, ALGUES.longueur, 80, 'varech', 'amplis-coraux', 'cristaux-mer', '-varech'],
  ],
  [
    ['algues-hautes', 'algues-hautes', 'arche-corail', 'algues-hautes', 'cuve-hublot'],
    ['algues-hautes', 'corail-cerveau', 'algues-hautes', 'etoiles-mer'],
  ],
  [
    { x: 0, c: [20, 130, 90, 0.22] },
    { x: 1900, c: [20, 130, 90, 0.22] },
    { x: 2400, c: [10, 80, 60, 0.4] },
    { x: 3300, c: [10, 80, 60, 0.4] },
    { x: 4000, c: [110, 150, 20, 0.26] },
    { x: 5400, c: [110, 150, 20, 0.26] },
    { x: 5900, c: [10, 60, 90, 0.4] },
  ],
  0.15,
);

export const THEME_CRIQUE = sousLEau(
  CRIQUE,
  [
    [80, 1420, 82, 'perle-geante', 'anemones', 'coffre-mais', '-perle-geante', 'corail-tubes'],
    [1440, 2040, 86, 'huitre-lueur', 'amplis-coraux', 'perle-geante', 'coffre-mais'],
    [2060, 3060, 78, 'corail-orange', 'perle-geante', '-huitre-lueur', 'anemones'],
    [3080, 3900, 86, 'amplis-coraux', 'perle-geante', 'coffre-mais', '-corail-orange'],
    [
      3920,
      6060,
      80,
      'coffre-mais',
      'huitre-lueur',
      'corail-tubes',
      'perle-geante',
      'proue-carotte',
    ],
    [6100, CRIQUE.longueur, 84, 'coffre-mais', 'amplis-coraux', 'perle-geante', '-amplis-coraux'],
  ],
  [
    ['arche-corail', 'corail-bleu', 'arche-corail', 'phare-englouti', 'corail-bleu'],
    ['coquillage', 'etoiles-mer', 'coquillage', 'corail-cerveau'],
  ],
  [
    { x: 0, c: [240, 120, 170, 0.16] },
    { x: 1900, c: [240, 120, 170, 0.16] },
    { x: 2500, c: [60, 120, 230, 0.2] },
    { x: 3600, c: [60, 120, 230, 0.2] },
    { x: 4400, c: [255, 190, 90, 0.16] },
    { x: 5600, c: [255, 190, 90, 0.16] },
    { x: 6200, c: [150, 20, 90, 0.32] },
  ],
  0.18,
);

export const THEME_EPAVE = sousLEau(
  EPAVE,
  [
    [
      80,
      1440,
      84,
      'proue-carotte',
      'tonneaux-mer',
      'mat-dechire',
      '-ancre-rouille',
      'canon-corail',
    ],
    [1460, 2060, 86, 'amplis-coraux', 'coffre-mais', 'mat-dechire', 'tonneaux-mer'],
    [2080, 3200, 78, 'canon-corail', 'lampe-abysse', 'tonneaux-mer', '-mat-dechire', 'scaphandre'],
    [3220, 3880, 86, 'amplis-coraux', '-canon-corail', 'coffre-mais', 'mat-dechire'],
    [3900, 5980, 80, 'mat-dechire', 'lampe-abysse', '-proue-carotte', 'tonneaux-mer', 'scaphandre'],
    [6020, EPAVE.longueur, 84, 'amplis-coraux', 'lampe-abysse', 'coffre-mais', '-amplis-coraux'],
  ],
  [
    ['barque-mer', 'phare-englouti', 'algues-hautes', 'barque-mer', 'cuve-hublot'],
    ['barque-mer', 'corail-cerveau', 'etoiles-mer', 'coquillage'],
  ],
  [
    { x: 0, c: [20, 60, 90, 0.34] },
    { x: 1900, c: [20, 60, 90, 0.34] },
    { x: 2300, c: [90, 50, 10, 0.34] },
    { x: 3200, c: [90, 50, 10, 0.34] },
    { x: 4100, c: [30, 90, 80, 0.36] },
    { x: 5500, c: [30, 90, 80, 0.36] },
    { x: 6000, c: [110, 40, 20, 0.34] },
  ],
  0.06,
  [{ x: 3960, l: 1700 }],
);

export const THEME_COURANTS = sousLEau(
  COURANTS,
  [
    [80, 1460, 82, 'anemones', 'varech', 'corail-orange', 'ancre-rouille', '-varech'],
    [1480, 2060, 86, 'amplis-coraux', 'corail-tubes', 'scaphandre', 'varech'],
    [2080, 3120, 76, 'varech', 'corail-tubes', '-varech', 'anemones'],
    [3140, 4010, 84, 'maison-bidons', 'amplis-coraux', 'tonneaux-mer', 'lampe-abysse'],
    [6440, 7300, 82, 'corail-orange', 'maison-bidons', '-varech', 'ancre-rouille'],
    [
      7320,
      COURANTS.longueur,
      84,
      'amplis-coraux',
      'lampe-abysse',
      'corail-tubes',
      '-amplis-coraux',
    ],
  ],
  [
    ['corail-bleu', 'algues-hautes', 'arche-corail', 'phare-englouti', 'algues-hautes'],
    ['corail-cerveau', 'algues-hautes', 'etoiles-mer'],
  ],
  [
    { x: 0, c: [0, 110, 210, 0.2] },
    { x: 1900, c: [0, 110, 210, 0.2] },
    { x: 2300, c: [0, 180, 160, 0.2] },
    { x: 3500, c: [0, 180, 160, 0.2] },
    // En sous-marin : du bleu profond au couchant.
    { x: 4300, c: [20, 50, 190, 0.3] },
    { x: 5400, c: [120, 50, 170, 0.28] },
    { x: 6400, c: [255, 130, 70, 0.2] },
    { x: 7400, c: [255, 130, 70, 0.2] },
  ],
  0.18,
);

export const THEME_PORT = sousLEau(
  PORT,
  [
    [
      80,
      1440,
      84,
      'maison-bidons',
      'tonneaux-mer',
      'lampe-abysse',
      '-canon-corail',
      'maison-bidons',
    ],
    [1460, 2060, 86, 'amplis-coraux', 'canon-corail', 'tonneaux-mer', 'scaphandre'],
    [2080, 3160, 80, 'ancre-rouille', 'maison-bidons', 'lampe-abysse', '-tonneaux-mer'],
    [3180, 3900, 86, 'amplis-coraux', 'canon-corail', '-maison-bidons', 'scaphandre'],
    [
      3920,
      6560,
      82,
      'maison-bidons',
      'canon-corail',
      'lampe-abysse',
      '-ancre-rouille',
      'mat-dechire',
    ],
    [6600, PORT.longueur, 84, 'canon-corail', 'amplis-coraux', 'lampe-abysse', '-canon-corail'],
  ],
  [
    ['phare-englouti', 'cuve-hublot', 'barque-mer', 'cuve-hublot', 'phare-englouti'],
    ['barque-mer', 'cuve-hublot', 'coquillage', 'corail-cerveau'],
  ],
  [
    { x: 0, c: [30, 80, 130, 0.3] },
    { x: 1900, c: [30, 80, 130, 0.3] },
    { x: 2400, c: [190, 100, 20, 0.24] },
    { x: 3600, c: [190, 100, 20, 0.24] },
    { x: 4400, c: [20, 100, 100, 0.34] },
    { x: 5800, c: [20, 100, 100, 0.34] },
    { x: 6500, c: [150, 30, 20, 0.3] },
  ],
  0.08,
);

export const THEME_ABYSSES = sousLEau(
  ABYSSES,
  [
    [80, 1420, 80, 'cristaux-mer', 'fumeur', 'huitre-lueur', '-lampe-abysse', 'oeufs-fenouil'],
    [1440, 2060, 84, 'amplis-coraux', 'cristaux-mer', 'fumeur', 'lampe-abysse'],
    [2080, 3340, 72, 'cristaux-mer', 'oeufs-fenouil', '-cristaux-mer', 'huitre-lueur'],
    [3360, 3980, 84, 'fumeur', 'amplis-coraux', 'scaphandre', 'cristaux-mer'],
    [4000, 6360, 78, 'fumeur', 'cristaux-mer', 'colonne-fenouil', '-lampe-abysse', 'oeufs-fenouil'],
    [6400, ABYSSES.longueur, 82, 'cristaux-mer', 'amplis-coraux', 'fumeur', 'lampe-abysse'],
  ],
  [
    ['arche-corail', 'corail-bleu', 'phare-englouti', 'arche-corail'],
    ['corail-cerveau', 'corail-bleu', 'coquillage'],
  ],
  [
    { x: 0, c: [10, 20, 80, 0.42] },
    { x: 1900, c: [10, 20, 80, 0.42] },
    { x: 2500, c: [90, 10, 110, 0.38] },
    { x: 3500, c: [90, 10, 110, 0.38] },
    { x: 4300, c: [0, 70, 80, 0.44] },
    { x: 5800, c: [0, 70, 80, 0.44] },
    { x: 6500, c: [130, 40, 10, 0.34] },
  ],
  0,
  [
    { x: 380, l: 980 },
    { x: 2060, l: 1240 },
    { x: 4060, l: 2200 },
  ],
);

export const THEME_PALAIS = sousLEau(
  PALAIS,
  [
    [80, 1420, 82, 'colonne-fenouil', 'cristaux-mer', '-colonne-fenouil', 'perle-geante'],
    [1440, 2060, 84, 'colonne-fenouil', 'amplis-coraux', 'coffre-mais', 'lampe-abysse'],
    [2080, 3200, 76, 'oeufs-fenouil', 'colonne-fenouil', 'huitre-lueur', '-colonne-fenouil'],
    [3220, 4000, 84, 'amplis-coraux', 'colonne-fenouil', 'lampe-abysse', 'scaphandre'],
    [4020, 5320, 78, 'colonne-fenouil', 'cristaux-mer', 'oeufs-fenouil', '-lampe-abysse'],
    [5340, 6060, 84, 'colonne-fenouil', 'amplis-coraux', '-colonne-fenouil', 'coffre-mais'],
    [6080, 7860, 78, 'oeufs-fenouil', 'colonne-fenouil', 'fumeur', 'cristaux-mer', 'lampe-abysse'],
    [
      7900,
      PALAIS.longueur,
      80,
      'colonne-fenouil',
      'amplis-coraux',
      'oeufs-fenouil',
      'cristaux-mer',
    ],
  ],
  [
    ['arche-corail', 'colonne-fenouil', 'corail-bleu', 'colonne-fenouil', 'arche-corail'],
    ['colonne-fenouil', 'corail-cerveau', 'algues-hautes', 'coquillage'],
  ],
  [
    { x: 0, c: [40, 130, 90, 0.26] },
    { x: 1900, c: [40, 130, 90, 0.26] },
    { x: 2400, c: [70, 30, 150, 0.34] },
    { x: 3600, c: [70, 30, 150, 0.34] },
    { x: 4400, c: [0, 90, 130, 0.34] },
    { x: 5600, c: [0, 90, 130, 0.34] },
    { x: 6300, c: [140, 110, 0, 0.28] },
    { x: 7400, c: [140, 110, 0, 0.28] },
    { x: 7900, c: [90, 10, 90, 0.4] },
  ],
  0.07,
);
