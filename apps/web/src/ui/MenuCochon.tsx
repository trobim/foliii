import { enPhrase } from '@foliii/langues';
import { useState, type CSSProperties, type Ref } from 'react';
import {
  FRUITS,
  LEGUMES,
  NEIGE,
  NOURRITURES,
  SEXES,
  TEXTES_AMIS,
  TEXTES_CACHE_CACHE,
  TEXTES_MARCHE,
  TEXTES_CULTURES,
  TEXTES_MONDES,
  TEXTES_NEIGE,
  estMondeAventure,
  TYPES,
  type Nourriture,
  type RecolteId,
  type SorteStock,
} from '@foliii/content';
import { compteurMenu, type ActionCochon, type Cochon, type Ferme } from '@foliii/game-core';
import { DessinCarotte } from '../minigames/Dessins';
import { BoutonRond } from './BoutonAction';
import {
  anglesSurArc,
  basDeLaCarte,
  boiteMenu,
  piecesMenu,
  placerEnEvitant,
  rayonXPourLargeur,
  pointSurCercle,
  type MesuresMenu,
  type Rect,
} from './geometrie';
import { ICONES_CULTURES, ICONES_MARCHE, Illustration } from './Illustrations';
import { Jauge } from './Jauge';
import { remplir, TI } from './textes';

/** Les boutons du menu en cercle (les soins ; les bébés se font au nid, plus ici). */
export type BoutonMenu = Nourriture['id'] | 'eau' | 'calin';
/** Le bouton mis en avant (étoile) : un soin, ou la récolte dont un cochon d'Inde a envie. */
export type BoutonConseille = BoutonMenu | RecolteId;

/**
 * Mesures du menu (px CSS), à garder d'accord avec style.css (.menu-cochon, .menu-carte) et
 * PLACE_MENU (scene/CameraLibre.tsx).
 */
export const MESURES_MENU: MesuresMenu = {
  rayon: 148,
  bouton: 64,
  largeurLibelle: 124,
  hauteurLibelle: 28,
  libellesDessous: true,
  carte: { largeur: 240, hauteur: 178 },
  ecart: 22,
};

/**
 * Ordre des boutons sur le cercle, dans le sens des aiguilles d'une montre depuis le haut à
 * droite ; les libellés les plus courts (Câlin, Eau) vont là où deux libellés se font face.
 */
export const ORDRE_MENU: readonly BoutonMenu[] = [
  'foin',
  'granules',
  'champignons-exotiques',
  'calin',
  'eau',
  'legumes',
];

/**
 * Six boutons de soin, avec une ouverture en haut pour la fiche (de 50° à 310°) : assez d'écart
 * pour le libellé en pastille sous chaque disque.
 */
export const ANGLES_MENU = anglesSurArc(6, 50, 310);

/**
 * Les boutons et leurs angles (les mêmes pour un bébé et pour un adulte). Avec `actions`
 * (`actionsCochon` de game-core), seuls ceux qui restent sont montrés, chacun à sa place
 * habituelle : après la mangeoire, Câlin ne saute pas ailleurs, il garde son angle.
 */
export function dispositionMenu(
  actions?: readonly ActionCochon[],
): { bouton: BoutonMenu; angle: number }[] {
  return ORDRE_MENU.map((bouton, i) => ({ bouton, angle: ANGLES_MENU[i] ?? 180 })).filter(
    (d) => !actions || actions.includes(d.bouton),
  );
}

/**
 * Places du cercle qu'une récolte du garde-manger prend, de la plus libre à la moins libre : d'abord
 * la place de l'ancien bouton Légumes (retiré du menu), puis celles des soins que la mangeoire et
 * l'abreuvoir font disparaître (Foin, Granulés, Eau), puis les autres (mode garde-manger seulement,
 * quand les récoltes prennent tout le cercle).
 */
const PLACES_PANIER: readonly BoutonMenu[] = [
  'legumes',
  'foin',
  'granules',
  'eau',
  'champignons-exotiques',
  'calin',
];

/** Une récolte du menu (légume ou fruit de `actionsCochon`) et son compteur (`compteurMenu`). */
export interface RecolteDuMenu {
  recolte: RecolteId;
  n: number;
}

/** Une récolte posée sur le cercle. */
export interface RecolteEnPlace extends RecolteDuMenu {
  angle: number;
}

const estRecolte = (a: string): a is RecolteId =>
  LEGUMES.some((l) => l.id === a) || FRUITS.some((f) => f.id === a);

/**
 * Les récoltes du menu de ce cochon d'Inde, dans l'ordre de `actionsCochon` (légumes, puis fruits
 * avec le verger), chacune avec son compteur du garde-manger. Avec `montrees`, seulement celles
 * qu'on a en stock et celles de `montrees` (0 compris : bouton grisé).
 */
export function recoltesDuMenu(
  ferme: Ferme,
  actions: readonly ActionCochon[],
  montrees?: ReadonlySet<string>,
): RecolteDuMenu[] {
  return actions
    .filter(estRecolte)
    .map((recolte) => ({ recolte, n: compteurMenu(ferme, recolte) ?? 0 }))
    .filter((r) => !montrees || r.n > 0 || montrees.has(r.recolte));
}

/** Les actions du menu qu'on a en stock (ou qui ne se comptent pas : foin, eau, câlin). */
export function sortesEnStock(ferme: Ferme, actions: readonly ActionCochon[]): Set<string> {
  return new Set(
    actions.filter((a) => a === 'eau' || a === 'calin' || compteurMenu(ferme, a) !== 0),
  );
}

/**
 * Le cercle avec les récoltes du garde-manger :
 * - les soins gardent toujours leur place ; les récoltes prennent les places libres, d'abord
 *   l'envie du moment (même à 0 : on voit ce qui manque), puis celles qu'on a, puis les autres ;
 * - s'il en reste qui n'ont pas de place, le bouton « Garde-manger » de la fiche (`bascule`) passe
 *   le cercle en mode garde-manger, où les récoltes (6 au plus) prennent les six places.
 * Pas d'inventaire permanent : le stock ne se voit qu'ici et sur la carte du garde-manger.
 */
export function dispositionAvecPanier(
  actions: readonly ActionCochon[] | undefined,
  recoltes: readonly RecolteDuMenu[],
  modePanier: boolean,
  envie: RecolteId | null = null,
  /** Ce qu'on avait à l'ouverture du menu : l'ordre ne change plus quand on donne le dernier. */
  auDepart?: ReadonlySet<string>,
): {
  soins: { bouton: BoutonMenu; angle: number }[];
  recoltes: RecolteEnPlace[];
  bascule: boolean;
} {
  const angleDe = (b: BoutonMenu) => ANGLES_MENU[ORDRE_MENU.indexOf(b)] ?? 180;
  const poser = (liste: readonly RecolteDuMenu[], places: readonly BoutonMenu[]) =>
    liste.slice(0, places.length).map((r, i) => ({ ...r, angle: angleDe(places[i]!) }));
  const soins = dispositionMenu(actions);
  if (recoltes.length === 0) return { soins, recoltes: [], bascule: false };
  if (modePanier) return { soins: [], recoltes: poser(recoltes, PLACES_PANIER), bascule: true };
  const libres = PLACES_PANIER.filter((p) => !soins.some((s) => s.bouton === p));
  const rang = (r: RecolteDuMenu) =>
    r.recolte === envie ? 0 : (auDepart ? auDepart.has(r.recolte) : r.n > 0) ? 1 : 2;
  const ordre = [...recoltes].sort((a, b) => rang(a) - rang(b));
  const posees = poser(ordre, libres);
  return { soins, recoltes: posees, bascule: posees.length < recoltes.length };
}

/** Nom et icône d'une récolte (LEGUMES ou FRUITS). */
export function recolteDe(id: RecolteId): { nom: string; emoji: string } {
  const r = LEGUMES.find((l) => l.id === id) ?? FRUITS.find((f) => f.id === id);
  return { nom: r?.nom ?? id, emoji: r?.emoji ?? '' };
}

/** Le centre du cercle est un peu sous le haut de la tête (au milieu du cochon d'Inde). */
const DECALAGE_CENTRE = 22;
/** Marge minimale entre le menu et les bords de l'écran. */
const MARGE_ECRAN = 8;
/** Le menu ne monte pas sur la ligne du haut (Piquou, titre, réglages). */
export const HAUT_RESERVE = 80;

/** Attribut des contrôles fixes que le menu ne doit jamais recouvrir. */
export const EVITE_MENU = 'data-evite-menu';
/**
 * Mode concentration (idée de Fabio) : classe de l'écran quand un menu est ouvert. Les coins
 * s'effacent, sauf celui qui porte le menu (`ZONE_ACTIVE`).
 */
export const CONCENTRATION = 'concentration';
export const ZONE_ACTIVE = 'zone-active';

/**
 * Le menu est une boîte réelle de la taille de l'anneau : son centre est à un rayon du coin.
 * Le rayon horizontal vit dans la variable CSS `--rayon-x-menu` : `placerMenu` le resserre sur un
 * petit téléphone (de `MESURES_MENU.rayon` jusqu'à `RAYON_X_MIN`) sans rendu React ; l'anneau
 * devient alors une ellipse, les hauteurs ne changent pas.
 */
const VAR_RAYON_X = '--rayon-x-menu';
const RAYON = MESURES_MENU.rayon;
/**
 * Rayon horizontal minimal : il reste 100 px entre le centre et le bord intérieur des disques de
 * côté (le cochon d'Inde tient dans l'anneau), et rien ne se chevauche (vérifié par les tests).
 */
export const RAYON_X_MIN = 132;

/** Position CSS d'un point de l'anneau (angle en degrés, 0 = en haut), qui suit `--rayon-x-menu`. */
function surAnneau(angle: number): { x: string; y: number } {
  const sinus = Math.round(Math.sin((angle * Math.PI) / 180) * 1e4) / 1e4;
  return {
    x: `calc(var(${VAR_RAYON_X}) * ${(1 + sinus).toString()})`,
    y: pointSurCercle(angle, RAYON).y + RAYON,
  };
}

/** Rectangles des contrôles fixes (Piquou, Réglages, cabane, Recentrer, « + »), en px du parent. */
export function obstaclesDuMenu(parent: HTMLElement): Rect[] {
  const p = parent.getBoundingClientRect();
  return [...parent.querySelectorAll<HTMLElement>(`[${EVITE_MENU}]`)].flatMap((el) => {
    // Mode concentration : les coins s'effacent pendant que la fiche est ouverte.
    if (el.closest(`.${CONCENTRATION} .zone-coin:not(.${ZONE_ACTIVE})`)) return [];
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return [];
    return [
      {
        gauche: r.left - p.left,
        droite: r.right - p.left,
        haut: r.top - p.top,
        bas: r.bottom - p.top,
      },
    ];
  });
}

/**
 * Pose le menu (directement dans le DOM, sans rendu React : appelé à chaque image où le cochon
 * d'Inde bouge à l'écran) autour du point donné, recalé pour ne jamais sortir de l'écran ni
 * recouvrir un contrôle fixe. Sans point (pas encore de position), le menu est centré.
 * La fiche et les libellés sont mesurés : la place réelle compte, pas la place maximale.
 */
export function placerMenu(el: HTMLElement | null, point: { x: number; y: number } | null) {
  const parent = el?.offsetParent as HTMLElement | null | undefined;
  if (!el || !parent) return;
  const ecran = { largeur: parent.clientWidth, hauteur: parent.clientHeight };
  const carte = el.querySelector<HTMLElement>('.menu-carte');
  const mesures: MesuresMenu = {
    ...MESURES_MENU,
    carte: {
      largeur: carte?.offsetWidth || MESURES_MENU.carte.largeur,
      hauteur: carte?.offsetHeight || MESURES_MENU.carte.hauteur,
    },
  };
  // Toujours les six places : le menu se pose de la même façon, quels que soient les boutons.
  const angles = dispositionMenu().map((d) => d.angle);
  const largeurs = [...el.querySelectorAll<HTMLElement>(':scope > .bouton-rond .rond-texte')].map(
    (t) => Math.max(MESURES_MENU.bouton, t.offsetWidth || MESURES_MENU.largeurLibelle),
  );
  const mesurees = largeurs.length === angles.length ? largeurs : undefined;
  // Petit téléphone : l'anneau se resserre en largeur pour que disques et libellés tiennent.
  const rx = rayonXPourLargeur(angles, mesures, ecran.largeur, RAYON_X_MIN, mesurees, MARGE_ECRAN);
  if (el.style.getPropertyValue(VAR_RAYON_X) !== `${rx}px`) {
    el.style.setProperty(VAR_RAYON_X, `${rx}px`);
  }
  const m: MesuresMenu = { ...mesures, rayonX: rx };
  const voulu = point
    ? { x: point.x, y: point.y + DECALAGE_CENTRE }
    : { x: ecran.largeur / 2, y: ecran.hauteur / 2 };
  // Calcul dans un écran qui commence sous la ligne du haut (HAUT_RESERVE).
  const c = placerEnEvitant(
    { x: voulu.x, y: voulu.y - HAUT_RESERVE },
    boiteMenu(angles, m, mesurees),
    piecesMenu(angles, m, mesurees),
    { largeur: ecran.largeur, hauteur: ecran.hauteur - HAUT_RESERVE },
    obstaclesDuMenu(parent).map((o) => ({
      ...o,
      haut: o.haut - HAUT_RESERVE,
      bas: o.bas - HAUT_RESERVE,
    })),
    MARGE_ECRAN,
  );
  el.style.left = `${Math.round(c.x - rx)}px`;
  el.style.top = `${Math.round(c.y + HAUT_RESERVE - RAYON)}px`;
}

interface Props {
  ref: Ref<HTMLDivElement>;
  cochon: Cochon;
  ferme: Ferme;
  /** Encore un bébé (taille et mention « Bébé » dans la fiche). */
  bebe: boolean;
  /** Ce cochon d'Inde fait la sieste au nid douillet (naissance en cours). */
  auNid: boolean;
  /** Le bouton mis en avant : conseil de Piquou, sinon l'envie du moment (même une récolte). */
  conseille: BoutonConseille | null;
  onNourrir: (n: Nourriture) => void;
  /**
   * Toucher un bouton grisé (granulés ou récolte à 0) : rien n'est donné, Piquou dit où en
   * trouver (`conseilStockVide` de game-core).
   */
  onVide?: ((sorte: SorteStock) => void) | undefined;
  onEau: () => void;
  onCalin: () => void;
  /** Crayon de la fiche (cochons d'Inde nés à la ferme seulement). */
  onNommer?: (() => void) | undefined;
  /** Avion de la fiche (nés à la ferme, cabane pleine) : ouvre la confirmation. */
  onPerou?: (() => void) | undefined;
  /**
   * J3 : `actionsCochon(ferme, id)` de game-core : les boutons du cercle (plus de Foin, Légumes,
   * Granulés après la mangeoire, sauf l'envie ; plus d'Eau après l'abreuvoir) et Garder.
   */
  actions: readonly ActionCochon[];
  /** Cœur cadenas de la fiche : garder (`true`) ou ne plus garder (`false`). */
  onGarder: (garde: boolean) => void;
  /** Garde-manger : donner une récolte à ce cochon d'Inde (absent : pas de récolte au menu). */
  onDonner?: ((recolte: RecolteId) => void) | undefined;
  /**
   * Cache-cache : « Jouer » dans la fiche de Chocolat seulement, une fois le jeu débloqué
   * (`cacheCacheDebloque`). Il prend la ligne d'actions de la fiche (Chocolat, héroïne, n'a ni
   * Garder ni Pérou) : les six boutons du cercle gardent leurs angles. Absent : pas de bouton.
   */
  onJouer?: (() => void) | undefined;
}

/**
 * La pastille du compteur posée sur le disque. Décorative : le chiffre est dessiné en CSS
 * (`attr(data-n)`) pour ne pas se coller au libellé dans le nom du bouton ; le nombre est dit en
 * description (`idStock`).
 */
function Pastille({ n }: { n: number }) {
  return (
    <span
      className={n > 0 ? 'pastille-compteur' : 'pastille-compteur zero'}
      aria-hidden="true"
      data-n={n}
    />
  );
}

/**
 * Le nombre pour les lecteurs d'écran (« 3 en stock ») : une description (`aria-describedby`) posée
 * hors du bouton, pour que son nom reste le libellé écrit (règle « label in name »).
 */
const idStock = (sorte: string) => `stock-${sorte}`;

/** La ligne sous le nom : sexe, race (ou « Héros de la ferme »), « Bébé » ou « Au nid douillet ». */
export function identiteCochon(cochon: Cochon, bebe: boolean, auNid: boolean) {
  const sexe = SEXES.find((s) => s.id === cochon.sexe);
  const type = TYPES.find((t) => t.id === cochon.type);
  const race = type?.pageDoree ? TI.pageHeros : (type?.nom ?? '');
  const etat = auNid ? TI.auNid : bebe ? TI.bebe : null;
  return { sexe, race, etat };
}

/** J7 : d'où vient un cochon d'Inde adopté dans un monde (« Adopté au Mont Givre »), sinon `null`. */
export function origineCochon(cochon: Pick<Cochon, 'adopteAu'>): string | null {
  const { adopteAu } = cochon;
  if (adopteAu === NEIGE.monde) return TEXTES_NEIGE.libelles.origineAdopte;
  return adopteAu && estMondeAventure(adopteAu)
    ? TEXTES_MONDES[adopteAu].libelles.origineAdopte
    : null;
}

/** Menu en cercle autour du cochon d'Inde choisi, avec sa fiche compacte au-dessus. */
export function MenuCochon({
  ref,
  cochon,
  ferme,
  bebe,
  auNid,
  conseille,
  onNourrir,
  onVide,
  onEau,
  onCalin,
  onNommer,
  onPerou,
  actions,
  onGarder,
  onDonner,
  onJouer,
}: Props) {
  const [modePanier, setModePanier] = useState(false);
  const envie = conseille && estRecolte(conseille) ? conseille : null;
  // Le cercle ne montre que ce qu'on peut donner (et l'envie du moment, même à 0). Ce qui était là
  // à l'ouverture y reste, grisé, quand on donne le dernier : rien ne disparaît sous le doigt.
  const [auDepart] = useState(() => sortesEnStock(ferme, actions));
  const [envieAuDepart] = useState(envie);
  const montrees = new Set<string>([...auDepart, ...(conseille ? [conseille] : [])]);
  const enStock = sortesEnStock(ferme, actions);
  const avecPanier = dispositionAvecPanier(
    actions.filter((a) => enStock.has(a) || montrees.has(a)),
    onDonner ? recoltesDuMenu(ferme, actions, montrees) : [],
    modePanier,
    // Une envie qui arrive menu ouvert ne passe devant que si on ne l'a pas : sinon elle est déjà là.
    envieAuDepart ?? (envie && !auDepart.has(envie) ? envie : null),
    auDepart,
  );
  const disposition = avecPanier.soins;
  const enModePanier = modePanier && avecPanier.bascule;
  const angles = ANGLES_MENU;
  const garde = actions.includes('nePlusGarder');
  const peutGarder = garde || actions.includes('garder');
  const nom = cochon.nom;
  const { sexe, race, etat } = identiteCochon(cochon, bebe, auNid);

  const bouton = (b: BoutonMenu, angle: number) => {
    const place = surAnneau(angle);
    if (b === 'eau') {
      return (
        <BoutonRond
          key={b}
          classe="eau"
          emoji={TI.emojis.eau}
          texte={TI.eau}
          conseille={conseille === 'eau'}
          onClick={onEau}
          tuto="eau"
          {...place}
        />
      );
    }
    if (b === 'calin') {
      return (
        <BoutonRond
          key={b}
          classe="calin"
          emoji={TI.emojis.calin}
          texte={TI.calin}
          conseille={conseille === 'calin'}
          onClick={onCalin}
          {...place}
        />
      );
    }
    const x = NOURRITURES.find((n) => n.id === b);
    if (!x) return null;
    // Granulés et champignons : la pastille du compteur ; à 0, grisé (le toucher explique).
    const n = compteurMenu(ferme, x.id);
    const vide = n === 0;
    const toucher = () => {
      if (vide && x.id === 'granules' && onVide) onVide(x.id);
      else onNourrir(x);
    };
    return (
      <BoutonRond
        key={b}
        classe={`${x.rare ? 'nourriture rare' : 'nourriture'}${vide ? ' vide' : ''}`}
        emoji={x.emoji}
        texte={x.rare ? TI.champis : x.nom}
        nomAccessible={x.rare ? x.nom : undefined}
        conseille={conseille === x.id}
        desactive={vide}
        onClick={toucher}
        tuto={x.id === 'foin' ? 'nourriture' : undefined}
        decritPar={n === null ? undefined : idStock(x.id)}
        {...place}
      >
        {n !== null && <Pastille n={n} />}
      </BoutonRond>
    );
  };

  const boutonRecolte = (r: RecolteEnPlace) => {
    const { nom: nomRecolte, emoji } = recolteDe(r.recolte);
    const vide = r.n === 0;
    return (
      <BoutonRond
        key={r.recolte}
        classe={`nourriture recolte${vide ? ' vide' : ''}`}
        emoji={emoji}
        texte={nomRecolte}
        nomAccessible={remplir(TEXTES_CULTURES.libelles.donner, {
          type: enPhrase(nomRecolte),
        })}
        conseille={conseille === r.recolte}
        desactive={vide}
        onClick={() => (vide ? onVide?.(r.recolte) : onDonner?.(r.recolte))}
        decritPar={idStock(r.recolte)}
        {...surAnneau(r.angle)}
      >
        <Pastille n={r.n} />
      </BoutonRond>
    );
  };

  return (
    <div
      ref={ref}
      className="menu-cochon"
      style={
        {
          // Valeur de départ ; placerMenu la resserre au besoin (React n'y retouche plus).
          [VAR_RAYON_X]: `${RAYON}px`,
          width: `calc(2 * var(${VAR_RAYON_X}))`,
          height: `${2 * RAYON}px`,
        } as CSSProperties
      }
      role="group"
      aria-label={remplir(TI.menuCochon, { nom })}
    >
      <div
        className={etat ? 'menu-carte avec-etiquette' : 'menu-carte'}
        style={{
          left: `var(${VAR_RAYON_X})`,
          top: `${RAYON + basDeLaCarte(angles, MESURES_MENU)}px`,
        }}
      >
        {etat && <span className="carte-etat">{etat}</span>}
        <div className={onNommer ? 'carte-tete avec-crayon' : 'carte-tete'}>
          <p className="carte-nom">{nom}</p>
          <p className="carte-identite">
            {sexe && (
              <span className={`carte-sexe sexe-${sexe.id}`} role="img" aria-label={sexe.libelle}>
                {sexe.symbole}
              </span>
            )}
            <span className="carte-race">{race}</span>
          </p>
          {cochon.offertPar && (
            <p className="carte-cadeau">
              {remplir(TEXTES_AMIS.fiche.cadeauDe, { pseudo: cochon.offertPar })}
            </p>
          )}
          {origineCochon(cochon) && <p className="carte-cadeau">{origineCochon(cochon)}</p>}
          {onNommer && (
            <button
              type="button"
              className="bouton carte-crayon"
              aria-label={TI.donnerNom}
              onClick={onNommer}
            >
              <span className="carte-crayon-disque">
                <Illustration emoji={TI.emojis.crayon} />
              </span>
            </button>
          )}
        </div>
        <Jauge
          nom={remplir(TI.jauges.satiete, { nom })}
          titre={TI.titresJauges.satiete}
          emoji={TI.emojis.satiete}
          valeur={cochon.satiete}
          compacte
          couleur="satiete"
        />
        <Jauge
          nom={remplir(TI.jauges.eau, { nom })}
          titre={TI.titresJauges.eau}
          emoji={TI.emojis.eau}
          valeur={cochon.hydratation}
          compacte
          couleur="eau"
        />
        <Jauge
          nom={remplir(TI.jauges.bonheur, { nom })}
          titre={TI.titresJauges.bonheur}
          emoji={TI.emojis.bonheur}
          valeur={cochon.bonheur}
          compacte
          couleur="bonheur"
        />
        {avecPanier.bascule && (
          <div className="carte-actions">
            <button
              type="button"
              className={enModePanier ? 'bouton carte-panier ouvert' : 'bouton carte-panier'}
              aria-pressed={enModePanier}
              onClick={() => setModePanier((m) => !m)}
            >
              <Illustration emoji={ICONES_CULTURES.gardeManger} classe="carte-perou-emoji" />
              {TEXTES_CULTURES.libelles.panier}
            </button>
          </div>
        )}
        {onJouer && (
          <div className="carte-actions">
            <button type="button" className="bouton carte-jouer" onClick={onJouer}>
              <DessinCarotte classe="carte-jouer-dessin" />
              {TEXTES_CACHE_CACHE.boutons.jouer}
            </button>
          </div>
        )}
        {(peutGarder || onPerou) && (
          <div className="carte-actions">
            {peutGarder && (
              <button
                type="button"
                className={garde ? 'bouton carte-garder garde' : 'bouton carte-garder'}
                aria-pressed={garde}
                onClick={() => onGarder(!garde)}
              >
                <Illustration emoji={ICONES_MARCHE.garder} classe="carte-perou-emoji" />
                {garde ? TEXTES_MARCHE.libelles.nePlusGarder : TEXTES_MARCHE.libelles.garder}
              </button>
            )}
            {onPerou && (
              <button
                type="button"
                className="bouton carte-perou"
                aria-label={TI.vacancesPerou}
                onClick={onPerou}
              >
                <Illustration emoji={TI.emojis.perou} classe="carte-perou-emoji" />
                {TI.perou}
              </button>
            )}
          </div>
        )}
      </div>

      {disposition.map((d) => bouton(d.bouton, d.angle))}
      {avecPanier.recoltes.map(boutonRecolte)}
      {[
        ...disposition.map((d) => ({ sorte: d.bouton, n: compteurMenu(ferme, d.bouton) })),
        ...avecPanier.recoltes.map((r) => ({ sorte: r.recolte, n: r.n })),
      ].map(
        ({ sorte, n }) =>
          n !== null && (
            <span key={sorte} id={idStock(sorte)} className="masque">
              {remplir(TI.enStock, { n })}
            </span>
          ),
      )}
    </div>
  );
}
