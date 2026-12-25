import { useEffect, useId, useRef, useState } from 'react';
import {
  NOUVEAUTES,
  TEXTES_TUTO,
  type CarteGuide,
  type IdNouveau,
  type IdTuileGuide,
  type TuileGuide,
} from '@foliii/content';
import { reperesTuto, type Reperes, type RepereEcran } from '../scene/reperesTuto';
import { Dialogue } from './Dialogues';
import { IconeCadenas, IconeFermer, IconePiquou } from './Icones';
import { DessinGant, ICONES_TUTO, Illustration } from './Illustrations';
import { EMBLEMES } from './mondes';
import { remplir } from './textes';
import { GUIDE, tuileVerrouillee, typo, type CibleEcran, type VueTuto } from './tuto';

/* ============================================================================
 * Le doigt de Piquou et son projecteur
 * ========================================================================== */

/** Où est la cible à l'écran (px CSS), ou null si elle n'est pas là. */
export function repereDe(cible: CibleEcran, reperes: Reperes = reperesTuto): RepereEcran | null {
  if (cible.genre === 'geste') return null;
  if (cible.genre === 'scene') {
    const r = reperes.lire(cible.nom);
    return r?.visible ? r : null;
  }
  const el = document.querySelector<HTMLElement>(`[data-tuto="${cible.id}"]`);
  if (!el) return null;
  const b = el.getBoundingClientRect();
  if (b.width === 0 || b.height === 0) return null;
  return {
    x: b.left + b.width / 2,
    y: b.top + b.height / 2,
    haut: b.top,
    rayon: Math.max(b.width, b.height) / 2 + 10,
    visible: true,
  };
}

/** Place prise par le gant à droite de son bout (px) : plus près du bord, il se retourne. */
const LARGEUR_GANT = 90;

interface PropsDoigt {
  cible: CibleEcran;
  /** Voile sombre avec un trou lumineux autour de la cible (premiers pas). */
  voile: boolean;
  mouvementReduit: boolean;
  /** Magasin des repères (tests). */
  reperes?: Reperes;
}

/**
 * Le gros doigt (gant blanc, ondes de toucher) qui montre la cible et la suit, avec, au besoin,
 * le voile sombre troué autour d'elle. Ni le doigt ni le voile n'attrapent les touchers : on
 * touche l'objet réel dessous. Position mise à jour dans une boucle requestAnimationFrame,
 * directement dans le DOM (pas de rendu React à chaque image).
 */
export function DoigtGuide({ cible, voile, mouvementReduit, reperes = reperesTuto }: PropsDoigt) {
  const refDoigt = useRef<HTMLDivElement>(null);
  const refVoile = useRef<HTMLDivElement>(null);
  const cle = cible.genre === 'scene' ? cible.nom : cible.genre === 'ui' ? cible.id : 'geste';

  useEffect(() => {
    if (cible.genre === 'geste') return;
    const retirer = cible.genre === 'scene' ? reperes.demander(cible.nom) : () => undefined;
    let id = 0;
    const poser = () => {
      const r = repereDe(cible, reperes);
      const doigt = refDoigt.current;
      const v = refVoile.current;
      if (doigt) {
        doigt.dataset.visible = r ? 'oui' : 'non';
        if (r) {
          // Le bout de l'index touche l'objet un peu à droite de son centre, la main en dessous ;
          // près du bord droit de l'écran, la main passe de l'autre côté (gant retourné).
          const gauche = r.x > window.innerWidth - LARGEUR_GANT;
          const dx = (gauche ? -0.1 : 0.1) * r.rayon;
          doigt.dataset.cote = gauche ? 'gauche' : 'droite';
          doigt.style.transform = `translate(${Math.round(r.x + dx)}px, ${Math.round(r.y)}px)`;
        }
      }
      if (v) {
        v.dataset.visible = r ? 'oui' : 'non';
        if (r) {
          v.style.setProperty('--trou-x', `${Math.round(r.x)}px`);
          v.style.setProperty('--trou-y', `${Math.round(r.y)}px`);
          v.style.setProperty('--trou-r', `${Math.round(r.rayon + 12)}px`);
        }
      }
      id = requestAnimationFrame(poser);
    };
    poser();
    return () => {
      cancelAnimationFrame(id);
      retirer();
    };
    // `cle` résume la cible.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cle, reperes]);

  if (cible.genre === 'geste') {
    return (
      <div
        className={`doigt-tuto doigt-geste${mouvementReduit ? ' immobile' : ''}`}
        role="img"
        aria-label={TEXTES_TUTO.doigt}
        data-testid="doigt-tuto"
        data-cible="geste"
      >
        <span className="doigt-pince" aria-hidden="true">
          <span />
          <span />
        </span>
        <DessinGant classe="doigt-gant" />
      </div>
    );
  }
  return (
    <>
      {voile && (
        <div
          ref={refVoile}
          className="voile-tuto"
          data-visible="non"
          aria-hidden="true"
          data-testid="voile-tuto"
        />
      )}
      <div
        ref={refDoigt}
        className={`doigt-tuto${mouvementReduit ? ' immobile' : ''}`}
        data-visible="non"
        role="img"
        aria-label={TEXTES_TUTO.doigt}
        data-testid="doigt-tuto"
        data-cible={cle}
      >
        <span className="doigt-pivot">
          <span className="doigt-ondes" aria-hidden="true">
            <span />
            <span />
          </span>
          <DessinGant classe="doigt-gant" />
        </span>
      </div>
    </>
  );
}

/* ============================================================================
 * Bandeau des premiers pas (en haut, dans la zone des messages)
 * ========================================================================== */

interface PropsBandeau {
  vue: VueTuto;
  onPasser: () => void;
  /** Bouton d'un mot (étape caméra : « OK » après quelques secondes). */
  bouton?: { texte: string; onClick: () => void } | null;
}

export function BandeauTuto({ vue, onPasser, bouton }: PropsBandeau) {
  return (
    <section
      className={vue.attente ? 'bandeau-tuto attente' : 'bandeau-tuto'}
      aria-label={TEXTES_TUTO.bandeau.nom}
      data-testid="bandeau-tuto"
    >
      <IconePiquou classe="bandeau-tuto-piquou" />
      <p className="bandeau-tuto-texte" role="status">
        {typo(vue.consigne)}
      </p>
      <span className="bandeau-tuto-compteur">{vue.compteur}</span>
      {bouton && (
        <button type="button" className="bouton bandeau-tuto-ok" onClick={bouton.onClick}>
          {bouton.texte}
        </button>
      )}
      <button type="button" className="bouton lien-tuto" onClick={onPasser}>
        {TEXTES_TUTO.bandeau.passer}
      </button>
    </section>
  );
}

/* ============================================================================
 * Carte de bienvenue (nouvelle ferme) et proposition (ancienne ferme)
 * ========================================================================== */

interface PropsAccueilTuto {
  /** Bienvenue (Go / Passer) ou proposition (Go / Non). */
  genre: 'bienvenue' | 'proposition';
  onGo: () => void;
  onNon: () => void;
}

/**
 * Piquou en grand, sa bulle et un gros bouton Go (rendu TUTO-1). Pour une ancienne ferme, la
 * même carte propose « Un petit tour du jeu ? » (Go / Non).
 */
export function CarteAccueilTuto({ genre, onGo, onNon }: PropsAccueilTuto) {
  const idTitre = useId();
  const refGo = useRef<HTMLButtonElement>(null);
  useEffect(() => refGo.current?.focus(), []);
  const B = TEXTES_TUTO.bienvenue;
  const P = TEXTES_TUTO.proposition;
  const texte = genre === 'bienvenue' ? B.texte : P.texte;
  return (
    <div className="voile voile-accueil-tuto">
      <div
        className={`carte-accueil-tuto carte-${genre}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={genre === 'bienvenue' ? idTitre : `${idTitre}-texte`}
        data-testid={`carte-${genre}`}
      >
        {genre === 'bienvenue' && (
          <h2 id={idTitre} className="masque">
            {B.titre}
          </h2>
        )}
        <div className="accueil-tuto-bulle">
          <IconePiquou classe="accueil-tuto-piquou" />
          <p id={`${idTitre}-texte`} className="accueil-tuto-texte">
            {typo(texte)}
          </p>
        </div>
        <div className="accueil-tuto-actions">
          {genre === 'proposition' && (
            <button type="button" className="bouton accueil-tuto-non" onClick={onNon}>
              {P.non}
            </button>
          )}
          <button ref={refGo} type="button" className="bouton bouton-go" onClick={onGo}>
            {genre === 'bienvenue' ? B.go : P.go}
          </button>
          {genre === 'bienvenue' && (
            <button type="button" className="bouton lien-tuto accueil-tuto-passer" onClick={onNon}>
              {B.passer}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * Cartes « Nouveau ! »
 * ========================================================================== */

/** Le dessin de chaque carte « Nouveau ! ». */
export const DESSIN_NOUVEAU: Record<IdNouveau, string> = {
  envie: ICONES_TUTO.coeur,
  cacheCache: ICONES_TUTO.cacheCache,
  course: ICONES_TUTO.course,
  cabane: ICONES_TUTO.cabane,
  construire: ICONES_TUTO.marteau,
  jardin: ICONES_TUTO.terrain,
  potager: ICONES_TUTO.salade,
  verger: ICONES_TUTO.pomme,
  copains: ICONES_TUTO.boite,
  perou: ICONES_TUTO.avion,
  neige: ICONES_TUTO.flocon,
  volcan: EMBLEMES.volcan,
  jungle: EMBLEMES.jungle,
  espace: EMBLEMES.espace,
};

/** Trois lignes (ou moins) numérotées « 1. », « 2. »… par l'interface. */
function Lignes({ lignes }: { lignes: readonly string[] }) {
  return (
    <ol className="lignes-tuto">
      {lignes.map((l, i) => (
        <li key={l}>
          <span className="lignes-tuto-n" aria-hidden="true">
            {i + 1}.
          </span>
          <span>{typo(l)}</span>
        </li>
      ))}
    </ol>
  );
}

interface PropsNouveau {
  id: IdNouveau;
  /** Le bouton d'un mot (« Jouer », « Voir », « OK »). */
  onBouton: () => void;
  /** La croix (ou Échap, ou un toucher à côté). */
  onFermer: () => void;
}

/** Carte « Nouveau ! » (rendu TUTO-4) : titre, dessin, 3 lignes numérotées, bouton, croix. */
export function CarteNouveau({ id, onBouton, onFermer }: PropsNouveau) {
  const fermer = useRef(onFermer);
  useEffect(() => {
    fermer.current = onFermer;
  });
  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      fermer.current();
    };
    window.addEventListener('keydown', touche, true);
    return () => window.removeEventListener('keydown', touche, true);
  }, []);
  const carte = NOUVEAUTES.find((c) => c.id === id);
  if (!carte) return null;
  return (
    <Dialogue
      // « cache-cache » ne se coupe pas au trait d'union.
      titre={typo(carte.titre)}
      onAnnuler={onFermer}
      classe="carte-nouveau"
      classeVoile="voile-nouveau"
      fermer={TEXTES_TUTO.nouveau.fermer}
    >
      <Illustration emoji={DESSIN_NOUVEAU[id]} classe="carte-nouveau-dessin" />
      <Lignes lignes={carte.lignes} />
      <div className="dialogue-boutons">
        <button
          type="button"
          className="bouton dialogue-bouton principal"
          data-focus-depart=""
          data-testid={`nouveau-${id}`}
          onClick={onBouton}
        >
          {carte.bouton}
        </button>
      </div>
    </Dialogue>
  );
}

/* ============================================================================
 * Guide de Piquou (rendu TUTO-5)
 * ========================================================================== */

/** Les dessins de chaque tuile (un ou deux). */
export const DESSINS_TUILE: Record<IdTuileGuide, readonly string[]> = {
  soigner: [ICONES_TUTO.carotte, ICONES_TUTO.eau],
  bebes: [ICONES_TUTO.nid],
  villageois: [ICONES_TUTO.villageois],
  construire: [ICONES_TUTO.marteau, ICONES_TUTO.cabane],
  cacheCache: [ICONES_TUTO.cacheCache],
  course: [ICONES_TUTO.course],
  copains: [ICONES_TUTO.boite],
  mondes: [ICONES_TUTO.flocon],
};

interface PropsGuide {
  /** Niveau du joueur (tuiles verrouillées en dessous de leur niveau). */
  niveau: number;
  onFermer: () => void;
  /** « Montre » : le guide se ferme et le doigt montre la cible de la tuile. */
  onMontre: (tuile: TuileGuide) => void;
  /** « Revoir le tuto » : retour aux premiers pas. */
  onRevoir: () => void;
}

export function GuidePiquou({ niveau, onFermer, onMontre, onRevoir }: PropsGuide) {
  const idTitre = useId();
  const [ouverte, setOuverte] = useState<IdTuileGuide | null>(null);
  const [statut, setStatut] = useState('');
  const page = useRef<HTMLDivElement>(null);
  const G = TEXTES_TUTO.guide;
  const tuile = GUIDE.find((t) => t.id === ouverte) ?? null;

  useEffect(() => {
    const premier = page.current?.querySelector<HTMLElement>('[data-focus-depart]');
    (premier ?? page.current)?.focus();
  }, [ouverte]);

  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // Écouté avant celui de l'écran : Échap ne ferme rien d'autre derrière le guide.
      e.stopImmediatePropagation();
      if (ouverte) setOuverte(null);
      else onFermer();
    };
    window.addEventListener('keydown', touche, true);
    return () => window.removeEventListener('keydown', touche, true);
  }, [ouverte, onFermer]);

  return (
    <div className="voile voile-guide">
      <div
        ref={page}
        className="guide-piquou"
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitre}
        tabIndex={-1}
        data-testid="guide-piquou"
      >
        <button
          type="button"
          className="bouton rond fermer guide-fermer"
          aria-label={G.fermer}
          onClick={onFermer}
        >
          <IconeFermer />
        </button>
        <header className="guide-entete">
          <IconePiquou classe="guide-piquou-avatar" />
          <h2 id={idTitre} className="guide-titre">
            {typo(tuile ? tuile.nom : G.titre)}
          </h2>
        </header>
        <p className="guide-statut" role="status">
          {statut}
        </p>
        {tuile ? (
          <TuileOuverte
            tuile={tuile}
            onRetour={() => setOuverte(null)}
            onMontre={() => onMontre(tuile)}
          />
        ) : (
          <>
            <ul className="guide-grille">
              {GUIDE.map((t, i) => {
                const verrou = tuileVerrouillee(t, niveau);
                return (
                  <li key={t.id}>
                    <button
                      type="button"
                      className={verrou ? 'bouton tuile-guide verrouillee' : 'bouton tuile-guide'}
                      data-focus-depart={i === 0 ? '' : undefined}
                      data-tuile={t.id}
                      onClick={() => {
                        if (verrou) setStatut(typo(remplir(G.pasEncore, { n: t.niveau })));
                        else {
                          setStatut('');
                          setOuverte(t.id);
                        }
                      }}
                    >
                      <span className="tuile-guide-dessins" aria-hidden="true">
                        {DESSINS_TUILE[t.id].map((d) => (
                          <Illustration key={d} emoji={d} classe="tuile-guide-dessin" />
                        ))}
                      </span>
                      <span className="tuile-guide-nom">{typo(t.nom)}</span>
                      {verrou && (
                        <span className="tuile-guide-verrou">
                          <IconeCadenas classe="tuile-guide-cadenas" />
                          {remplir(G.cadenas, { n: t.niveau })}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
            <button type="button" className="bouton lien-tuto guide-revoir" onClick={onRevoir}>
              {G.revoir}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function TuileOuverte({
  tuile,
  onRetour,
  onMontre,
}: {
  tuile: TuileGuide;
  onRetour: () => void;
  onMontre: () => void;
}) {
  const G = TEXTES_TUTO.guide;
  return (
    <div className="guide-tuile">
      <div className="guide-cartes">
        {tuile.cartes.map((c: CarteGuide) => (
          <section key={c.titre} className="guide-carte" aria-label={c.titre}>
            <h3 className="guide-carte-titre">{typo(c.titre)}</h3>
            <Lignes lignes={c.lignes} />
          </section>
        ))}
      </div>
      <div className="dialogue-boutons guide-boutons">
        <button
          type="button"
          className="bouton dialogue-bouton secondaire"
          data-focus-depart=""
          onClick={onRetour}
        >
          {G.retour}
        </button>
        <button type="button" className="bouton dialogue-bouton principal" onClick={onMontre}>
          {G.montre}
        </button>
      </div>
    </div>
  );
}

/* ============================================================================
 * Étape caméra : le joueur a-t-il tourné ou zoomé ?
 * ========================================================================== */

/** Distance (px) d'un glissé sur la scène qui compte comme « la caméra a tourné ». */
export const GLISSE_CAMERA_PX = 40;

/**
 * Pendant l'étape caméra : appelle `onBouge` une fois au premier vrai geste sur la scène (glisser
 * d'au moins GLISSE_CAMERA_PX, deux doigts, molette). Les touchers sur les boutons ne comptent pas.
 */
export function useGesteCamera(actif: boolean, onBouge: () => void) {
  const rappel = useRef(onBouge);
  useEffect(() => {
    rappel.current = onBouge;
  });
  useEffect(() => {
    if (!actif) return;
    const doigts = new Map<number, { x: number; y: number }>();
    let fait = false;
    const bouge = () => {
      if (fait) return;
      fait = true;
      rappel.current();
    };
    const surScene = (e: Event) => (e.target as HTMLElement | null)?.tagName === 'CANVAS';
    const bas = (e: PointerEvent) => {
      if (!surScene(e)) return;
      doigts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (doigts.size >= 2) bouge();
    };
    const deplace = (e: PointerEvent) => {
      const d = doigts.get(e.pointerId);
      if (d && Math.hypot(e.clientX - d.x, e.clientY - d.y) >= GLISSE_CAMERA_PX) bouge();
    };
    const haut = (e: PointerEvent) => doigts.delete(e.pointerId);
    const molette = (e: WheelEvent) => {
      if (surScene(e)) bouge();
    };
    window.addEventListener('pointerdown', bas, true);
    window.addEventListener('pointermove', deplace, true);
    window.addEventListener('pointerup', haut, true);
    window.addEventListener('pointercancel', haut, true);
    window.addEventListener('wheel', molette, true);
    return () => {
      window.removeEventListener('pointerdown', bas, true);
      window.removeEventListener('pointermove', deplace, true);
      window.removeEventListener('pointerup', haut, true);
      window.removeEventListener('pointercancel', haut, true);
      window.removeEventListener('wheel', molette, true);
    };
  }, [actif]);
}
