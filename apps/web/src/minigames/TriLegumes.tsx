import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { MINI_DEFIS } from '@foliii/content';
import { Illustration } from '../ui/Illustrations';
import {
  DessinCarotte,
  DessinPanier,
  DessinPoubelle,
  DessinPourri,
  DessinRetour,
  DessinSalade,
} from './Dessins';
import { JaugeTemps } from './JaugeTemps';
import { TME as AJ, remplir } from './textes';
import {
  avancerTri,
  demarrerTri,
  gesteTapis,
  legumeCourant,
  trierAvecVerrou,
  type Cible,
  type Legume,
  type TriVerrouille,
} from './logique';
import { useBoucle } from './useBoucle';

const R = MINI_DEFIS.tri;

const CIBLES: readonly { cible: Cible; legume: Legume }[] = [
  { cible: 'gauche', legume: 'carotte' },
  { cible: 'centre', legume: 'pourri' },
  { cible: 'droite', legume: 'salade' },
];

function DessinLegume({ legume, classe }: { legume: Legume; classe?: string }) {
  if (legume === 'carotte') return <DessinCarotte classe={classe} />;
  if (legume === 'salade') return <DessinSalade classe={classe} />;
  return <DessinPourri classe={classe} />;
}

/**
 * Démonstration (3 s) : une carotte file dans le bac de gauche, une salade dans celui de droite,
 * puis un légume pourri tombe dans la poubelle au centre ; la main fait chaque geste.
 */
export function DemoTri() {
  return (
    <div className="md-demo md-demo-tri">
      <span className="md-demo-bac gauche">
        <DessinPanier />
      </span>
      <span className="md-demo-bac centre">
        <DessinPoubelle />
      </span>
      <span className="md-demo-bac droite">
        <DessinPanier />
      </span>
      <DessinCarotte classe="md-demo-legume carotte" />
      <DessinSalade classe="md-demo-legume salade" />
      <DessinPourri classe="md-demo-legume pourri" />
      <span className="md-main md-main-tri">
        <Illustration emoji="👆" />
      </span>
    </div>
  );
}

function Bac({
  cible,
  legume,
  retour,
  actif,
  onTrier,
}: {
  cible: Cible;
  legume: Legume;
  retour: { bon: boolean; cle: number } | null;
  actif: boolean;
  onTrier: (c: Cible) => void;
}) {
  return (
    <button
      type="button"
      className={`bouton md-bac ${cible}`}
      disabled={!actif}
      onClick={() => onTrier(cible)}
    >
      <span
        className={`md-bac-dessin${retour ? (retour.bon ? ' bon' : ' oups') : ''}`}
        key={`dessin-${retour?.cle ?? 'repos'}`}
      >
        <DessinLegume legume={legume} classe="md-bac-legume" />
        {cible === 'centre' ? (
          <DessinPoubelle classe="md-bac-panier" />
        ) : (
          <DessinPanier classe="md-bac-panier" />
        )}
      </span>
      <span className="md-bac-texte">{AJ[cible]}</span>
      {retour && (
        <span className="md-retour" key={`retour-${retour.cle}`} aria-hidden="true">
          <DessinRetour bon={retour.bon} />
        </span>
      )}
    </button>
  );
}

interface Props {
  graine: number;
  actif: boolean;
  onResultat: (reussi: boolean) => void;
}

/**
 * Les légumes descendent le tapis un par un, de plus en plus vite. On touche une cible (bac des
 * carottes, poubelle, bac des salades), ou on glisse le légume (gauche, droite, vers le bas pour
 * la poubelle). Toucher le tapis sans glisser ne trie rien. Un légume qui arrive en bas sans être
 * trié est une erreur. Un 2e appui trop rapproché (double appui) est ignoré.
 */
export function TriLegumes({ graine, actif, onResultat }: Props) {
  const [jeu, setJeu] = useState<TriVerrouille>(() => ({
    etat: demarrerTri(graine),
    dernierAppui: null,
  }));
  const etat = jeu.etat;
  const depart = useRef<{ x: number; y: number } | null>(null);

  useBoucle(actif && !etat.fini, (dt) => setJeu((j) => ({ ...j, etat: avancerTri(j.etat, dt) })));

  const signale = useRef(false);
  useEffect(() => {
    if (etat.fini && !signale.current) {
      signale.current = true;
      onResultat(etat.reussi);
    }
  }, [etat, onResultat]);

  const trier = (cible: Cible) => {
    if (!actif) return;
    const maintenant = performance.now();
    setJeu((j) => trierAvecVerrou(j, cible, maintenant));
  };

  useEffect(() => {
    if (!actif) return;
    const touches: Record<string, Cible> = {
      ArrowLeft: 'gauche',
      ArrowRight: 'droite',
      ArrowDown: 'centre',
    };
    const clavier = (ev: globalThis.KeyboardEvent) => {
      const cible = touches[ev.key];
      if (!cible) return;
      ev.preventDefault();
      // Touche gardée enfoncée : la répétition automatique ne trie pas toute la file.
      if (ev.repeat) return;
      const maintenant = performance.now();
      setJeu((j) => trierAvecVerrou(j, cible, maintenant));
    };
    window.addEventListener('keydown', clavier);
    return () => window.removeEventListener('keydown', clavier);
  }, [actif]);

  const surAppui = (ev: PointerEvent<HTMLDivElement>) => {
    depart.current = { x: ev.clientX, y: ev.clientY };
    ev.currentTarget.setPointerCapture?.(ev.pointerId);
  };
  const surLacher = (ev: PointerEvent<HTMLDivElement>) => {
    if (depart.current === null) return;
    const dx = ev.clientX - depart.current.x;
    const dy = ev.clientY - depart.current.y;
    depart.current = null;
    // Seul un vrai glissé trie ; un toucher court sur le tapis ou le légume ne fait rien.
    const cible = gesteTapis(dx, dy);
    if (cible) trier(cible);
  };

  const legume = legumeCourant(etat);
  const d = etat.dernier;
  const retourDe = (c: Cible) => (d && d.cible === c ? { bon: d.bon, cle: etat.index } : null);
  const parti = etat.sequence[etat.index - 1];

  return (
    <div className="md-jeu md-jeu-tri">
      <JaugeTemps temps={etat.temps} duree={R.dureeSecondes} />
      <ol className="md-progression" aria-label={remplir(AJ.progression, { n: etat.index })}>
        {etat.sequence.map((l, i) => (
          <li key={i} className={i < etat.index ? 'fait' : i === etat.index ? 'courant' : ''}>
            {i < etat.index && <DessinLegume legume={l} />}
          </li>
        ))}
      </ol>
      <div
        className="md-tapis"
        role="img"
        aria-label={legume ? remplir(AJ.legume, { nom: AJ[legume] }) : undefined}
        data-legume={legume ?? undefined}
        onPointerDown={surAppui}
        onPointerUp={surLacher}
        onPointerCancel={() => {
          depart.current = null;
        }}
      >
        <span className="md-tapis-bande" aria-hidden="true" />
        {legume && (
          <span
            className={`md-legume ${legume}`}
            key={etat.index}
            style={{ ['--p' as string]: etat.position.toFixed(4) }}
          >
            <DessinLegume legume={legume} />
          </span>
        )}
        {d && parti && (
          <span
            className={`md-legume-part ${d.cible ?? 'tombe'}`}
            key={`part-${etat.index}`}
            style={{ ['--p' as string]: d.position.toFixed(4) }}
            aria-hidden="true"
          >
            <DessinLegume legume={parti} />
          </span>
        )}
        {d && d.cible === null && (
          <span
            className="md-retour md-retour-tombe"
            key={`tombe-${etat.index}`}
            aria-hidden="true"
          >
            <DessinRetour bon={false} />
          </span>
        )}
      </div>
      <div className="md-bacs">
        {CIBLES.map(({ cible, legume: l }) => (
          <Bac
            key={cible}
            cible={cible}
            legume={l}
            retour={retourDe(cible)}
            actif={actif && !!legume}
            onTrier={trier}
          />
        ))}
      </div>
    </div>
  );
}
