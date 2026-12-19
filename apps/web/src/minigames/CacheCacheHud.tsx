import { TEXTES_CACHE_CACHE as TC } from '@foliii/content';
import { carottePossible, type EtatCacheCache } from './cacheCache';
import { DessinCarotte } from './Dessins';
import { remplir } from './textes';
import './cachecache.css';

export interface PropsCacheCacheHud {
  etat: EtatCacheCache;
  /** Toucher les carottes (useCacheCache().utiliserIndice). */
  onCarotte: () => void;
  /**
   * Trouvée : pièces gagnées selon game-core (0 = plus de pièces aujourd'hui, texte
   * `gagneSansPieces`). Absent : réponse pas encore là, seul « Trouvée ! » s'affiche.
   */
  pieces?: number | undefined;
  /** Texte de fin déjà prêt (message de game-core résolu) : prioritaire sur `pieces`. */
  message?: string | undefined;
  onRejouer: () => void;
  onFermer: () => void;
  mouvementReduit?: boolean | undefined;
}

/** Minuteur rond : un anneau qui se vide doucement et les secondes au centre (jamais de rouge). */
function Minuteur({ restantMs, dureeMs }: { restantMs: number; dureeMs: number }) {
  const reste = dureeMs > 0 ? Math.max(0, Math.min(1, restantMs / dureeMs)) : 0;
  const secondes = Math.ceil(Math.max(0, restantMs) / 1000);
  const tour = 2 * Math.PI * 19;
  return (
    <span
      className="cc-minuteur"
      role="timer"
      aria-label={`${TC.libelles.minuteur} : ${secondes} s`}
    >
      <svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">
        <circle cx="24" cy="24" r="19" className="cc-minuteur-fond" />
        <circle
          cx="24"
          cy="24"
          r="19"
          className="cc-minuteur-reste"
          strokeDasharray={tour.toFixed(2)}
          strokeDashoffset={(tour * (1 - reste)).toFixed(2)}
          transform="rotate(-90 24 24)"
        />
      </svg>
      <span className="cc-minuteur-texte" aria-hidden="true">
        {secondes}
      </span>
    </span>
  );
}

/**
 * Compte à rebours de la démo (3, 2, 1) : même pastille ronde que le minuteur, le chiffre grossit
 * à chaque seconde. Visuel seulement (le bandeau dit déjà « Regarde bien… »).
 */
function CompteARebours({ n }: { n: number }) {
  return (
    <span className="cc-minuteur cc-compte" aria-hidden="true" data-compte={n}>
      <span key={n} className="cc-minuteur-texte cc-compte-chiffre">
        {n}
      </span>
    </span>
  );
}

/** Une pièce dessinée (pas d'émoji système). */
function DessinPiece() {
  return (
    <svg className="cc-piece" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <circle cx="16" cy="16" r="13" fill="#f2c75c" stroke="#c48a1e" strokeWidth="3" />
      <circle cx="16" cy="16" r="7.5" fill="none" stroke="#e0a73a" strokeWidth="2.5" />
      <path
        d="M10 11q3-3 7-3"
        stroke="#fff3c4"
        strokeWidth="2.5"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

/** Espace insécable avant « ? ! : ; » (typographie française) : pas de « ? » seul à la ligne. */
const insecable = (texte: string) => texte.replace(/ ([?!:;])/g, '\u00a0$1');

function texteFin({ etat, pieces, message }: PropsCacheCacheHud): string | null {
  if (message !== undefined) return message;
  if (etat.phase === 'ratee') return TC.fin.rate;
  if (pieces === undefined) return null;
  return pieces > 0 ? remplir(TC.fin.gagne, { n: pieces }) : TC.fin.gagneSansPieces;
}

/**
 * Surcouche 2D du cache-cache : UN seul bandeau crème en haut, rien d'autre à l'écran (la partie
 * se joue en touchant les cachettes dans la scène). Démo : « Regarde bien où elle va… » et le
 * compte à rebours 3-2-1 à la fin. Recherche : « Où est Chocolat ? Touche un ? » (ou, en
 * première partie bloquée, « Touche une carotte : indice ! » avec la première carotte qui
 * clignote), minuteur rond et carottes. Fin : le bandeau s'agrandit (texte de fin, « Rejouer »
 * et « Fermer »).
 */
export function CacheCacheHud(props: PropsCacheCacheHud) {
  const { etat, onCarotte, pieces, onRejouer, onFermer, mouvementReduit = false } = props;
  const fin = etat.phase === 'trouvee' || etat.phase === 'ratee';
  const titre =
    etat.phase === 'demo'
      ? TC.bandeaux.demo
      : etat.phase === 'recherche'
        ? etat.carotteGuidee
          ? TC.bandeaux.carotteGuidee
          : TC.bandeaux.recherche
        : etat.phase === 'trouvee'
          ? TC.bandeaux.trouvee
          : null;
  const brut = fin ? texteFin(props) : null;
  const resultat = brut === null ? null : insecable(brut);
  const avecPieces = etat.phase === 'trouvee' && props.message === undefined && (pieces ?? 0) > 0;
  const actif = carottePossible(etat);
  const compte = etat.phase === 'demo' ? etat.demo.compteARebours : null;

  return (
    <div
      className={`cc-hud${mouvementReduit ? ' md-calme' : ''}`}
      data-phase={etat.phase}
      data-carottes={etat.indicesRestants}
    >
      <section className="cc-bandeau">
        {titre !== null && (
          <div className="cc-ligne">
            <p className="cc-titre" aria-live="polite">
              {insecable(titre)}
            </p>
            {compte !== null && <CompteARebours n={compte} />}
            {etat.phase === 'recherche' && (
              <>
                <Minuteur restantMs={etat.restantMs} dureeMs={etat.dureeRechercheMs} />
                <button
                  type="button"
                  className="cc-carottes"
                  onClick={onCarotte}
                  disabled={!actif}
                  aria-label={remplir(TC.libelles.carotte, { n: etat.indicesRestants })}
                  data-bout={etat.bout ? 'oui' : undefined}
                  data-guidee={etat.carotteGuidee ? 'oui' : undefined}
                >
                  {Array.from({ length: etat.indicesTotal }, (_, k) => (
                    <DessinCarotte
                      key={k}
                      classe={`cc-carotte${k < etat.indicesRestants ? '' : ' mangee'}${
                        etat.carotteGuidee && k === 0 ? ' guidee' : ''
                      }`}
                    />
                  ))}
                </button>
              </>
            )}
          </div>
        )}

        {fin && (
          <div className="cc-fin">
            {resultat !== null && (
              <p className={`cc-resultat${avecPieces ? ' pieces' : ''}`} aria-live="polite">
                {avecPieces && <DessinPiece />}
                <span>{resultat}</span>
              </p>
            )}
            <div className="cc-boutons">
              <button type="button" className="bouton cc-rejouer" onClick={onRejouer}>
                {TC.boutons.rejouer}
              </button>
              <button type="button" className="bouton cc-fermer" onClick={onFermer}>
                {TC.boutons.fermer}
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
