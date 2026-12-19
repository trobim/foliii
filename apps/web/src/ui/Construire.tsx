import { useEffect, useId, useRef } from 'react';
import {
  ACHATS,
  CONSTRUCTIONS,
  POTS_ACHETABLES,
  TEXTES_MARCHE,
  type Achat,
  type AchatId,
  type ConstructionId,
} from '@foliii/content';
import { etatAchat, type EtatAchat, type Ferme } from '@foliii/game-core';
import { Dialogue } from './Dialogues';
import { IconeFermer } from './Icones';
import { ICONES_CULTURES, ICONES_MARCHE, Illustration } from './Illustrations';
import { ligneEtatAchat } from './MarcheCartes';
import { remplir, TI } from './textes';
import { VIGNETTES_CONSTRUCTION } from './constructions';

const L = TEXTES_MARCHE.libelles;

const EN_PLUS = TEXTES_MARCHE.constructions;

/** Les textes des constructions (tous dans @foliii/content). */
export const TC = {
  /** « +5 confort ». */
  confort: (n: number) => remplir(EN_PLUS.confort, { n }),
  deplacer: EN_PLUS.deplacer,
} as const;

/** L'achat d'une construction (toutes sont dans ACHATS, vérifié par les tests). */
export function achatConstruction(id: ConstructionId): Achat {
  return ACHATS.find((a) => a.id === id) ?? ACHATS[0]!;
}

/** L'achat d'un id du catalogue (construction ou petit pot), toujours dans ACHATS. */
function achatDe(id: AchatId): Achat {
  return ACHATS.find((a) => a.id === id) ?? ACHATS[0]!;
}

const estPotAchetable = (id: AchatId) => (POTS_ACHETABLES as readonly AchatId[]).includes(id);

/**
 * Les cartes du catalogue : les constructions (ordre de CONSTRUCTIONS), puis le prochain petit pot
 * à acheter (un seul à la fois, dans l'ordre de POTS_ACHETABLES ; aucun quand les quatre sont là).
 */
export function idsCatalogue(ferme: Ferme): AchatId[] {
  const pot = POTS_ACHETABLES.find((p) => etatAchat(ferme, p).etat !== 'achete');
  return [...CONSTRUCTIONS, ...(pot ? [pot] : [])];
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
  const id = achat.id;
  const pot = estPotAchetable(id);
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
        {pot ? (
          <Illustration emoji={ICONES_CULTURES.pot} classe="construction-vignette" />
        ) : (
          <img
            className="construction-vignette"
            src={VIGNETTES_CONSTRUCTION[id as ConstructionId]}
            alt=""
            width={256}
            height={256}
            draggable={false}
          />
        )}
        {verrou && <Illustration emoji={ICONES_MARCHE.cadenas} classe="construction-cadenas" />}
      </span>
      <h3 id={idNom} className="construction-nom">
        {achat.nom}
      </h3>
      {pot ? (
        <p className="construction-confort">{achat.pitch}</p>
      ) : (
        <Confort points={pointsConfort(achat)} />
      )}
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
 * « + » → Construire : les constructions dans l'ordre de CONSTRUCTIONS, puis le prochain petit
 * pot (`idsCatalogue`), en grille (2 colonnes sur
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
            {idsCatalogue(ferme).map((id) => (
              <CarteCatalogue
                key={id}
                achat={achatDe(id)}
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
  onDeplacer: () => void;
  onFermer: () => void;
}

/**
 * Petite carte crème : vignette, nom, pitch, « +N confort ». Boutons d'un mot : Fermer, Déplacer.
 */
export function CarteConstruction({ id, onDeplacer, onFermer }: CarteConstructionProps) {
  const achat = achatConstruction(id);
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
