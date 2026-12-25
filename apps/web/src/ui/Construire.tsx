import { useEffect, useId, useRef } from 'react';
import {
  ACHATS,
  CONFORT,
  CONSTRUCTIONS,
  NOURRITURES,
  POTS_ACHETABLES,
  TEXTES_MARCHE,
  TEXTES_RESERVE,
  type Achat,
  type AchatId,
  type ConstructionId,
  type ObjetId,
} from '@foliii/content';
import { confortFerme, etatAchat, reserveDe, type EtatAchat, type Ferme } from '@foliii/game-core';
import { IconeFermer } from './Icones';
import { ICONES_CULTURES, ICONES_MARCHE, ICONES_OBJET, Illustration } from './Illustrations';
import { nomObjet } from './deplacement';
import { ligneEtatAchat } from './MarcheCartes';
import { remplir, TI } from './textes';
import { VIGNETTES_CONSTRUCTION } from './constructions';

const L = TEXTES_MARCHE.libelles;

const EN_PLUS = TEXTES_MARCHE.constructions;

/** Les textes des constructions (tous dans @foliii/content). */
export const TC = {
  /** « +5 confort ». */
  confort: (n: number) => remplir(EN_PLUS.confort, { n }),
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
  /** « Sortir » un objet de la réserve : il revient dans la ferme, à poser (Tourner, OK). */
  onSortir?: ((objet: ObjetId) => void) | undefined;
  onFermer: () => void;
}

/** Dessin d'un objet de la réserve : la vignette d'une construction, sinon une illustration. */
function DessinReserve({ objet }: { objet: ObjetId }) {
  if ((CONSTRUCTIONS as readonly string[]).includes(objet)) {
    return (
      <img
        className="reserve-vignette"
        src={VIGNETTES_CONSTRUCTION[objet as ConstructionId]}
        alt=""
        width={256}
        height={256}
        draggable={false}
      />
    );
  }
  const emoji =
    objet === 'mangeoire'
      ? (NOURRITURES.find((n) => n.id === 'foin')?.emoji ?? ICONES_MARCHE.cabane)
      : objet === 'abreuvoir'
        ? TI.emojis.eau
        : objet.startsWith('fleur')
          ? '🌼'
          : objet.startsWith('champignons')
            ? ICONES_MARCHE.champignon
            : ICONES_OBJET.buisson;
  return <Illustration emoji={emoji} classe="reserve-vignette" />;
}

/**
 * La réserve (en haut du catalogue, seulement quand elle n'est pas vide) : les objets rangés par
 * l'appui long, dessin et nom, avec « Sortir » pour les reposer dans la ferme, gratuitement.
 */
function Reserve({
  objets,
  onSortir,
}: {
  objets: readonly ObjetId[];
  onSortir: (o: ObjetId) => void;
}) {
  const idTitre = useId();
  return (
    <section className="reserve" aria-labelledby={idTitre} data-testid="reserve">
      <h3 id={idTitre} className="reserve-titre">
        <Illustration emoji={ICONES_OBJET.ranger} classe="reserve-titre-icone" />
        {TEXTES_RESERVE.titre}
      </h3>
      {objets.length === 0 ? (
        <p className="reserve-vide">{TEXTES_RESERVE.vide}</p>
      ) : (
        <ul className="reserve-liste">
          {objets.map((o) => {
            const idNom = `${idTitre}-${o}`;
            return (
              <li key={o} className="reserve-objet" data-testid={`reserve-${o}`}>
                <DessinReserve objet={o} />
                <span id={idNom} className="reserve-nom">
                  {nomObjet(o)}
                </span>
                <button
                  type="button"
                  className="bouton dialogue-bouton principal reserve-sortir"
                  aria-describedby={idNom}
                  data-testid={`sortir-${o}`}
                  onClick={() => onSortir(o)}
                >
                  {TEXTES_RESERVE.boutons.sortir}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** Une carte du catalogue : vignette, nom, confort, puis prix et Acheter, ou l'état. */
function CarteCatalogue({
  achat,
  etat,
  confortPlein,
  onChoisir,
}: {
  achat: Achat;
  etat: EtatAchat;
  /** Le confort de la ferme est au maximum : un achat de plus n'en donne pas. */
  confortPlein: boolean;
  onChoisir: () => void;
}) {
  const idNom = useId();
  const id = achat.id;
  const pot = estPotAchetable(id);
  const ligne = ligneEtatAchat(etat);
  const verrou = etat.etat === 'niveau' || etat.etat === 'requiert';
  const achete = etat.etat === 'achete';
  const points = pointsConfort(achat);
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
      {points === 0 || (confortPlein && !achete) ? (
        <p className="construction-confort">{achat.pitch}</p>
      ) : (
        <Confort points={points} />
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
export function Catalogue({ ferme, onChoisir, onSortir, onFermer }: CatalogueProps) {
  const reserve = reserveDe(ferme);
  const confortPlein = confortFerme(ferme) >= CONFORT.max;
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
          {onSortir && reserve.length > 0 && <Reserve objets={reserve} onSortir={onSortir} />}
          <ul className="catalogue-grille">
            {idsCatalogue(ferme).map((id) => (
              <CarteCatalogue
                key={id}
                achat={achatDe(id)}
                etat={etatAchat(ferme, id)}
                confortPlein={confortPlein}
                onChoisir={() => onChoisir(id)}
              />
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
