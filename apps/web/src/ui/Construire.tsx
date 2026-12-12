import { useEffect, useId, useRef } from 'react';
import {
  ACHATS,
  CONSTRUCTIONS,
  ENCLOS_COPAINS,
  TEXTES_MARCHE,
  TEXTES_PLACEMENT,
  type Achat,
  type AchatId,
  type ConstructionId,
} from '@foliii/content';
import { etatAchat, type Cochon, type EtatAchat, type Ferme } from '@foliii/game-core';
import { Dialogue } from './Dialogues';
import { IconeFermer } from './Icones';
import { ICONES_MARCHE, Illustration } from './Illustrations';
import { ligneEtatAchat } from './MarcheCartes';
import { remplir, TI } from './textes';
import { VIGNETTES_CONSTRUCTION } from './constructions';

const L = TEXTES_MARCHE.libelles;

/*
 * Textes des constructions : tous dans @foliii/content. `TEXTES_MARCHE.constructions` est demandé
 * à game-designer ; on l'y lit dès qu'il existe et, en attendant, on reprend des textes déjà dans
 * le contenu (même principe que `TP` dans deplacement.ts).
 */
type TextesConstructions = Partial<{
  /** « +{n} confort ». */
  confort: string;
  /** Bouton d'un mot de la carte d'une construction posée. */
  deplacer: string;
  /** Titre des places de l'enclos des copains. */
  copains: string;
  /** Enclos des copains vide. */
  personne: string;
}>;
const EN_PLUS =
  (TEXTES_MARCHE as typeof TEXTES_MARCHE & { constructions?: TextesConstructions }).constructions ??
  {};

/** Les textes des constructions, avec les repli tirés du contenu existant. */
export const TC = {
  /** « +5 confort » ; en attendant le contenu : « +5 Bonheur » (titre de la jauge). */
  confort: (n: number) => remplir(EN_PLUS.confort ?? `+{n} ${TI.titresJauges.bonheur}`, { n }),
  /** « Déplacer » (premier mot de « Déplacer {nom} » en attendant le contenu). */
  deplacer:
    EN_PLUS.deplacer ??
    (TEXTES_PLACEMENT as { deplacer?: string }).deplacer?.split(' ')[0] ??
    TEXTES_PLACEMENT.tourner,
  copains: EN_PLUS.copains ?? L.enclos,
  personne: EN_PLUS.personne ?? null,
} as const;

/** L'achat d'une construction (toutes sont dans ACHATS, vérifié par les tests). */
export function achatConstruction(id: ConstructionId): Achat {
  return ACHATS.find((a) => a.id === id) ?? ACHATS[0]!;
}

/** Points de confort d'une construction (0 si son effet n'en donne pas). */
export function pointsConfort(achat: Achat): number {
  return achat.effet.genre === 'confort' ? achat.effet.points : 0;
}

/** « ❤ +5 confort » : le cœur dessiné et le texte court. */
function Confort({ points }: { points: number }) {
  return (
    <p className="construction-confort">
      <Illustration emoji={ICONES_MARCHE.confort} classe="construction-coeur" />
      {TC.confort(points)}
    </p>
  );
}

/* ============================================================================
 * Le catalogue « Construire » (plein écran, mode concentration)
 * ========================================================================== */

interface CatalogueProps {
  ferme: Ferme;
  /** Acheter (ouvre la carte d'achat, qui confirme). */
  onChoisir: (id: AchatId) => void;
  onFermer: () => void;
}

/** Une carte du catalogue : vignette, nom, confort, puis prix et Acheter, ou l'état. */
function CarteCatalogue({
  achat,
  etat,
  onChoisir,
}: {
  achat: Achat;
  etat: EtatAchat;
  onChoisir: () => void;
}) {
  const idNom = useId();
  const id = achat.id as ConstructionId;
  const ligne = ligneEtatAchat(etat);
  const verrou = etat.etat === 'niveau' || etat.etat === 'requiert';
  const achete = etat.etat === 'achete';
  const prix = etat.etat === 'disponible' || etat.etat === 'pasAssez';
  return (
    <li
      className={`construction etat-${etat.etat}`}
      data-testid={`construction-${id}`}
      data-etat={etat.etat}
    >
      <span className="construction-dessin">
        <img
          className="construction-vignette"
          src={VIGNETTES_CONSTRUCTION[id]}
          alt=""
          width={256}
          height={256}
          draggable={false}
        />
        {verrou && <Illustration emoji={ICONES_MARCHE.cadenas} classe="construction-cadenas" />}
      </span>
      <h3 id={idNom} className="construction-nom">
        {achat.nom}
      </h3>
      <Confort points={pointsConfort(achat)} />
      <div className="construction-bas">
        {prix && (
          <p className="construction-prix">
            <Illustration emoji={ICONES_MARCHE.piece} classe="construction-piece" />
            {remplir(L.prix, { n: achat.prix })}
          </p>
        )}
        {ligne && (
          <p
            className={`construction-etat${verrou ? ' avec-cadenas' : ''}${achete ? ' installe' : ''}`}
          >
            {ligne.texte}
          </p>
        )}
        {prix && (
          <button
            type="button"
            className="bouton dialogue-bouton principal construction-acheter"
            aria-describedby={idNom}
            disabled={etat.etat !== 'disponible'}
            onClick={onChoisir}
          >
            {L.acheter}
          </button>
        )}
      </div>
    </li>
  );
}

/**
 * « + » → Construire : les constructions dans l'ordre de CONSTRUCTIONS, en grille (2 colonnes sur
 * téléphone, plus sur tablette), qui défile. Les états viennent tous de `etatAchat` (game-core).
 * Acheter ouvre la carte d'achat existante (pitch, prix, Plus tard / Acheter) : l'achat est
 * toujours confirmé.
 */
export function Catalogue({ ferme, onChoisir, onFermer }: CatalogueProps) {
  const carte = useRef<HTMLDivElement>(null);
  useEffect(() => {
    carte.current?.focus();
  }, []);
  return (
    <div className="voile voile-carnet">
      <div
        ref={carte}
        className="carnet catalogue"
        role="dialog"
        aria-modal="true"
        aria-label={TI.construire}
        tabIndex={-1}
        data-testid="catalogue"
      >
        <header className="catalogue-tete">
          <button
            type="button"
            className="bouton rond carnet-fermer"
            aria-label={TI.fermer}
            onClick={onFermer}
          >
            <IconeFermer />
          </button>
          <h2 className="carnet-titre">
            <Illustration emoji={TI.emojis.construire} classe="carnet-titre-icone" />
            {TI.construire}
          </h2>
          <p className="catalogue-pieces">
            <Illustration emoji={ICONES_MARCHE.piece} classe="construction-piece" />
            <span className="masque">{remplir(L.prix, { n: ferme.pieces })}</span>
            <span aria-hidden="true">{ferme.pieces}</span>
          </p>
        </header>
        <div className="carnet-panneau">
          <ul className="catalogue-grille">
            {CONSTRUCTIONS.map((id) => (
              <CarteCatalogue
                key={id}
                achat={achatConstruction(id)}
                etat={etatAchat(ferme, id)}
                onChoisir={() => onChoisir(id)}
              />
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * Carte d'une construction posée (toucher court dans la scène)
 * ========================================================================== */

interface CarteConstructionProps {
  id: ConstructionId;
  /** Les copains dans l'enclos (`copainsEnclos`), pour la carte du 2e enclos. */
  copains: readonly Cochon[];
  onDeplacer: () => void;
  onFermer: () => void;
}

/**
 * Petite carte crème : vignette, nom, pitch, « +N confort » ; pour le 2e enclos, les places des
 * copains (leur nom, ou une place vide). Boutons d'un mot : Fermer, Déplacer.
 */
export function CarteConstruction({ id, copains, onDeplacer, onFermer }: CarteConstructionProps) {
  const achat = achatConstruction(id);
  const vides = Math.max(0, ENCLOS_COPAINS.places - copains.length);
  return (
    <Dialogue titre={achat.nom} onAnnuler={onFermer} classe="carte-marche carte-construction">
      <img
        className="carte-construction-vignette"
        src={VIGNETTES_CONSTRUCTION[id]}
        alt=""
        width={256}
        height={256}
        draggable={false}
      />
      <p className="dialogue-texte">{achat.pitch}</p>
      <Confort points={pointsConfort(achat)} />
      {id === 'enclos' && (
        <div className="enclos-copains" data-testid="enclos-copains">
          <h3 className="enclos-titre">
            <Illustration emoji={ICONES_MARCHE.enclos} classe="construction-coeur" />
            {TC.copains}
          </h3>
          <ul className="enclos-places">
            {copains.map((c) => (
              <li key={c.id} className="enclos-place pleine">
                {c.nom}
              </li>
            ))}
            {Array.from({ length: vides }, (_, i) => (
              <li key={`vide-${i}`} className="enclos-place vide" aria-hidden="true" />
            ))}
          </ul>
          {copains.length === 0 && TC.personne && <p className="carte-note">{TC.personne}</p>}
        </div>
      )}
      <div className="dialogue-boutons">
        <button
          type="button"
          className="bouton dialogue-bouton secondaire"
          data-focus-depart=""
          onClick={onFermer}
        >
          {TI.fermer}
        </button>
        <button
          type="button"
          className="bouton dialogue-bouton principal"
          data-testid="construction-deplacer"
          onClick={onDeplacer}
        >
          {TC.deplacer}
        </button>
      </div>
    </Dialogue>
  );
}
