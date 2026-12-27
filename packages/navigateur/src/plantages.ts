import type { Plantage } from '@foliii/protocol';

/**
 * Un jeu qui plante sur l'appareil d'un enfant, l'admin le voit (demande de Fabio, 27 décembre
 * 2026 ; docs/decisions/0020-plantages.md). Écouté avant tout le reste : ce fichier ne charge rien,
 * et ne doit jamais planter lui-même.
 *
 * Rien sur le joueur : ni pseudo, ni identifiant, ni ce qu'il a écrit. Le rapport attend sur
 * l'appareil et part quand il y a Internet et un compte.
 */
const CLE = 'foliii.plantages.v1';
const CLE_COMPTE = 'foliii.compte.v1';
/** Sans Internet, on garde les derniers. */
const FILE_MAX = 20;
const VUS_MAX = 100;
/** Une page très abîmée ne remplit pas la file à elle seule. */
const PAR_PAGE = 5;
const MESSAGE_MAX = 300;
const LIGNES_MAX = 6;
/** Le jeu passe d'abord. */
const ATTENTE_MS = 2000;

type Stockage = Pick<Storage, 'getItem' | 'setItem'>;
interface Carnet {
  /** Plantages déjà arrivés sur cet appareil. */
  vus: string[];
  file: Plantage[];
}

function lire(stockage: Stockage): Carnet {
  try {
    const lu = JSON.parse(stockage.getItem(CLE) ?? 'null') as Partial<Carnet> | null;
    return {
      vus: Array.isArray(lu?.vus) ? lu.vus : [],
      file: Array.isArray(lu?.file) ? lu.file : [],
    };
  } catch {
    return { vus: [], file: [] };
  }
}

function ecrire(stockage: Stockage, carnet: Carnet): boolean {
  try {
    stockage.setItem(CLE, JSON.stringify(carnet));
    return true;
  } catch {
    return false;
  }
}

function lirePseudo(stockage: Stockage): string {
  try {
    const compte = JSON.parse(stockage.getItem(CLE_COMPTE) ?? 'null') as {
      joueur?: { pseudo?: unknown };
    } | null;
    const pseudo = compte?.joueur?.pseudo;
    return typeof pseudo === 'string' ? pseudo : '';
  } catch {
    return '';
  }
}

/** Une lettre ou un chiffre, accents compris (`\b` ne connaît pas le « é » de Zoé). */
const SEPARE = '[^\\p{L}\\p{N}]';
/** Le mot entier : effacer « Max » dans « Maximum » le ferait deviner. */
function sansPseudo(texte: string, pseudo: string): string {
  if (!pseudo) return texte;
  const mot = pseudo.replace(/[.*+?^${}()|[\]\\/-]/g, '\\$&').replace(/\\-/g, '-');
  return texte.replace(new RegExp(`(^|${SEPARE})${mot}(?=$|${SEPARE})`, 'gu'), '$1…');
}

/**
 * Le message sans ce qui peut venir du joueur : pseudo, texte cité, code, jeton, adresse. Entre
 * guillemets simples, un nom du code (« reading 'wind' ») reste : c'est lui qui dit quoi réparer.
 */
export function nettoyer(nom: string, message: string, pseudo: string): string {
  // Un JSON illisible cite des bouts de ce qu'il lisait : une sauvegarde, un message.
  const propre = /JSON/.test(message)
    ? 'JSON illisible'
    : sansPseudo(message, pseudo)
        // Le nom du fichier, sans l'empreinte qui change à chaque version : la trace la donne.
        .replace(/(?:https?|blob):[^\s)']*\/([\w.-]*)[^\s)']*/g, (_, fichier: string) =>
          fichier.replace(/-[\w-]{8}(\.\w+)$/, '$1'),
        )
        .replace(/"[^"]*("|$)/g, '"…"')
        .replace(/`[^`]*(`|$)/g, '`…`')
        .replace(/«[^»]*(»|$)/g, '«…»')
        .replace(/(^|[^\w])'([^'\n]*)'/g, (tout, avant: string, dedans: string) =>
          /^[\w.$-]*$/.test(dedans) ? tout : `${avant}'…'`,
        )
        .replace(/\S+@\S+/g, '…')
        .replace(/\b[0-9a-f]{8}-[0-9a-f-]{27}\b/gi, '…')
        .replace(/\b[A-Z0-9]{4,}(?:-[A-Z0-9]{4,})+\b/g, '…')
        .replace(/[\w-]{32,}/g, '…');
  const net = `${nom}: ${propre}`
    .replace(/[\p{Cc}\p{Cs}]+/gu, ' ')
    .trim()
    .slice(0, MESSAGE_MAX);
  // Un émoji coupé en deux ne s'enregistre pas.
  return net.replace(/\p{Cs}$/u, '');
}

const LIGNE = /((?:[a-z-]+:)+\/\/[^\s)?#]*)(?:[?#][^\s:)]*)?:(\d+):(\d+)/g;

/**
 * Où dans le code : « index-B3xk.js:1:84233 », une ligne par appel (l'empreinte du fichier dit la
 * version). null : ce n'est pas notre code, mais une extension du navigateur.
 */
export function lireTrace(pile: string, origine: string): string | null {
  const lignes = [...pile.matchAll(LIGNE)];
  const anotre = (adresse: string) => adresse.replace(/^blob:/, '').startsWith(`${origine}/`);
  if (lignes[0] && !anotre(lignes[0][1]!)) return null;
  return lignes
    .filter(([, adresse]) => anotre(adresse!))
    .slice(0, LIGNES_MAX)
    .map(([, adresse, l, c]) => {
      const fichier = adresse!
        .split('/')
        .pop()!
        .replace(/[^\w.-]/g, '');
      return `${fichier.slice(-60) || 'page'}:${l}:${c}`;
    })
    .join('\n');
}

/** iPhone, tablette Android… et le navigateur : assez pour refaire la panne, pas pour reconnaître. */
export function lireAppareil(
  ua: string,
  doigts: number,
): Pick<Plantage, 'appareil' | 'navigateur'> {
  const appareil = /iPhone|iPod/.test(ua)
    ? 'iphone'
    : // Un iPad se présente comme un Mac, mais un Mac n'a pas d'écran tactile.
      /iPad/.test(ua) || (/Macintosh/.test(ua) && doigts > 1)
      ? 'ipad'
      : /Android/.test(ua)
        ? /Mobile/.test(ua)
          ? 'telephoneAndroid'
          : 'tabletteAndroid'
        : 'ordinateur';
  const navigateur = /Edg|EdgiOS/.test(ua)
    ? 'edge'
    : /SamsungBrowser/.test(ua)
      ? 'samsung'
      : /Firefox|FxiOS/.test(ua)
        ? 'firefox'
        : /Chrome|CriOS/.test(ua)
          ? 'chrome'
          : /Safari|AppleWebKit/.test(ua)
            ? 'safari'
            : 'autre';
  return { appareil, navigateur };
}

/** Un réseau coupé, un son refusé avant le premier toucher : le jeu continue, rien n'a planté. */
const SANS_GRAVITE =
  /^(?:AbortError|TimeoutError|NotAllowedError|NetworkError)\b|Failed to fetch$|Load failed$|NetworkError when|network connection was lost|ResizeObserver loop|^Error: Script error|^InvalidStateError\b.*\baudio\b/i;
/** Un morceau du jeu n'est pas arrivé : vraie panne seulement si le site répond. */
const MORCEAU_PERDU =
  /dynamically imported module|Importing a module script failed|Unable to preload/;

/** Ce qui a été lancé : une erreur, ou n'importe quoi d'autre. */
function decrire(quoi: unknown): { nom: string; message: string; pile: string } | null {
  if (typeof quoi === 'string') return { nom: 'Error', message: quoi, pile: '' };
  if (!quoi || typeof quoi !== 'object') return null;
  const { name, message, stack } = quoi as Partial<Record<'name' | 'message' | 'stack', unknown>>;
  if (typeof message !== 'string') return null;
  // La pile de Chrome commence par le message, qui peut citer d'autres adresses.
  const pile = typeof stack === 'string' ? stack.replace(message, '') : '';
  return { nom: typeof name === 'string' && name ? name : 'Error', message, pile };
}

interface Options {
  /** L'id du jeu, ou « accueil ». */
  jeu: string;
  page?: Window;
  stockage?: () => Stockage;
  leFetch?: typeof fetch;
}

/**
 * À appeler en tout premier. Rend `ouvert`, à appeler quand le jeu est chargé : un plantage d'avant,
 * ou d'avant le premier toucher, est arrivé « en s'ouvrant ».
 */
export function guetterPlantages({
  jeu,
  page = window,
  stockage: ouvrirStockage = () => page.localStorage,
  leFetch = (...a) => fetch(...a),
}: Options): { ouvert: () => void } {
  let charge = false;
  let touche = false;
  let attente: ReturnType<typeof setTimeout> | undefined;
  const dejaIci = new Set<string>();

  let enCours = false;
  /** Un seul envoi à la fois : sur un réseau lent, le même rapport partirait deux fois. */
  const envoyer = async (): Promise<void> => {
    if (enCours) return prevoir();
    enCours = true;
    try {
      await vider();
    } finally {
      enCours = false;
    }
  };
  const vider = async (): Promise<void> => {
    const stockage = ouvrirStockage();
    if (!lire(stockage).file.length) return;
    const { ServeurJoueur } = await import('./compte');
    const serveur = new ServeurJoueur(stockage, leFetch, '/api');
    for (let i = 0; i < FILE_MAX; i++) {
      const [premier] = lire(stockage).file;
      if (!premier) return;
      const r = await serveur.appel('POST', 'plantages', premier);
      // 400 : le serveur n'en voudra jamais, le garder bloquerait les suivants.
      if (r?.statut !== 200 && r?.statut !== 400) return;
      // Celui-là, et pas le premier : un autre onglet a pu vider la file entre-temps.
      const { vus, file } = lire(stockage);
      const parti = JSON.stringify(premier);
      const reste = file.filter((p) => JSON.stringify(p) !== parti);
      if (!ecrire(stockage, { vus, file: reste })) return;
    }
  };
  const prevoir = (): void => {
    clearTimeout(attente);
    attente = setTimeout(() => void envoyer().catch(() => undefined), ATTENTE_MS);
  };

  const noter = async (quoi: unknown, ailleurs = ''): Promise<void> => {
    const lu = decrire(quoi);
    if (!lu) return;
    const stockage = ouvrirStockage();
    const message = nettoyer(lu.nom, lu.message, lirePseudo(stockage));
    if (SANS_GRAVITE.test(message)) return;
    const trace = lireTrace(lu.pile || ailleurs, page.location.origin);
    if (trace === null) return;
    const moment = charge && touche ? 'partie' : 'ouverture';
    const cle = `${jeu} ${moment} ${message}`;
    // Une panne qui revient à chaque image ne compte qu'une fois par visite.
    if (dejaIci.has(cle) || dejaIci.size >= PAR_PAGE) return;
    dejaIci.add(cle);
    const le = new Date().toISOString();
    if (MORCEAU_PERDU.test(message) && !(await leFetch('/api/health').then((r) => r.ok))) return;
    const { vus, file } = lire(stockage);
    const { userAgent, maxTouchPoints } = page.navigator;
    const plantage: Plantage = {
      ...{ jeu, moment, message, trace },
      ...lireAppareil(userAgent, maxTouchPoints),
      neuf: !vus.includes(cle),
      le,
    };
    ecrire(stockage, {
      vus: [...vus.filter((v) => v !== cle), cle].slice(-VUS_MAX),
      file: [...file, plantage].slice(-FILE_MAX),
    });
    prevoir();
  };
  const sansBruit = (fait: Promise<void>) => void fait.catch(() => undefined);

  page.addEventListener('error', (e) => {
    // Une image ou un son qui manque arrive aussi ici, sans erreur ni message.
    if (!e.message && !e.error) return;
    sansBruit(noter(e.error ?? e.message, `${e.filename}:${e.lineno}:${e.colno}`));
  });
  page.addEventListener('unhandledrejection', (e) => sansBruit(noter(e.reason)));
  page.addEventListener(
    'pointerdown',
    () => {
      touche = charge;
    },
    { capture: true, passive: true },
  );
  page.addEventListener('keydown', () => (touche = charge), { capture: true });
  // Ce qu'une visite d'avant, ou un autre jeu, n'a pas pu envoyer.
  prevoir();
  return {
    ouvert: () => {
      charge = true;
    },
  };
}
