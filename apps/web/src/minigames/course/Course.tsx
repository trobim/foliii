import { useCallback, useEffect, useMemo, useRef, useState, type JSX } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import type { Group } from 'three';
import { COURSE, TEXTES_COURSE as TC, type TypeId } from '@foliii/content';
import { CochonModele } from '../../scene/CochonModele';
import { GEO, OmbreDouce, boite, mat, matPelage } from '../../scene/partage';
import { PALETTES, type Palette } from '../../scene/palettes';
import {
  avancerImage,
  demarrerCourse,
  hauteurSaut,
  positionActuelle,
  type Commandes,
  type EtatCourse,
} from './logique';
import './course.css';

/** Largeur d'un couloir dans la scène (un cochon d'Inde fait 0,9 case de large). */
const LARGEUR_COULOIR = 1.7;
/** Les coureurs : Popcorn (le joueur) puis les trois autres héros. */
const COUREURS: readonly { id: string; type: TypeId; nom: string; couleur: string }[] = [
  { id: 'popcorn', type: 'popcorn', nom: 'Popcorn', couleur: '#8c9fc4' },
  { id: 'chocolat', type: 'chocolat', nom: 'Chocolat', couleur: '#9b4a2c' },
  { id: 'mimou', type: 'mimou', nom: 'Mimou', couleur: '#f39a3d' },
  { id: 'poupi', type: 'poupi', nom: 'Poupi', couleur: '#d9b48a' },
];

/** Position x dans la scène d'un couloir (continu) : le couloir 0 est à gauche de l'écran. */
const xScene = (x: number) => ((COURSE.couloirs - 1) / 2 - x) * LARGEUR_COULOIR;

export interface PropsCourse {
  /** Graine de la première course (les suivantes en dérivent). */
  graine: number;
  /** Courses encore récompensées aujourd'hui (`coursesPayeesRestantes` de game-core). */
  restantes: number;
  /** Meilleure place jusqu'ici, `null` si jamais couru. */
  meilleure: number | null;
  /**
   * Popcorn a passé la ligne à cette place (1 à 4). Appelé une seule fois par course ; rend le
   * prix calculé par game-core (`finirCourse`) : 0 pièce quand les prix du jour sont pris.
   */
  onArrivee: (place: number) => { pieces: number; xp: number };
  /** Retour à la ferme. */
  onFermer: () => void;
  mouvementReduit?: boolean | undefined;
}

type Phase = 'accueil' | 'demo' | 'course' | 'fin';

/**
 * Le mini-jeu « La course » (direction A, couloirs vus de derrière) : Popcorn court tout seul sur
 * trois couloirs ; on glisse le doigt pour changer de couloir, on touche pour sauter les bottes de
 * foin ; pissenlits et tunnels donnent de l'élan. Écran plein, sa propre scène 3D.
 */
export function Course({
  graine,
  restantes,
  meilleure,
  onArrivee,
  onFermer,
  mouvementReduit = false,
}: PropsCourse): JSX.Element {
  const [phase, setPhase] = useState<Phase>('accueil');
  const [manche, setManche] = useState(0);
  const graineManche = (graine + manche * 7919) | 0;
  const etat = useRef<EtatCourse>(demarrerCourse(graineManche));
  const commandes = useRef<Commandes>({});
  const [hud, setHud] = useState({ position: 4, progres: [0, 0, 0, 0] as number[], heurt: false });
  const [fin, setFin] = useState<{
    place: number;
    pieces: number;
    xp: number;
    heurts: number;
  } | null>(null);
  /** Vrai dès que l'arrivée est envoyée : jamais deux prix pour une course. */
  const arrivee = useRef(false);
  const appui = useRef<{ id: number; x: number; y: number; glisse: boolean } | null>(null);

  /** Lance la manche `m` (0 : la première) : nouvelle piste, démonstration, puis départ. */
  const lancer = (m: number) => {
    etat.current = demarrerCourse((graine + m * 7919) | 0);
    arrivee.current = false;
    setManche(m);
    setFin(null);
    setHud({ position: 4, progres: [0, 0, 0, 0], heurt: false });
    setPhase('demo');
  };

  // Démonstration : 3 secondes de gestes montrés, puis « Partez ! ».
  useEffect(() => {
    if (phase !== 'demo') return;
    const id = window.setTimeout(() => setPhase('course'), COURSE.demo * 1000);
    return () => window.clearTimeout(id);
  }, [phase]);

  const pas = useCallback(
    (dt: number) => {
      if (phase !== 'course') return;
      const e = avancerImage(etat.current, dt, commandes.current);
      commandes.current = {};
      etat.current = e;
      if (e.place !== null && !arrivee.current) {
        arrivee.current = true;
        const prix = onArrivee(e.place);
        setFin({ place: e.place, heurts: e.heurtes.size, ...prix });
        setPhase('fin');
      }
    },
    [phase, onArrivee],
  );

  // Barre du haut : 8 fois par seconde suffit (pas un rendu React par image).
  useEffect(() => {
    if (phase !== 'course') return;
    const id = window.setInterval(() => {
      const e = etat.current;
      setHud({
        position: positionActuelle(e),
        progres: [e.joueur.z, ...e.rivaux.map((r) => r.z)].map((z) => z / COURSE.longueur),
        heurt: e.joueur.trebuche > 0,
      });
    }, 125);
    return () => window.clearInterval(id);
  }, [phase]);

  // Clavier (ordinateur) : flèches pour changer de couloir, espace ou flèche du haut pour sauter.
  useEffect(() => {
    if (phase !== 'course') return;
    const touche = (ev: KeyboardEvent) => {
      if (ev.key === 'ArrowLeft') commandes.current = { ...commandes.current, couloir: -1 };
      else if (ev.key === 'ArrowRight') commandes.current = { ...commandes.current, couloir: 1 };
      else if (ev.key === ' ' || ev.key === 'ArrowUp') {
        commandes.current = { ...commandes.current, sauter: true };
      } else return;
      ev.preventDefault();
    };
    window.addEventListener('keydown', touche);
    return () => window.removeEventListener('keydown', touche);
  }, [phase]);

  // Toucher = sauter tout de suite (le timing compte) ; glisser ensuite change de couloir et
  // annule le petit saut à peine parti (un geste = une action).
  const bas = (ev: React.PointerEvent) => {
    if (phase !== 'course') return;
    appui.current = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, glisse: false };
    commandes.current = { ...commandes.current, sauter: true, annulerSaut: false };
  };
  const bouge = (ev: React.PointerEvent) => {
    const a = appui.current;
    if (!a || a.glisse || a.id !== ev.pointerId) return;
    const dx = ev.clientX - a.x;
    if (Math.abs(dx) >= COURSE.glisseMin * window.innerWidth) {
      a.glisse = true;
      commandes.current = {
        ...commandes.current,
        couloir: dx < 0 ? -1 : 1,
        annulerSaut: true,
      };
    }
  };
  const haut = (ev: React.PointerEvent) => {
    if (appui.current?.id === ev.pointerId) appui.current = null;
  };

  const textePlace = (p: number | null) => (p === null ? TC.jamais : (TC.places[p - 1] ?? ''));

  return (
    <div
      className={`course phase-${phase}`}
      onPointerDown={bas}
      onPointerMove={bouge}
      onPointerUp={haut}
      onPointerCancel={haut}
      role="application"
      aria-label={TC.aideGestes}
      data-phase={phase}
      data-place={fin?.place}
    >
      <Canvas
        className="course-scene"
        dpr={[1, 1.5]}
        gl={{ antialias: true }}
        camera={{ position: [0, 3.6, -5.2], fov: 50, near: 0.3, far: 90 }}
        frameloop={phase === 'fin' || phase === 'accueil' ? 'demand' : 'always'}
      >
        <SceneCourse
          etat={etat}
          pas={pas}
          palette={PALETTES.prairie}
          mouvementReduit={mouvementReduit}
          graine={graineManche}
        />
      </Canvas>

      {phase === 'course' && (
        <div className="course-haut" aria-hidden="true">
          <span className="course-place">{TC.places[hud.position - 1]}</span>
          <span className="course-ligne">
            {hud.progres.map((p, k) => (
              <span
                key={COUREURS[k]!.id}
                className={`course-pion${k === 0 ? ' joueur' : ''}`}
                style={{ left: `${Math.min(100, p * 100)}%`, background: COUREURS[k]!.couleur }}
              />
            ))}
            <span className="course-drapeau" />
          </span>
        </div>
      )}
      {phase === 'course' && hud.heurt && (
        <p className="course-heurt" role="status">
          {TC.heurt}
        </p>
      )}
      {(phase === 'course' || phase === 'demo') && (
        <button
          type="button"
          className="course-quitter"
          onPointerDown={(ev) => ev.stopPropagation()}
          onClick={onFermer}
        >
          {TC.quitter}
        </button>
      )}

      {phase === 'demo' && (
        <div className="course-demo" aria-live="polite">
          <div className="course-geste glisse">
            <DessinDoigt />
            <span>{TC.demoGlisse}</span>
          </div>
          <div className="course-geste saute">
            <DessinDoigt />
            <span>{TC.demoSaute}</span>
          </div>
        </div>
      )}

      {phase === 'accueil' && (
        <div className="course-carte" role="dialog" aria-label={TC.nom}>
          <h2>{TC.nom}</h2>
          <button
            type="button"
            className="course-bouton principal"
            onClick={() => lancer(0)}
            autoFocus
          >
            {TC.courir}
          </button>
          <p>{TC.meilleur.replace('{place}', textePlace(meilleure))}</p>
          <p className="course-petit">
            {restantes > 0
              ? TC.restantes
                  .replace('{n}', String(restantes))
                  .replace('{max}', String(COURSE.coursesPayeesParJour))
              : TC.plusDePrix}
          </p>
          <button type="button" className="course-bouton" onClick={onFermer}>
            {TC.ferme}
          </button>
        </div>
      )}

      {phase === 'fin' && fin && (
        <div className="course-carte fin" role="dialog" aria-live="polite">
          <h2>{TC.places[fin.place - 1]}</h2>
          <p>{TC.fin[fin.place - 1]}</p>
          <p className="course-petit">{texteHeurts(fin.heurts)}</p>
          <p className="course-gain">
            {fin.pieces > 0
              ? TC.gain.replace('{a}', String(fin.pieces)).replace('{b}', String(fin.xp))
              : TC.sansGain}
          </p>
          <div className="course-boutons">
            <button
              type="button"
              className="course-bouton principal"
              onClick={() => lancer(manche + 1)}
              autoFocus
            >
              {TC.rejouer}
            </button>
            <button type="button" className="course-bouton" onClick={onFermer}>
              {TC.ferme}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Combien de bottes heurtées pendant la course (carte de fin). */
function texteHeurts(n: number): string {
  if (n === 0) return TC.sansFaute;
  return n === 1 ? TC.uneBotte : TC.bottes.replace('{n}', String(n));
}

/** Un doigt qui montre le geste (dessin maison, pas d'émoji système). */
function DessinDoigt(): JSX.Element {
  return (
    <svg className="course-main" viewBox="0 0 40 48" aria-hidden="true">
      <rect
        x="14"
        y="2"
        width="12"
        height="26"
        rx="6"
        fill="#f7dcc8"
        stroke="#c98f6e"
        strokeWidth="2"
      />
      <rect
        x="6"
        y="20"
        width="28"
        height="24"
        rx="11"
        fill="#f7dcc8"
        stroke="#c98f6e"
        strokeWidth="2"
      />
      <rect x="15.5" y="20" width="9" height="6" fill="#f7dcc8" />
      <ellipse cx="20" cy="8" rx="3.2" ry="2.4" fill="#fff" opacity="0.7" />
    </svg>
  );
}

/* ------------------------------------------------------------------ Scène 3D */

function SceneCourse({
  etat,
  pas,
  palette,
  mouvementReduit,
  graine,
}: {
  etat: React.RefObject<EtatCourse>;
  pas: (dt: number) => void;
  palette: Palette;
  mouvementReduit: boolean;
  graine: number;
}): JSX.Element {
  const camera = useThree((s) => s.camera);
  const invalider = useThree((s) => s.invalidate);
  const coureurs = useRef<(Group | null)[]>([]);
  /** Le corps de chaque coureur : il saute et fait la culbute, l'ombre reste au sol. */
  const corps = useRef<(Group | null)[]>([]);
  const fleurs = useRef<Map<number, Group>>(new Map());
  const bottes = useRef<Map<number, Group>>(new Map());
  const brins = useRef<Group>(null);
  /** Hauteur montrée de Popcorn : un saut annulé redescend vite, sans à-coup. */
  const hauteurVue = useRef(0);
  const c = palette.course;
  // La piste change à chaque manche : on redessine la scène arrêtée.
  useEffect(() => invalider(), [graine, invalider]);

  useFrame((s, dt) => {
    pas(dt);
    const e = etat.current;
    const t = s.clock.elapsedTime;
    const j = e.joueur;
    // Caméra derrière Popcorn, qui suit doucement son couloir.
    const cx = xScene(j.x) * 0.6;
    const choc = j.trebuche > 0 ? COURSE.trebuche.duree - j.trebuche : null;
    const secousse =
      choc !== null && choc < DUREE_SECOUSSE && !mouvementReduit
        ? Math.sin(choc * 60) * 0.12 * (1 - choc / DUREE_SECOUSSE)
        : 0;
    camera.position.set(cx, 3.6 + secousse, j.z - 5.2);
    camera.lookAt(cx, 0, j.z + 5);
    const tous = [j, ...e.rivaux];
    tous.forEach((r, k) => {
      const g = coureurs.current[k];
      const b = corps.current[k];
      if (!g || !b) return;
      const culbute = k === 0 ? choc : null;
      const course = e.place === null && r.arrive === null && r.z > 0 && culbute === null ? 1 : 0;
      const bond = mouvementReduit ? 0 : Math.abs(Math.sin(t * 11 + k)) * 0.12 * course;
      // Les rivaux sautent tout seuls par-dessus le foin de leur couloir.
      let saut = sautRival(e, Math.round(r.x), r.z) * (mouvementReduit ? 0.5 : 1);
      if (k === 0) {
        hauteurVue.current = Math.max(hauteurSaut(j), hauteurVue.current - dt * 6);
        saut = hauteurVue.current;
      }
      g.position.set(xScene(r.x), 0, r.z);
      poserCorps(b, bond + saut, culbute, mouvementReduit);
    });
    for (const [id, f] of fleurs.current) f.visible = !e.ramasses.has(id);
    for (const [id, f] of bottes.current) {
      const quand = e.heurtes.get(id);
      volerBotte(f, quand === undefined ? null : e.t - quand, mouvementReduit);
    }
    if (brins.current) {
      const vole = choc !== null && choc < DUREE_BRINS && !mouvementReduit;
      brins.current.visible = vole;
      if (vole) {
        brins.current.position.set(xScene(j.x), 0, j.z + 0.8);
        brins.current.children.forEach((m, i) => {
          const a = (i / NB_BRINS) * Math.PI * 2;
          const loin = 0.3 + choc * (1 + (i % 3) * 0.5);
          m.position.set(
            Math.cos(a) * loin,
            Math.max(0.05, 0.5 + choc * (2.4 + (i % 4) * 0.5) - choc * choc * 6),
            Math.sin(a) * loin,
          );
          m.rotation.set(a + choc * 7, a, choc * 5);
        });
      }
    }
  });

  const e0 = etat.current;
  return (
    <>
      <color attach="background" args={[palette.lumiere.cielBas]} />
      <fog attach="fog" args={[palette.lumiere.cielBas, 28, 70]} />
      <hemisphereLight args={[palette.lumiere.ciel, palette.lumiere.sol, 1.5]} />
      <directionalLight position={[-4, 8, -3]} intensity={1.6} color={palette.lumiere.soleil} />

      <Piste palette={palette} />

      {e0.obstacles.map((o) => {
        const p: [number, number, number] = [xScene(o.couloir), 0, o.z];
        if (o.genre === 'foin') {
          return (
            <group
              key={`${graine}-${o.id}`}
              position={p}
              ref={(g) => {
                if (g) bottes.current.set(o.id, g);
                else bottes.current.delete(o.id);
              }}
            >
              <group position={[0, 0.3, 0]}>
                <mesh geometry={GEO_FOIN} material={matPelage(c.foin, c.corde)} />
                {[-0.35, 0.35].map((x) => (
                  <mesh
                    key={x}
                    geometry={GEO_LIEN}
                    material={mat(c.foinLien)}
                    position={[x, 0, 0]}
                  />
                ))}
              </group>
              <OmbreDouce c={palette.lumiere.ombre} s={[1.3, 0.8]} opacite={0.3} />
            </group>
          );
        }
        if (o.genre === 'tunnel') {
          return (
            <group key={`${graine}-${o.id}`} position={p}>
              <mesh
                geometry={GEO_TUNNEL}
                material={matPelage(c.tunnel, c.corde)}
                position={[0, 0.62, 0]}
                rotation={[Math.PI / 2, 0, 0]}
              />
              <mesh
                geometry={GEO_TUNNEL_DEDANS}
                material={mat(c.tunnelInterieur)}
                position={[0, 0.62, 0]}
                rotation={[Math.PI / 2, 0, 0]}
              />
              <OmbreDouce c={palette.lumiere.ombre} s={[1.6, 2.6]} opacite={0.25} />
            </group>
          );
        }
        return (
          <group
            key={`${graine}-${o.id}`}
            position={p}
            ref={(g) => {
              if (g) fleurs.current.set(o.id, g);
              else fleurs.current.delete(o.id);
            }}
          >
            <mesh
              geometry={GEO.cylindre}
              material={mat(c.tige)}
              position={[0, 0.2, 0]}
              scale={[0.05, 0.4, 0.05]}
            />
            <mesh
              geometry={GEO.corolle}
              material={mat(c.pissenlit)}
              position={[0, 0.45, 0]}
              scale={0.45}
              rotation={[-0.5, 0, 0]}
            />
            <mesh
              geometry={GEO.bille}
              material={mat(c.pissenlitCoeur)}
              position={[0, 0.47, 0]}
              scale={0.14}
            />
          </group>
        );
      })}

      {/* Brins de foin qui volent quand Popcorn heurte une botte */}
      <group ref={brins} visible={false}>
        {Array.from({ length: NB_BRINS }, (_, i) => (
          <mesh key={i} geometry={GEO_BRIN} material={mat(i % 2 ? c.foin : c.foinLien)} />
        ))}
      </group>

      {COUREURS.map((r, k) => (
        <group
          key={r.id}
          ref={(g) => {
            coureurs.current[k] = g;
          }}
        >
          <group
            ref={(g) => {
              corps.current[k] = g;
            }}
          >
            <CochonModele graine={r.id} type={r.type} nom={r.nom} palette={palette} />
          </group>
          <OmbreDouce c={palette.lumiere.ombre} s={[0.9, 1.4]} opacite={0.35} />
        </group>
      ))}
    </>
  );
}

/** Durées des effets d'un choc (s) : secousse de la caméra, brins de foin, roulade, botte. */
const DUREE_SECOUSSE = 0.35;
const DUREE_BRINS = 0.9;
const DUREE_ROULADE = 0.6;
const DUREE_BOTTE = 0.8;
const NB_BRINS = 10;
/** Hauteur du centre d'un cochon d'Inde : il roule autour de lui-même. */
const CENTRE_CORPS = 0.45;

/** Pose le corps d'un coureur : en l'air, ou en pleine culbute (une roulade, puis il s'ébroue). */
function poserCorps(b: Group, y: number, culbute: number | null, mouvementReduit: boolean) {
  let roule = 0;
  let ebroue = 0;
  if (culbute !== null && !mouvementReduit) {
    if (culbute < DUREE_ROULADE) roule = (culbute / DUREE_ROULADE) * Math.PI * 2;
    else ebroue = Math.sin(culbute * 28) * 0.14;
  }
  b.rotation.set(roule, 0, ebroue);
  b.position.set(0, y + CENTRE_CORPS * (1 - Math.cos(roule)), -CENTRE_CORPS * Math.sin(roule));
}

/**
 * Une botte heurtée est projetée devant et disparaît, son ombre avec elle. `depuis` : temps depuis
 * le choc (s), `null` si elle est intacte. Le groupe contient la botte, puis son ombre.
 */
function volerBotte(g: Group, depuis: number | null, mouvementReduit: boolean) {
  const [botte, ombre] = g.children;
  if (!botte || !ombre) return;
  const d = depuis ?? 0;
  botte.visible = depuis === null || (!mouvementReduit && d < DUREE_BOTTE);
  botte.position.set(0, 0.3 + d * 4 - d * d * 5, d * 5);
  botte.rotation.set(d * 6, 0, d * 2);
  ombre.visible = depuis === null;
}

/** Hauteur du petit saut automatique d'un rival au-dessus du foin de son couloir. */
function sautRival(e: EtatCourse, couloir: number, z: number): number {
  for (const o of e.obstacles) {
    if (o.genre !== 'foin' || o.couloir !== couloir) continue;
    const d = z - o.z;
    if (d > -1.2 && d < 1.2) return Math.cos((d / 1.2) * (Math.PI / 2)) * COURSE.saut.hauteur;
  }
  return 0;
}

const GEO_FOIN = boite(1.2, 0.6, 0.7, 0.2, 4);
const GEO_BRIN = boite(0.05, 0.05, 0.34, 0.02, 2);
const GEO_LIEN = boite(0.06, 0.64, 0.74, 0.03, 2);
const GEO_TUNNEL = (() => {
  const g = GEO.cylindre.clone();
  g.scale(1.45, 2.4, 1.45);
  return g;
})();
const GEO_TUNNEL_DEDANS = (() => {
  const g = GEO.cylindre.clone();
  g.scale(1.2, 2.42, 1.2);
  return g;
})();

/** La piste en feutrine : couloirs cousus, bords d'herbe, fanions, arrivée en damier. */
function Piste({ palette }: { palette: Palette }): JSX.Element {
  const c = palette.course;
  const L = COURSE.longueur;
  const largeur = COURSE.couloirs * LARGEUR_COULOIR;
  const poteaux = useMemo(
    () => Array.from({ length: Math.ceil(L / 12) + 2 }, (_, k) => k * 12),
    [L],
  );
  return (
    <group>
      {/* Herbe tout autour */}
      <mesh
        geometry={GEO.plan}
        material={mat(c.herbe)}
        position={[0, -0.02, L / 2]}
        scale={[60, 1, L + 80]}
      />
      {/* La piste et ses bords */}
      <mesh
        geometry={GEO.plan}
        material={matPelage(c.piste, c.pisteBord)}
        position={[0, 0, L / 2]}
        scale={[largeur + 0.4, 1, L + 30]}
      />
      {/* Coutures entre les couloirs et sur les bords */}
      {Array.from({ length: COURSE.couloirs + 1 }, (_, k) => (
        <mesh
          key={k}
          geometry={GEO.plan}
          material={mat(c.couture)}
          position={[(k - COURSE.couloirs / 2) * LARGEUR_COULOIR, 0.01, L / 2]}
          scale={[0.07, 1, L + 30]}
        />
      ))}
      {/* Poteaux à fanions de chaque côté */}
      {poteaux.map((z) =>
        [-1, 1].map((s) => (
          <group key={`${z}-${s}`} position={[s * (largeur / 2 + 1.2), 0, z]}>
            <mesh
              geometry={GEO.cylindre}
              material={mat(c.poteau)}
              position={[0, 0.7, 0]}
              scale={[0.12, 1.4, 0.12]}
            />
            <mesh
              geometry={GEO.bille}
              material={mat(c.poteauBord)}
              position={[0, 1.42, 0]}
              scale={0.16}
            />
            <mesh
              geometry={GEO_FANION_PISTE}
              material={matPelage(c.fanions[(z / 12) % c.fanions.length]!, c.corde)}
              position={[-s * 0.2, 1.2, 0]}
            />
          </group>
        )),
      )}
      {/* Arrivée : damier au sol et arche */}
      {Array.from({ length: 2 * 12 }, (_, k) => {
        const i = k % 12;
        const j = Math.floor(k / 12);
        return (
          <mesh
            key={k}
            geometry={GEO.plan}
            material={mat((i + j) % 2 ? c.damierFonce : c.damierClair)}
            position={[(i - 5.5) * (largeur / 12), 0.015, L + (j - 0.5) * 0.45]}
            scale={[largeur / 12, 1, 0.45]}
          />
        );
      })}
      {[-1, 1].map((s) => (
        <mesh
          key={s}
          geometry={GEO.cylindre}
          material={mat(c.poteau)}
          position={[s * (largeur / 2 + 0.3), 1.3, L]}
          scale={[0.22, 2.6, 0.22]}
        />
      ))}
      <mesh
        geometry={GEO_BANDEROLE}
        material={matPelage(c.damierClair, c.corde)}
        position={[0, 2.5, L]}
      />
    </group>
  );
}

const GEO_FANION_PISTE = boite(0.36, 0.26, 0.04, 0.02, 3);
const GEO_BANDEROLE = boite(COURSE.couloirs * LARGEUR_COULOIR + 1, 0.5, 0.12, 0.08, 3);
