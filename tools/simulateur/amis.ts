/**
 * Simulateur J5 : les plafonds du classement entre amis (AMIS.plafonds dans packages/content).
 * Lance : node tools/simulateur/amis.ts [parties] [minutes]
 *
 * Question : combien d'XP et de pages du carnet un très bon joueur honnête gagne-t-il en une
 * heure ? Les plafonds doivent être nettement au-dessus (marge ×2 ou plus) : le classement ne
 * doit jamais freiner un enfant qui joue normalement, il ne retient qu'une progression
 * « crédible » face à une sauvegarde trafiquée.
 *
 * Méthode :
 * 1. La partie du marché (tools/simulateur/marche.ts) jouée par un « champion » : il réagit en
 *    15 s à tout, réussit tous les mini-défis, ne garde aucun bébé, confie un cochon d'Inde à
 *    chaque villageois, satisfait toutes les envies. On mesure la meilleure fenêtre d'une heure
 *    (pas de 30 min) sur des parties de 8 h de jeu continu.
 * 2. Le hors ligne ne fait jamais mieux que le jeu continu : pendant l'absence, au plus une
 *    portée par nid (REPRODUCTION.horsJeu) et au plus MARCHE.maxQuiAttendent villageois qui
 *    attendent ; l'heure de jeu continu, elle, enchaîne les portées et sert tout le monde. Le
 *    retour (3 villageois servis + la portée) fait une petite rafale, mais le temps écoulé de
 *    l'absence compte dans le plafond : elle passe.
 * 3. Une borne théorique « impossible à dépasser » (tout arrive au plus vite) : villageois toutes
 *    les MARCHE.arriveeMinutes.min, envie toutes les ENVIES.intervalleMinutes.min, une portée
 *    maximale toutes les REPRODUCTION.gestationMinutes, et toutes les quêtes dans l'heure.
 * 4. Le carnet : les cadeaux des copains (un par ami et par jour, 30 amis) peuvent remplir d'un
 *    coup toutes les pages qu'on peut obtenir. Borne honnête = pages obtenables - pages de départ.
 */
import { contenu } from './contenu.ts';
import { JOUEUR_DEFAUT, partie, type Joueur } from './marche.ts';

const { AMIS, DUO_DEPART, ENVIES, MARCHE, QUETES, REPRODUCTION: R, TYPES, XP } = contenu;

/* Le champion : la meilleure façon de jouer honnêtement (hypothèse, pas un chiffre de jeu). */
const CHAMPION: Joueur = {
  ...JOUEUR_DEFAUT,
  delaiNidMinutes: 0.25,
  reussiteMiniDefi: 1,
  tresContent: 0.8,
  garde: 0,
  delaiServiceMinutes: 0.25,
  confieQuandMemeApresMinutes: 0.25,
  confieQuandMeme: 1,
  satisfaitEnvie: 1,
  delaiEnvieMinutes: 0.25,
  delaiQueteMinutes: 0.25,
  nourritA: 0.25,
};

const [parties = 2000, dureeMinutes = 480] = process.argv.slice(2).map(Number);

const quantile = (xs: number[], q: number) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(s.length * q))]!;
};
/** Meilleur gain sur une fenêtre d'une heure (échantillons toutes les 30 min). */
const meilleureHeure = (serie: number[]) => {
  let m = 0;
  for (let i = 2; i < serie.length; i++) m = Math.max(m, serie[i]! - serie[i - 2]!);
  return m;
};

const runs = Array.from({ length: parties }, (_, i) => partie(i + 1, dureeMinutes, CHAMPION));
const xpHeure = runs.map((r) => meilleureHeure(r.xpA));
const xpPremiere = runs.map((r) => r.xpA[2] ?? 0);
const xpFin = runs.map((r) => r.xpA.at(-1) ?? 0);
const carnetHeure = runs.map((r) => meilleureHeure(r.carnetA));
const carnetFin = runs.map((r) => r.carnetA.at(-1) ?? 0);

const porteeMax = R.porteeMax;
const borneXp =
  (60 / MARCHE.arriveeMinutes.min) * XP.vente +
  (60 / ENVIES.intervalleMinutes.min) * XP.envie +
  (60 / R.gestationMinutes) * porteeMax * XP.naissance +
  QUETES.length * XP.quete;
const obtenables = TYPES.filter((t) => t.obtenable).length;
const borneCarnet = obtenables - DUO_DEPART.length;

console.log(`Simulation J5 (plafonds du classement) : ${parties} parties de ${dureeMinutes} min`);
console.log(`Champion : réagit en 15 s, réussit tout, confie à chaque villageois, ne garde rien`);
console.log(
  `\nXP, meilleure heure : médiane ${quantile(xpHeure, 0.5)}, 99 % : ${quantile(xpHeure, 0.99)}, max ${Math.max(...xpHeure)}`,
);
console.log(
  `XP, 1re heure : médiane ${quantile(xpPremiere, 0.5)} ; XP au bout de ${dureeMinutes / 60} h : médiane ${quantile(xpFin, 0.5)}, max ${Math.max(...xpFin)}`,
);
console.log(`XP, borne théorique (tout au plus vite) : ${borneXp} par heure`);
console.log(
  `\nCarnet, meilleure heure : médiane ${quantile(carnetHeure, 0.5)}, max ${Math.max(...carnetHeure)} pages ; à la fin : médiane ${quantile(carnetFin, 0.5)}, max ${Math.max(...carnetFin)}`,
);
console.log(
  `Carnet, borne avec cadeaux : ${borneCarnet} pages nouvelles d'un coup (${obtenables} obtenables, ${TYPES.length} pages en tout)`,
);

const p = AMIS.plafonds;
const marge = (plafond: number, meilleur: number) => (plafond / meilleur).toFixed(1);
console.log(`\nPlafonds actuels (packages/content/src/amis.ts) :`);
console.log(
  `  xpParHeure ${p.xpParHeure} : ×${marge(p.xpParHeure, Math.max(...xpHeure))} le meilleur champion, ×${marge(p.xpParHeure, borneXp)} la borne théorique`,
);
console.log(
  `  carnetParHeure ${p.carnetParHeure} : ×${marge(p.carnetParHeure, Math.max(...carnetHeure))} le meilleur champion, ×${marge(p.carnetParHeure, borneCarnet)} la borne avec cadeaux`,
);
console.log(
  `  xpDepart ${p.xpDepart} : ${(p.xpDepart / quantile(xpHeure, 0.5)).toFixed(1)} h de champion ; carnetDepart ${p.carnetDepart} (${obtenables} pages obtenables)`,
);
