import { deuxPoints } from '@foliii/langues';
import { ACHATS, NOURRITURES, TEXTES_MARCHE, type Achat, type AchatId } from '@foliii/content';
import type { EtatAchat, PrixConfier } from '@foliii/game-core';
import { Dialogue } from './Dialogues';
import { IconeFermer } from './Icones';
import { ICONES_CULTURES, ICONES_MARCHE, ICONES_TUTO, Illustration } from './Illustrations';
import { estConstruction, VIGNETTES_CONSTRUCTION } from './constructions';
import { IMAGES_ALLURES } from './allures';
import { remplir, TI } from './textes';

/** Les libellés du marché (tous dans @foliii/content). */
const L = TEXTES_MARCHE.libelles;

/* ============================================================================
 * Bandeau du mode « confier » (en haut, dans la pile des messages)
 * ========================================================================== */

interface BandeauProps {
  /** Prénom du villageois touché. */
  prenom: string;
  /** Sa commande, prête à afficher (`texteDe(messageCommande(...))`). */
  commande: string;
  /** Pièces promises si la commande est remplie (`recompenseCommande`). */
  recompense: number | null;
  /** Croix : sortir du mode confier (comme un toucher sur le sol ou Échap). */
  onAnnuler: () => void;
}

/**
 * La commande du villageois touché et la consigne « Touche le cochon d'Inde à lui confier », en
 * haut sous les coins. Reste tant que le mode confier dure (pas de minuterie) ; la croix, un
 * toucher sur le sol ou Échap l'annulent.
 */
export function BandeauCommande({ prenom, commande, recompense, onAnnuler }: BandeauProps) {
  return (
    <div className="bandeau-confier" data-testid="bandeau-confier" role="status">
      <p className="bandeau-commande">
        <strong className="bandeau-nom">{deuxPoints(prenom)}</strong> {commande}
      </p>
      <button
        type="button"
        className="bouton rond bandeau-annuler"
        aria-label={TI.annuler}
        onClick={onAnnuler}
      >
        <IconeFermer />
      </button>
      <p className="bandeau-ligne">
        {recompense !== null && (
          <span className="bandeau-recompense">
            <Illustration emoji={ICONES_MARCHE.piece} classe="bandeau-piece" />
            <span aria-hidden="true">{recompense}</span>
            {/* La phrase entière reste lue ; à l'œil, la pièce et le nombre suffisent. */}
            <span className="masque">
              {remplir(TEXTES_MARCHE.commandes.recompense, { n: recompense })}
            </span>
          </span>
        )}
        <span className="bandeau-aide">{TEXTES_MARCHE.commandes.aide}</span>
      </p>
    </div>
  );
}

/** Un prénom (« Mamie Rose ») ne se coupe jamais en deux lignes : espaces insécables. */
export function insecable(texte: string): string {
  return texte.replace(/ /g, '\u00a0');
}

/* ============================================================================
 * Carte de confirmation : « Confier Biscotte à Mamie Rose ? » Oui / Non
 * ========================================================================== */

interface ConfierProps {
  nom: string;
  prenom: string;
  prix: PrixConfier;
  onOui: () => void;
  onNon: () => void;
}

/**
 * Petite carte crème : le prix (pièce dessinée), les bonus en icônes, puis Oui / Non. Le focus
 * part sur « Non » : un Entrée ou un doigt pressé par erreur ne fait jamais partir le cochon d'Inde.
 */
export function CarteConfier({ nom, prenom, prix, onOui, onNon }: ConfierProps) {
  return (
    <Dialogue
      titre={remplir(TEXTES_MARCHE.confier.question, {
        nom: insecable(nom),
        nom2: insecable(prenom),
      })}
      onAnnuler={onNon}
      classe="carte-marche carte-confier"
    >
      <p className="carte-prix" data-testid="prix-confier">
        <Illustration emoji={ICONES_MARCHE.piece} classe="carte-prix-piece" />
        {remplir(L.prix, { n: prix.prix })}
      </p>
      {(prix.commandeRemplie || prix.tresContent || prix.renommeePourcent > 0) && (
        <ul className="carte-bonus">
          {prix.commandeRemplie && (
            <li className="bonus-commande">
              <Illustration emoji={ICONES_MARCHE.etoile} classe="bonus-icone" />
              {remplir(L.bonusCommande, { n: prix.bonusCommandePourcent })}
            </li>
          )}
          {prix.tresContent && (
            <li className="bonus-content">
              <Illustration emoji={ICONES_MARCHE.coeur} classe="bonus-icone" />
              {remplir(L.bonusTresContent, { n: prix.bonusTresContentPourcent })}
            </li>
          )}
          {prix.renommeePourcent > 0 && (
            <li className="bonus-renommee">
              <Illustration emoji={ICONES_MARCHE.etoile} classe="bonus-icone" />
              {remplir(L.bonusRenommee, { n: prix.renommeePourcent })}
            </li>
          )}
        </ul>
      )}
      {!prix.commandeRemplie && (
        <p className="dialogue-texte carte-note">
          {remplir(TEXTES_MARCHE.confier.pasLaCommande, { nom2: prenom })}
        </p>
      )}
      <div className="dialogue-boutons">
        <button
          type="button"
          className="bouton dialogue-bouton secondaire"
          data-focus-depart=""
          onClick={onNon}
        >
          {L.non}
        </button>
        <button
          type="button"
          className="bouton dialogue-bouton principal"
          data-tuto="confier"
          onClick={onOui}
        >
          {L.oui}
        </button>
      </div>
    </Dialogue>
  );
}

/* ============================================================================
 * Carte d'achat (emplacement de la mangeoire, de l'abreuvoir ; « Agrandir » de la cabane)
 * ========================================================================== */

const GRANULES = NOURRITURES.find((n) => n.id === 'granules')?.emoji ?? TI.emojis.satiete;
const FOIN = NOURRITURES.find((n) => n.id === 'foin')?.emoji ?? TI.emojis.satiete;

/** L'image 3D d'un achat, s'il en a une (constructions, allures des objets qui s'améliorent). */
export const vignetteAchat = (id: AchatId): string | undefined =>
  estConstruction(id) ? VIGNETTES_CONSTRUCTION[id] : IMAGES_ALLURES[id];

/** Dessin de chaque achat sur sa carte. */
export const DESSIN_ACHAT: Record<AchatId, string> = {
  mangeoire: FOIN,
  abreuvoir: TI.emojis.eau,
  cabane: ICONES_MARCHE.terrain1,
  cabaneEtage: ICONES_MARCHE.terrain2,
  cabaneManoir: ICONES_MARCHE.terrain3,
  cachetteMaison: ICONES_MARCHE.cabane,
  cachetteFoin: ICONES_MARCHE.cabane,
  jouets: ICONES_MARCHE.cabane,
  tunnel: ICONES_MARCHE.cabane,
  solDoux: ICONES_MARCHE.cabane,
  aireJeu: ICONES_MARCHE.cabane,
  fontaine: ICONES_MARCHE.cabane,
  grandeRoue: ICONES_MARCHE.cabane,
  serre: ICONES_MARCHE.champignon,
  enclos: ICONES_MARCHE.jardinCopains,
  potager: '🥕',
  verger: '🍎',
  pot3: ICONES_CULTURES.pot,
  pot4: ICONES_CULTURES.pot,
  pot5: ICONES_CULTURES.pot,
  pot6: ICONES_CULTURES.pot,
  gardeManger2: ICONES_CULTURES.gardeManger,
  gardeManger3: ICONES_CULTURES.gardeManger,
  gardeManger4: ICONES_CULTURES.gardeManger,
  gardeManger5: ICONES_CULTURES.gardeManger,
  abreuvoir3: TI.emojis.eau,
  abreuvoir4: TI.emojis.eau,
  abreuvoir5: TI.emojis.eau,
  mangeoire3: FOIN,
  mangeoire4: FOIN,
  mangeoire5: FOIN,
};

interface AchatProps {
  achat: Achat;
  /** `etatAchat(ferme, achat.id)` de game-core. */
  etat: EtatAchat;
  /** Une ligne de plus sous le titre (extension : le côté choisi, « Agrandir à gauche »). */
  sousTitre?: string | undefined;
  /** Le confort de la ferme est au maximum : la carte n'en promet pas. */
  confortPlein?: boolean;
  onAcheter: () => void;
  onFermer: () => void;
  /** Ouverte depuis « Construire » ou le garde-manger : la flèche y revient, la croix ferme tout. */
  onRetour?: (() => void) | undefined;
}

/** Ce que dit la carte sous le prix, selon l'état (rien quand on peut l'acheter). */
export function ligneEtatAchat(etat: EtatAchat): { texte: string; cadenas: boolean } | null {
  switch (etat.etat) {
    case 'disponible':
      return null;
    case 'pasAssez':
      return { texte: remplir(L.manque, { n: etat.manque }), cadenas: false };
    case 'pasDePlace':
      return { texte: TEXTES_MARCHE.achats.pasDePlace, cadenas: false };
    case 'niveau':
      return { texte: remplir(L.cadenasNiveau, { n: etat.niveau }), cadenas: true };
    case 'requiert':
      return {
        texte: remplir(TEXTES_MARCHE.achats.requiert, {
          nom: ACHATS.find((a) => a.id === etat.achat)?.nom ?? etat.achat,
        }),
        cadenas: true,
      };
    case 'bientot':
      return { texte: L.bientot, cadenas: false };
    case 'achete':
      return { texte: L.dejaAchete, cadenas: false };
  }
}

/**
 * Ce qu'un achat apporte : un dessin et deux ou trois mots chacun. Confort de la ferme déjà au
 * maximum (`confortPlein`) : un jouet de plus n'en donne pas, il est là pour s'amuser.
 */
export function avantagesDe(
  achat: Achat,
  confortPlein = false,
): { emoji: string; texte: string }[] {
  const e = achat.effet;
  const A = TEXTES_MARCHE.constructions.avantages;
  switch (e.genre) {
    case 'confort':
      if (confortPlein) return [{ emoji: ICONES_MARCHE.etoile, texte: A.amuser }];
      return [
        {
          emoji: ICONES_MARCHE.confort,
          texte: remplir(TEXTES_MARCHE.constructions.confort, { n: e.points }),
        },
      ];
    case 'places':
      return [
        ...(achat.id === 'potager' ? [{ emoji: ICONES_TUTO.carotte, texte: A.potager }] : []),
        ...(achat.id === 'verger' ? [{ emoji: DESSIN_ACHAT.verger, texte: A.verger }] : []),
        { emoji: ICONES_MARCHE.cabane, texte: remplir(A.places, { n: e.placesEnPlus }) },
        ...(e.nidsEnPlus ? [{ emoji: ICONES_TUTO.nid, texte: A.nid }] : []),
      ];
    case 'gardeManger':
      return [
        { emoji: ICONES_CULTURES.panier, texte: remplir(A.gardeManger, { n: e.places }) },
        ...(e.granulesParJour
          ? [{ emoji: GRANULES, texte: remplir(A.granulesParJour, { n: e.granulesParJour }) }]
          : []),
      ];
    case 'pousseRapide':
      return [{ emoji: ICONES_TUTO.carotte, texte: remplir(A.pousseRapide, { n: e.pourcent }) }];
    case 'croissanceRapide':
      return [{ emoji: ICONES_MARCHE.bebe, texte: remplir(A.croissanceRapide, { n: e.minutes }) }];
    case 'serre':
      return [{ emoji: ICONES_MARCHE.champignon, texte: A.serre }];
    case 'pot':
      return [{ emoji: ICONES_TUTO.carotte, texte: A.pot }];
    case 'besoinAuto':
      return [{ emoji: DESSIN_ACHAT[achat.id], texte: A[e.besoin] }];
    case 'bientot':
      return [];
  }
}

/**
 * Carte d'achat : nom, grand dessin, ce que ça apporte, puis un seul grand bouton « Acheter » avec
 * le prix ; la croix ferme. Pas assez de pièces : bouton grisé et « Encore 12 pièces » ; niveau trop
 * bas : cadenas et « Niveau 2 » ; déjà acheté : « Déjà installé », sans bouton. Les règles viennent
 * toutes de `etatAchat` (game-core).
 */
export function CarteAchat({
  achat,
  etat,
  sousTitre,
  confortPlein = false,
  onAcheter,
  onFermer,
  onRetour,
}: AchatProps) {
  const ligne = ligneEtatAchat(etat);
  const fini = etat.etat === 'achete' || etat.etat === 'bientot';
  const vignette = vignetteAchat(achat.id);
  return (
    <Dialogue
      titre={achat.nom}
      onAnnuler={onRetour ?? onFermer}
      fermer={TI.fermer}
      onFermer={onFermer}
      {...(onRetour ? { retour: TI.retourPages } : {})}
      classe={`carte-marche carte-achat etat-${etat.etat}`}
    >
      <span className="carte-achat-dessin" aria-hidden="true">
        {vignette ? (
          <img
            className="carte-construction-vignette"
            src={vignette}
            alt=""
            width={256}
            height={256}
            draggable={false}
          />
        ) : (
          <Illustration emoji={DESSIN_ACHAT[achat.id]} classe="carte-achat-illustration" />
        )}
        {(etat.etat === 'niveau' || etat.etat === 'requiert') && (
          <Illustration emoji={ICONES_MARCHE.cadenas} classe="carte-achat-cadenas" />
        )}
      </span>
      {sousTitre && (
        <p className="carte-achat-cote" data-testid="cote-achat">
          {sousTitre}
        </p>
      )}
      <ul className="carte-achat-avantages">
        {avantagesDe(achat, confortPlein).map((a) => (
          <li key={a.texte}>
            <Illustration emoji={a.emoji} classe="carte-achat-avantage-dessin" />
            {a.texte}
          </li>
        ))}
      </ul>
      {ligne && (
        <p
          className={`carte-etat-achat${ligne.cadenas ? ' avec-cadenas' : ''}`}
          data-testid="etat-achat"
        >
          {ligne.cadenas && <Illustration emoji={ICONES_MARCHE.cadenas} classe="bonus-icone" />}
          {ligne.texte}
        </p>
      )}
      {!fini && (
        <button
          type="button"
          className="bouton dialogue-bouton principal carte-achat-acheter"
          disabled={etat.etat !== 'disponible'}
          onClick={onAcheter}
        >
          {L.acheter}
          <span className="masque">, {remplir(L.prix, { n: achat.prix })}</span>
          <span className="carte-achat-prix" aria-hidden="true">
            <Illustration emoji={ICONES_MARCHE.piece} classe="construction-piece" />
            {achat.prix}
          </span>
        </button>
      )}
    </Dialogue>
  );
}
