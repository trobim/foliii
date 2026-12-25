import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  JEUX,
  PLACES_LIBRES,
  TEXTES_CHAMPIONS,
  TEXTES_PORTAIL,
  type Jeu,
  type JeuId,
} from '@foliii/content';
import { langue, LANGUES, NOMS_LANGUES, deuxPoints } from '@foliii/langues';
import { choisirLangue } from '@foliii/langues/page';
import { AvatarCochon, Trophee } from '../DessinsCourrier';
import type { Api } from '../api';
import type { Stockage } from '../sauvegarde';
import { remplir } from '../textes';
import type { Joueur } from '@foliii/protocol';
import farmCarre from '../images/jeu-farm-carre.webp';
import farmLarge from '../images/jeu-farm-large.webp';
import logo from '../images/logo.webp';
import guardCarre from '../images/jeu-guard-carre.webp';
import guardLarge from '../images/jeu-guard-large.webp';
import metalCarre from '../images/jeu-metal-carre.webp';
import metalLarge from '../images/jeu-metal-large.webp';
import popCarre from '../images/jeu-pop-carre.webp';
import popLarge from '../images/jeu-pop-large.webp';
import { CadeauJour } from './CadeauJour';
import { Champions } from './Champions';
import { useHorsLigne } from './useHorsLigne';

const T = TEXTES_PORTAIL;

/** Une scène carrée, et une large pour le téléphone couché, titre compris. */
const SCENES: Readonly<Record<JeuId, { carre: string; large: string }>> = {
  farm: { carre: farmCarre, large: farmLarge },
  metal: { carre: metalCarre, large: metalLarge },
  pop: { carre: popCarre, large: popLarge },
  guard: { carre: guardCarre, large: guardLarge },
};

/** Même condition que dans portail.css : pas assez de hauteur pour des scènes carrées. */
const COUCHE = '(min-aspect-ratio: 1/1) and (max-height: 599.98px)';

/** Une scène de jeu : toute l'image se touche, le bouton dit « Jouer » (ou « Bientôt », ou « Avec Internet »). */
function SceneJeu({ jeu, joignable }: { jeu: Jeu; joignable: boolean }) {
  const jouable = jeu.ouvert && joignable;
  const attente = jeu.ouvert ? T.internet : T.bientot;
  const image = (
    <>
      <picture>
        <source media={COUCHE} srcSet={SCENES[jeu.id].large} />
        <img className="jeu-image" src={SCENES[jeu.id].carre} alt="" />
      </picture>
      <span className="jeu-bouton" aria-hidden="true">
        {jouable ? T.jouer : attente}
      </span>
    </>
  );
  if (!jouable) {
    return (
      <div
        className={`jeu jeu-${jeu.id} jeu-ferme`}
        role="img"
        aria-label={deuxPoints(jeu.nom, attente)}
      >
        {image}
      </div>
    );
  }
  // Les réglages d'essai de l'adresse (?fps, ?qualite=…) suivent dans le jeu.
  return (
    <a
      className={`jeu jeu-${jeu.id}`}
      href={`${jeu.adresse}${window.location.search}`}
      aria-label={deuxPoints(T.jouer, jeu.nom)}
    >
      {image}
    </a>
  );
}

/** Silhouette du prochain jeu : un cochon d'Inde qu'on ne connaît pas encore. */
function PlaceLibre() {
  return (
    <div className="place-libre" role="img" aria-label={T.placeLibre}>
      <svg viewBox="0 0 100 84" aria-hidden="true">
        <ellipse cx="50" cy="78" rx="42" ry="5" className="place-ombre" />
        <g className="place-cochon">
          <ellipse cx="16" cy="22" rx="12" ry="10" transform="rotate(-35 16 22)" />
          <ellipse cx="84" cy="22" rx="12" ry="10" transform="rotate(35 84 22)" />
          <rect x="18" y="62" width="18" height="17" rx="8" />
          <rect x="64" y="62" width="18" height="17" rx="8" />
          <ellipse cx="50" cy="41" rx="42" ry="33" />
        </g>
        <text x="50" y="53" textAnchor="middle" className="place-question">
          ?
        </text>
      </svg>
      <span>{T.bientot}</span>
    </div>
  );
}

interface Props {
  /** Le joueur connecté (null : parcours automatiques sans compte). */
  joueur: Pick<Joueur, 'id' | 'pseudo'> | null;
  api: Pick<Api, 'cadeauJour' | 'ouvrirCadeauJour' | 'champions' | 'listeAmis'>;
  stockage: Stockage;
  onDeconnecter: () => void;
}

/**
 * Choix du jeu (rendu « A, deux grandes scènes », choisi par Fabio le 25 décembre 2026) : une
 * grande scène par jeu, puis des places « Bientôt » pour les prochains. En haut, rien que des
 * icônes (Fabio, même jour) : le cadeau s'il attend, les champions, le compte. Pas de titre écrit.
 */
export function ChoixJeu({ joueur, api, stockage, onDeconnecter }: Props) {
  const [compteOuvert, setCompteOuvert] = useState(false);
  /** Déconnexion en cours : la ferme finit d'être envoyée. */
  const [depart, setDepart] = useState(false);
  const compte = useRef<HTMLDivElement>(null);
  const horsLigne = useHorsLigne();
  const [course, setCourse] = useState(false);
  const trophee = useRef<HTMLButtonElement>(null);
  // Un appui ailleurs ou Échap referme le petit panneau du compte.
  useEffect(() => {
    if (!compteOuvert) return;
    const ailleurs = (e: PointerEvent) => {
      if (e.target instanceof Node && !compte.current?.contains(e.target)) setCompteOuvert(false);
    };
    const echap = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCompteOuvert(false);
    };
    document.addEventListener('pointerdown', ailleurs);
    document.addEventListener('keydown', echap);
    return () => {
      document.removeEventListener('pointerdown', ailleurs);
      document.removeEventListener('keydown', echap);
    };
  }, [compteOuvert]);

  return (
    <>
      <main className="portail" data-testid="choix-jeu" inert={course}>
        <header className="portail-haut">
          <h1 className="portail-titre">
            <img className="portail-logo" src={logo} alt={T.titre} />
          </h1>
          {joueur !== null && (
            <div className="portail-droite">
              <CadeauJour key={joueur.id} api={api} stockage={stockage} joueurId={joueur.id} />
              <button
                ref={trophee}
                type="button"
                className="bouton rond"
                aria-label={TEXTES_CHAMPIONS.titre}
                aria-haspopup="dialog"
                disabled={depart}
                onClick={() => setCourse(true)}
              >
                <Trophee classe="portail-trophee" />
              </button>
              <div ref={compte} className="portail-compte">
                <button
                  type="button"
                  className="bouton rond"
                  aria-label={remplir(T.compte, { pseudo: joueur.pseudo })}
                  aria-expanded={compteOuvert}
                  onClick={() => setCompteOuvert(!compteOuvert)}
                >
                  <AvatarCochon cle={joueur.id} classe="portail-avatar" />
                </button>
                {compteOuvert && (
                  <div className="portail-panneau">
                    <p className="portail-pseudo" data-testid="pseudo-connecte">
                      {joueur.pseudo}
                    </p>
                    <p className="portail-hors-ligne">
                      {horsLigne.toutPret ? T.horsLignePret : T.horsLigneBientot}
                    </p>
                    <div className="portail-langues" role="group" aria-label={T.langue}>
                      {LANGUES.map((l) => (
                        <button
                          key={l}
                          type="button"
                          className="bouton portail-langue"
                          lang={l}
                          aria-pressed={l === langue()}
                          disabled={depart}
                          onClick={() => choisirLangue(l)}
                        >
                          {NOMS_LANGUES[l]}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      className="bouton portail-deconnecter"
                      disabled={depart}
                      aria-busy={depart}
                      onClick={() => {
                        setDepart(true);
                        onDeconnecter();
                      }}
                    >
                      {T.deconnecter}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </header>
        <div className="portail-jeux" inert={depart}>
          {JEUX.map((jeu) => (
            <SceneJeu key={jeu.id} jeu={jeu} joignable={horsLigne.joignable(jeu)} />
          ))}
        </div>
        <div className="portail-places" inert={depart}>
          {Array.from({ length: PLACES_LIBRES }, (_, i) => (
            <PlaceLibre key={i} />
          ))}
        </div>
      </main>
      {course && joueur !== null && (
        <Champions
          api={api}
          moi={joueur.id}
          onFermer={() => {
            // La page n'est plus inerte seulement après le rendu : le focus revient ensuite.
            flushSync(() => setCourse(false));
            trophee.current?.focus();
          }}
        />
      )}
    </>
  );
}
