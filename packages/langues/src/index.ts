/**
 * Les langues de Foliii (demande de Fabio, 25 décembre 2026) : français, anglais, allemand,
 * portugais et turc, pour tous les jeux.
 *
 * Le code et les textes restent en français : la phrase française EST la clé du dictionnaire
 * (`src/textes/<langue>/<jeu>.json`). Une phrase sans traduction s'affiche en français.
 *
 * La langue ne change jamais en route : `page.ts` charge le dictionnaire AVANT le code du jeu, et
 * choisir une autre langue recharge la page. Les constantes de textes se traduisent donc une seule
 * fois, à leur création, avec `traduire`. Côté serveur et dans les tests, tout reste en français.
 */
export const LANGUES = ['fr', 'en', 'de', 'pt', 'tr'] as const;
export type Langue = (typeof LANGUES)[number];

/** Le nom de chaque langue, dans cette langue. Jamais traduit. */
export const NOMS_LANGUES: Readonly<Record<Langue, string>> = {
  fr: 'Français',
  en: 'English',
  de: 'Deutsch',
  pt: 'Português',
  tr: 'Türkçe',
};

/** Pour les nombres, les dates et les pluriels : le portugais est celui du Portugal. */
export const LOCALES: Readonly<Record<Langue, string>> = {
  fr: 'fr-FR',
  en: 'en-GB',
  de: 'de-DE',
  pt: 'pt-PT',
  tr: 'tr-TR',
};

export type Dictionnaire = Readonly<Record<string, string>>;

let actuelle: Langue = 'fr';
let dictionnaire: Dictionnaire = {};
let temoin: ((texte: string) => void) | null = null;

export const langue = (): Langue => actuelle;

/** À appeler avant de charger les textes (voir `page.ts`). */
export function installer(l: Langue, d: Dictionnaire): void {
  actuelle = l;
  dictionnaire = d;
}

/** Pour les tests : prévient de chaque phrase à traduire. */
export function ecouter(recu: ((texte: string) => void) | null): void {
  temoin = recu;
}

const UNE_LETTRE = /\p{L}/u;

function chercher(texte: string): string {
  if (temoin && UNE_LETTRE.test(texte)) temoin(texte);
  return Object.hasOwn(dictionnaire, texte) ? dictionnaire[texte]! : texte;
}

/** Le pluriel suit la langue : en français, 0 est au singulier. */
const pluriels = new Map<Langue, Intl.PluralRules>();
function estSingulier(n: number): boolean {
  let regle = pluriels.get(actuelle);
  if (!regle) pluriels.set(actuelle, (regle = new Intl.PluralRules(LOCALES[actuelle])));
  return regle.select(n) === 'one';
}

/**
 * Remplit `{nom}`, `{n}`… et choisit entre deux formes selon un nombre : `{n|page|pages}` donne
 * « page » pour 1 et « pages » pour 4.
 */
export function remplir(
  modele: string,
  valeurs: Readonly<Record<string, string | number | undefined>>,
): string {
  return modele.replace(
    /\{(\w+)(?:\|([^|{}]*)\|([^|{}]*))?\}/g,
    (tout, cle: string, un?: string, plusieurs?: string) => {
      const valeur = valeurs[cle];
      if (valeur === undefined) return tout;
      if (un === undefined) return String(valeur);
      return estSingulier(Number(String(valeur).replace(/[^\d.-]/g, ''))) ? un : plusieurs!;
    },
  );
}

/** Une phrase, avec ses valeurs : `t('Encore {n} points', { n })`. */
export function t(
  texte: string,
  valeurs?: Readonly<Record<string, string | number | undefined>>,
): string {
  const traduit = chercher(texte);
  return valeurs ? remplir(traduit, valeurs) : traduit;
}

/** Les champs lus par le joueur, dans les listes qui mêlent textes et réglages. */
const CHAMPS_LUS: ReadonlySet<string> = new Set([
  'nom',
  'libelle',
  'titre',
  'lignes',
  'texte',
  'consigne',
  'attente',
  'bouton',
  'lieu',
  'particularite',
  'pitch',
  'pose',
  'achete',
  'accueil',
  'depart',
]);

/** Ce qui sort d'ici : jamais traduit deux fois quand une constante en contient une autre. */
const faits = new WeakSet<object>();

/** Rend l'objet lui-même quand rien n'a changé (toujours, en français). */
function visiter(valeur: unknown, champs: ReadonlySet<string> | null): unknown {
  if (typeof valeur === 'string') return champs ? valeur : chercher(valeur);
  if (!valeur || typeof valeur !== 'object' || faits.has(valeur)) return valeur;
  const liste = Array.isArray(valeur);
  if (!liste && Object.getPrototypeOf(valeur) !== Object.prototype) return valeur;
  let change = false;
  const paires = Object.entries(valeur).map(([cle, v]) => {
    const nouveau = visiter(v, champs?.has(cle) ? null : champs);
    change ||= nouveau !== v;
    return [cle, nouveau] as const;
  });
  const rendu = !change ? valeur : liste ? paires.map(([, v]) => v) : Object.fromEntries(paires);
  faits.add(rendu);
  return rendu;
}

/** Traduit toutes les phrases d'une constante de textes. */
export const traduire = <const T>(textes: T): T => visiter(textes, null) as T;

/** Traduit une liste de races, d'achats… : seulement ce qui se lit, jamais les identifiants. */
export const traduireListe = <const T>(liste: T): T => visiter(liste, CHAMPS_LUS) as T;

/** Les nombres comme on les écrit dans la langue du joueur. */
export const nombre = (n: number): string => new Intl.NumberFormat(LOCALES[actuelle]).format(n);

/** Un nom au milieu d'une phrase : sans majuscule, sauf en allemand où les noms la gardent. */
export const enPhrase = (nom: string): string =>
  actuelle === 'de' ? nom : nom.toLocaleLowerCase(LOCALES[actuelle]);

/** « Inès : bonjour » : le français met une espace avant les deux-points, les autres langues non. */
export const deuxPoints = (avant: string, apres = ''): string =>
  `${avant}${actuelle === 'fr' ? ' :' : ':'} ${apres}`.trimEnd();
