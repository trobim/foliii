import { useEffect, useRef, useState } from 'react';
import { TEXTES } from '@foliii/content';
import { retirerAccueilStatique, useChargement } from './chargement';
import { prechargerSons } from './sons';
import fond from './images/accueil-fond.webp';

const T = TEXTES.compte.accueil;

/** L'écran d'accueil reste au moins ce temps (le titre a le temps d'être vu). */
export const ACCUEIL_DUREE_MIN_MS = 900;
/** Au-delà, on entre même si un modèle 3D traîne (il finira derrière). */
export const ACCUEIL_SECOURS_MS = 20_000;
/** Barre pleine : le temps de la voir avant d'entrer. */
const ENTREE_MS = 350;

interface PropsAccueil {
  /** Tout est prêt : on entre dans la ferme (« Jouer » a déjà été touché sur la page des jeux). */
  onPret: () => void;
  /** La ferme du compte a été lue (ou il n'y a pas de compte). */
  sauvegarde: boolean;
  /** Volume des effets (Réglages) : à 0, les petits sons ne sont pas chargés. */
  effets: number;
}

/**
 * Écran d'accueil (rendu Gemini « Accueil A ») : titre en feutrine, Popcorn et Chocolat sur leur
 * île avec Piquou, une barre de chargement où glisse une botte de foin, puis la ferme s'ouvre.
 * La même image est déjà dans farm/index.html (montrée avant le code) : cet écran prend sa place
 * sans que rien ne bouge, puis la barre apparaît et avance une seule fois, jusqu'à ce que tout
 * soit prêt (modèles 3D, textures, sons, police, ferme du compte : voir chargement.ts).
 */
export function EcranAccueil({ onPret, sauvegarde, effets }: PropsAccueil) {
  // En attente tant que le chargement des sons n’a pas dit combien il y en a.
  const [sons, setSons] = useState({ charges: 0, total: 1 });
  // Une seule fois, au volume de départ (le réglage changé ensuite ne relance rien).
  const [volumeDepart] = useState(effets);
  useEffect(() => {
    prechargerSons(volumeDepart, (charges, total) => setSons({ charges, total }));
  }, [volumeDepart]);
  const chargement = useChargement({ sauvegarde, sons });
  const [dureeMin, setDureeMin] = useState(false);
  const [secours, setSecours] = useState(false);
  useEffect(() => {
    const a = window.setTimeout(() => setDureeMin(true), ACCUEIL_DUREE_MIN_MS);
    const b = window.setTimeout(() => setSecours(true), ACCUEIL_SECOURS_MS);
    return () => {
      window.clearTimeout(a);
      window.clearTimeout(b);
    };
  }, []);
  // L'image d'abord : la barre n'apparaît qu'une fois notre image (la même que celle
  // d'index.html, déjà en cache) affichable ; l'accueil d'index.html s'en va à ce moment-là.
  const image = useRef<HTMLImageElement>(null);
  const [imagePrete, setImagePrete] = useState(false);
  useEffect(() => {
    const img = image.current;
    let vivant = true;
    const prete = () => {
      if (!vivant) return;
      retirerAccueilStatique();
      setImagePrete(true);
    };
    // decode() : l'image est vraiment prête à peindre (pas seulement téléchargée).
    const decodee = img && typeof img.decode === 'function' ? img.decode() : Promise.resolve();
    void decodee.then(prete, prete);
    return () => {
      vivant = false;
    };
  }, []);
  // Une fois prêt, on entre (même si un fichier 3D de plus se met à charger).
  const [dejaPret, setDejaPret] = useState(false);
  const pretMaintenant = imagePrete && (secours || (dureeMin && chargement.pret));
  if (pretMaintenant && !dejaPret) setDejaPret(true);
  const pret = dejaPret || pretMaintenant;
  const pourcent = pret ? 100 : chargement.pourcent;
  useEffect(() => {
    if (!pret) return;
    // La barre pleine se voit un instant avant d'entrer.
    const id = window.setTimeout(onPret, ENTREE_MS);
    return () => window.clearTimeout(id);
  }, [pret, onPret]);

  return (
    <div className="page-accueil accueil" data-testid="accueil" data-pret={pret ? '' : undefined}>
      <img ref={image} className="accueil-fond" src={fond} alt={TEXTES.interface.titre} />
      <div className={imagePrete ? 'accueil-bas' : 'accueil-bas accueil-bas-cache'}>
        <div
          className="accueil-barre"
          role="progressbar"
          aria-label={T.barre}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pourcent}
        >
          <span className="accueil-barre-remplie" style={{ width: `${pourcent}%` }}>
            <span className="accueil-foin" aria-hidden="true" />
          </span>
        </div>
        <p className="accueil-chargement" aria-live="polite">
          {T.chargement}
        </p>
      </div>
    </div>
  );
}
