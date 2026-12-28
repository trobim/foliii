import { useCallback, useEffect, useRef, useState, type JSX, type RefObject } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Vector3 } from 'three';
import { COURSE, TEXTES_COURSE as TC, TEXTES_DEFIS, TYPES, type TypeId } from '@foliii/content';
import { CourseDefi as Partie, REGLAGE_DEFI, type EtatCourse } from '@foliii/game-core/piste';
import { remplir } from '@foliii/langues';
import type { Avatar, CourseFerme } from '@foliii/protocol';
import { PALETTES } from '../../scene/palettes';
import { portraitPris, PortraitsCochons } from '../../scene/PortraitsCochons';
import { AvatarJoueur } from '../../ui/AvatarJoueur';
import { SceneCourse } from './Course';
import { DemoGestes, useGestesCourse } from './gestes';
import './course.css';

const TD = TEXTES_DEFIS.course;

export interface CoureurFerme {
  id: string;
  nom: string;
  type: TypeId;
}

interface Props {
  niveau: number;
  ami: { pseudo: string; avatar: Avatar };
  /** La course de l'ami ; null : c'est moi qui lance le défi. */
  contre: CourseFerme | null;
  /** Ce qu'il faut faire, sous le titre. */
  but: string;
  moi: Avatar;
  cochons: readonly CoureurFerme[];
  /** Le coureur de la dernière fois. */
  dernier: string | null;
  onCoureur: (id: string) => void;
  /** La ligne est passée : la course à envoyer. */
  onArrivee: (course: CourseFerme) => void;
  onQuitter: () => void;
  mouvementReduit: boolean;
}

type Phase = 'choix' | 'demo' | 'course' | 'fin';

/**
 * La course contre un ami (Popcorn Farm) : on choisit son coureur dans sa ferme, puis on court sur
 * la piste du défi, l'ami à côté, qui refait exactement sa course. Le premier arrivé gagne.
 */
export function CourseDefi({
  niveau,
  ami,
  contre,
  but,
  moi,
  cochons,
  dernier,
  onCoureur,
  onArrivee,
  onQuitter,
  mouvementReduit,
}: Props): JSX.Element {
  const [phase, setPhase] = useState<Phase>('choix');
  const [choisi, setChoisi] = useState(
    () => cochons.find((c) => c.id === dernier) ?? cochons[0] ?? null,
  );
  const [depart] = useState(() => new Partie(niveau, contre?.gestes ?? null));
  const partie = useRef(depart);
  const etat = useRef<EtatCourse>(depart.vue);
  const nom = useRef<HTMLSpanElement>(null);
  const [hud, setHud] = useState({ moi: 0, ami: 0, heurt: false });
  const [, portraits] = useState(0);
  const { prendre, gestes } = useGestesCourse(phase === 'course', COURSE.glisseMin);

  useEffect(() => {
    if (phase !== 'demo') return;
    const id = window.setTimeout(() => setPhase('course'), COURSE.demo * 1000);
    return () => window.clearTimeout(id);
  }, [phase]);

  const pas = useCallback(
    (dt: number) => {
      if (phase !== 'course') return;
      const p = partie.current;
      if (p.vue.place !== null || !choisi) return;
      p.avancer(dt, prendre());
      etat.current = p.vue;
      if (p.vue.place === null) return;
      setPhase('fin');
      onArrivee({
        coureur: { type: choisi.type, graine: choisi.id },
        gestes: p.gestes.map(([a, b]) => [a, b]),
      });
    },
    [phase, choisi, prendre, onArrivee],
  );

  // La barre du haut : 8 fois par seconde suffit (pas un rendu React par image).
  useEffect(() => {
    if (phase !== 'course') return;
    const id = window.setInterval(() => {
      const { joueur, rivaux } = etat.current;
      setHud({
        moi: joueur.z / COURSE.longueur,
        ami: (rivaux[0]?.z ?? 0) / COURSE.longueur,
        heurt: joueur.trebuche > 0,
      });
    }, 125);
    return () => window.clearInterval(id);
  }, [phase]);

  const type = TYPES.find((t) => t.id === contre?.coureur.type)?.id ?? 'popcorn';
  const coureurs = [
    { id: choisi?.id ?? 'popcorn', type: choisi?.type ?? 'popcorn', nom: choisi?.nom ?? '' },
    ...(contre ? [{ id: contre.coureur.graine, type, nom: ami.pseudo }] : []),
  ];

  return (
    <div
      className={`course defi phase-${phase}`}
      {...gestes}
      role="application"
      aria-label={TC.aideGestes}
      data-phase={phase}
    >
      <Canvas
        className="course-scene"
        dpr={[1, 1.5]}
        gl={{ antialias: true }}
        camera={{ position: [0, 3.6, -5.2], fov: 50, near: 0.3, far: 90 }}
        frameloop={phase === 'demo' || phase === 'course' ? 'always' : 'demand'}
      >
        <SceneCourse
          etat={etat}
          pas={pas}
          r={REGLAGE_DEFI}
          coureursDe={coureurs}
          glissade={false}
          palette={PALETTES.prairie}
          mouvementReduit={mouvementReduit}
          graine={niveau}
        />
        {contre && <SuivreNom nomRef={nom} />}
      </Canvas>
      {contre && phase !== 'choix' && (
        <span ref={nom} className="course-nom" aria-hidden="true">
          {ami.pseudo}
        </span>
      )}

      {phase !== 'choix' && (
        <>
          <div className="course-haut duo" aria-hidden="true">
            <span className="course-ligne">
              {contre && (
                <span className="course-tete ami" style={{ left: `${hud.ami * 100}%` }}>
                  <AvatarJoueur avatar={ami.avatar} />
                </span>
              )}
              <span className="course-tete moi" style={{ left: `${hud.moi * 100}%` }}>
                <AvatarJoueur avatar={moi} />
              </span>
              <span className="course-drapeau" />
            </span>
          </div>
          <button
            type="button"
            className="course-quitter"
            onPointerDown={(ev) => ev.stopPropagation()}
            onClick={onQuitter}
          >
            {TC.quitter}
          </button>
        </>
      )}
      {phase === 'course' && hud.heurt && (
        <p className="course-heurt" role="status">
          {TC.heurt}
        </p>
      )}
      {phase === 'demo' && <DemoGestes glisse={TC.demoGlisse} saute={TC.demoSaute} />}

      {phase === 'choix' && (
        <>
          <PortraitsCochons cochons={cochons} onPris={() => portraits((n) => n + 1)} />
          <div className="course-voile" />
          <div className="course-carte course-choix" role="dialog" aria-labelledby="course-qui">
            {contre && (
              <div className="course-contre" aria-hidden="true">
                <AvatarJoueur avatar={moi} />
                <b>{TD.contre}</b>
                <AvatarJoueur avatar={ami.avatar} />
              </div>
            )}
            <h2 id="course-qui">
              {contre ? remplir(TD.quiContre, { pseudo: ami.pseudo }) : TD.quiPour}
            </h2>
            <p className="course-petit">{but}</p>
            <div className="course-grille">
              {cochons.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={c.id === choisi?.id}
                  onClick={() => {
                    setChoisi(c);
                    onCoureur(c.id);
                  }}
                >
                  <span>{portraitPris(c) && <img src={portraitPris(c)} alt="" />}</span>
                  <b>{c.nom}</b>
                </button>
              ))}
            </div>
            <div className="course-boutons">
              <button
                type="button"
                className="course-bouton principal"
                onClick={() => setPhase('demo')}
                autoFocus
              >
                {TC.courir}
              </button>
              <button type="button" className="course-bouton" onClick={onQuitter}>
                {TC.quitter}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

const ICI = new Vector3();
/** Le nom de l'ami reste au-dessus de son cochon d'Inde ; caché quand il n'est plus à l'écran. */
function SuivreNom({ nomRef }: { nomRef: RefObject<HTMLSpanElement | null> }): null {
  useFrame(({ camera, scene, size }) => {
    const el = nomRef.current;
    const g = scene.getObjectByName('coureur:1');
    if (!el || !g) return;
    camera.updateMatrixWorld();
    ICI.copy(g.position).setY(1.25).project(camera);
    const vu = ICI.z < 1 && Math.abs(ICI.x) < 1.1 && Math.abs(ICI.y) < 1;
    el.style.opacity = vu ? '1' : '0';
    const x = ((ICI.x + 1) / 2) * size.width;
    const y = ((1 - ICI.y) / 2) * size.height;
    el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
  });
  return null;
}
