import { Html } from '@react-three/drei';
import { REPRODUCTION, TYPES, type TypeId } from '@foliii/content';
import { BarreSante } from './BarreSante';
import { ECHELLE_COCHON, HAUT_COCHON } from './CochonPromeneur';
import { CochonModele } from './CochonModele';
import { Bloc, OmbreDouce } from './partage';
import { PALETTES } from './palettes';
import { CALQUES_SOLEIL } from './Modele';

/** Rotation de trois quarts des cochons d'Inde (radians, vers la droite de l'écran). */
const TROIS_QUARTS = 0.4;
/** Santés d'exemple pour montrer les trois couleurs de la barre (vert, jaune, orange). */
const SANTES = [90, 55, 25, 100] as const;

/** Une case de la galerie : graine (= id du cochon d'Inde), race, taille (bébé < 1). */
interface Case {
  graine: string;
  type: TypeId;
  taille: number;
  legende: string;
}

/**
 * Cases de la galerie : les deux héros de départ, chaque race qu'on peut obtenir en J2 (deux
 * cochons par race pour voir que chacun est unique), puis un bébé qui vient de naître.
 */
export function casesGalerie(filtre?: readonly TypeId[], parRace = 2): Case[] {
  const races = TYPES.filter((t) => t.obtenable && t.source !== 'depart');
  const cases: Case[] = [
    { graine: 'popcorn', type: 'popcorn', taille: 1, legende: 'Popcorn' },
    { graine: 'chocolat', type: 'chocolat', taille: 1, legende: 'Chocolat' },
    ...races.flatMap((t, k) =>
      [
        { graine: `bebe-${k * 2 + 1}`, type: t.id, taille: 1, legende: t.nom },
        { graine: `bebe-${k * 2 + 2}`, type: t.id, taille: 1, legende: t.nom },
      ].slice(0, parRace),
    ),
    {
      graine: 'bebe-99',
      type: 'couronne',
      taille: REPRODUCTION.tailleBebe,
      legende: 'Bébé',
    },
  ];
  return filtre ? cases.filter((c) => filtre.includes(c.type)) : cases;
}

/** Colonnes de la grille de la galerie. */
const COLONNES = 6;
/** Pas de la grille (unités) : un cochon d'Inde et un peu d'air. */
const PAS = 1.7;

/**
 * Galerie des modèles de la scène, immobiles et tournés vers la caméra : sert à les regarder de
 * près et à les capturer (Playwright) après chaque changement. Toutes les races qu'on peut
 * obtenir (deux cochons par race : chacun a sa robe unique), les héros Popcorn et Chocolat, et
 * un bébé à la taille d'un nouveau-né, chacun avec une barre de santé d'exemple.
 * Page de démonstration : `/src/scene/galerie.html` (serveur de développement Vite).
 */
export function Galerie({
  legendes = true,
  filtre,
  colonnes: colonnesVoulues,
  parRace,
}: {
  legendes?: boolean;
  /** Seulement ces races (pour regarder de près). */
  filtre?: readonly TypeId[] | undefined;
  colonnes?: number | undefined;
  /** Combien de cochons par race (2 par défaut, pour voir que chacun est unique). */
  parRace?: number | undefined;
}) {
  const palette = PALETTES.prairie;
  const colonnes = colonnesVoulues ?? COLONNES;
  const cases = casesGalerie(filtre, parRace);
  const rangees = Math.ceil(cases.length / colonnes);
  return (
    <>
      <hemisphereLight args={[palette.lumiere.ciel, palette.lumiere.sol, 1.5]} />
      <directionalLight
        position={[-4, 10, 6]}
        intensity={2.5}
        color={palette.lumiere.soleil}
        castShadow
        shadow-camera-layers-mask={CALQUES_SOLEIL}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-8}
        shadow-camera-right={8}
        shadow-camera-top={8}
        shadow-camera-bottom={-8}
        shadow-radius={5}
        shadow-intensity={0.6}
        shadow-normalBias={0.02}
      />
      {/* Grille dans le plan de l'écran (x vers la droite, z vers le bas), tournée de 45° */}
      <group rotation={[0, Math.PI / 4, 0]}>
        <Bloc
          c={palette.sol.herbe[0] ?? palette.sol.terre}
          p={[0, -0.15, 0]}
          s={[colonnes * PAS + 0.6, 0.3, rangees * PAS + 0.6]}
          ombre
        />
        {cases.map((c, k) => {
          const col = k % colonnes;
          const rang = Math.floor(k / colonnes);
          const x = (col - (colonnes - 1) / 2) * PAS;
          const z = (rang - (rangees - 1) / 2) * PAS;
          const echelle = c.taille;
          return (
            <group key={c.graine} position={[x, 0, z]}>
              <group scale={echelle} rotation={[0, TROIS_QUARTS, 0]}>
                <OmbreDouce c={palette.lumiere.ombre} s={[1.1, 1.2]} />
                <CochonModele graine={c.graine} type={c.type} palette={palette} />
              </group>
              {/* Une barre d'exemple sur la dernière rangée (bébé compris) : hauteur juste. */}
              {parRace !== 1 && k >= cases.length - 3 && (
                <BarreSante
                  sante={SANTES[k % SANTES.length] ?? 100}
                  palette={palette}
                  tete={(HAUT_COCHON / ECHELLE_COCHON) * echelle}
                />
              )}
              {legendes && (
                <Html position={[0, 0, 0.62]} center zIndexRange={[0, 0]}>
                  <span
                    style={{
                      font: '700 11px Nunito, sans-serif',
                      color: '#4a3b2c',
                      background: '#fdf0d5',
                      padding: '1px 6px',
                      borderRadius: 8,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {c.legende}
                  </span>
                </Html>
              )}
            </group>
          );
        })}
      </group>
    </>
  );
}
