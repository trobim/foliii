import { useEffect, useId, useRef, useState } from 'react';
import {
  ACHATS,
  CONSTRUCTIONS,
  EXTENSIONS_ACHETABLES,
  NOURRITURES,
  TEXTES_MARCHE,
  TEXTES_RESERVE,
  type Achat,
  type AchatId,
  type ConstructionId,
  type ObjetId,
} from '@foliii/content';
import { etatAchat, reserveDe, type EtatAchat, type Ferme } from '@foliii/game-core';
import { EnTete } from './Fenetre';
import {
  ICONES_CULTURES,
  ICONES_MARCHE,
  ICONES_OBJET,
  ICONES_TUTO,
  Illustration,
} from './Illustrations';
import { nomObjet } from './deplacement';
import { DESSIN_ACHAT, ligneEtatAchat } from './MarcheCartes';
import { remplir, TI } from './textes';
import { estConstruction, VIGNETTES_CONSTRUCTION } from './constructions';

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

/** Les trois onglets de « Construire ». */
export const RAYONS = ['jouets', 'utile', 'terrain'] as const;
export type Rayon = (typeof RAYONS)[number];

/** L'onglet d'un achat : il se lit dans ses données, un nouvel achat trouve sa place tout seul. */
export function rayonDe(achat: Achat): Rayon {
  if (achat.effet.genre === 'confort') return 'jouets';
  return achat.effet.genre === 'places' ? 'terrain' : 'utile';
}

/** L'onglet d'un objet de la réserve : celui de son achat, sinon « Jouets » (petites plantes…). */
export function rayonObjet(objet: ObjetId): Rayon {
  const achat = ACHATS.find((a) => a.id === objet);
  return achat ? rayonDe(achat) : 'jouets';
}

/**
 * Ce que montre un onglet : à acheter (d'un achat à étages, seulement le prochain ; des extensions,
 * une seule à la fois, celle du panneau « À vendre » de la scène), puis ce qu'on a déjà dans la
 * ferme (d'un achat à étages, seulement le dernier ; rien de ce qui est rangé dans la réserve).
 */
export function idsRayon(ferme: Ferme, rayon: Rayon): { aAcheter: AchatId[]; deja: AchatId[] } {
  const achats = ACHATS.filter((a) => rayonDe(a) === rayon);
  const pris = (id: AchatId) => etatAchat(ferme, id).etat === 'achete';
  const extensions: readonly AchatId[] = EXTENSIONS_ACHETABLES.map((e) => e.id);
  const prochaine = extensions.find((id) => !pris(id));
  const ranges: readonly string[] = reserveDe(ferme);
  return {
    aAcheter: achats
      .filter((a) => !pris(a.id) && (a.requiert === undefined || pris(a.requiert)))
      .filter((a) => !extensions.includes(a.id) || a.id === prochaine)
      .map((a) => a.id),
    deja: achats
      .filter((a) => pris(a.id) && !ranges.includes(a.id))
      .filter((a) => !achats.some((b) => b.requiert === a.id && pris(b.id)))
      .map((a) => a.id),
  };
}

/** Ce qu'un achat apporte : un dessin et deux ou trois mots chacun. */
export function avantagesDe(achat: Achat): { emoji: string; texte: string }[] {
  const e = achat.effet;
  const A = EN_PLUS.avantages;
  switch (e.genre) {
    case 'confort':
      return [{ emoji: ICONES_MARCHE.confort, texte: TC.confort(e.points) }];
    case 'places':
      return [
        { emoji: ICONES_MARCHE.cabane, texte: remplir(A.places, { n: e.placesEnPlus }) },
        ...(e.nidsEnPlus ? [{ emoji: ICONES_TUTO.nid, texte: A.nid }] : []),
      ];
    case 'gardeManger':
      return [{ emoji: ICONES_CULTURES.panier, texte: remplir(A.gardeManger, { n: e.places }) }];
    case 'pot':
      return [{ emoji: ICONES_TUTO.carotte, texte: A.pot }];
    case 'besoinAuto':
      return [{ emoji: DESSIN_ACHAT[achat.id], texte: A[e.besoin] }];
    case 'bientot':
      return [];
  }
}

/** Points de confort d'une construction (0 si son effet n'en donne pas). */
export function pointsConfort(achat: Achat): number {
  return achat.effet.genre === 'confort' ? achat.effet.points : 0;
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
  /** Onglet ouvert au départ (« Jouets » par défaut). */
  rayonDepart?: Rayon;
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

/** Le dessin d'un achat : sa vignette 3D (constructions), sinon une illustration. */
function DessinAchat({ id }: { id: AchatId }) {
  return estConstruction(id) ? (
    <img
      className="construction-vignette"
      src={VIGNETTES_CONSTRUCTION[id]}
      alt=""
      width={256}
      height={256}
      draggable={false}
    />
  ) : (
    <Illustration emoji={DESSIN_ACHAT[id]} classe="construction-vignette" />
  );
}

/** Une ligne à acheter : dessin, nom, ce que ça apporte, et le prix sur le bouton (ou l'état). */
function LigneAchat({
  achat,
  etat,
  onChoisir,
}: {
  achat: Achat;
  etat: EtatAchat;
  onChoisir: () => void;
}) {
  const idNom = useId();
  const ligne = ligneEtatAchat(etat);
  const verrou = ligne?.cadenas === true;
  const prix = etat.etat === 'disponible' || etat.etat === 'pasAssez';
  return (
    <li
      className={`construction etat-${etat.etat}`}
      data-testid={`construction-${achat.id}`}
      data-etat={etat.etat}
    >
      <DessinAchat id={achat.id} />
      <div className="construction-texte">
        <h3 id={idNom} className="construction-nom">
          {achat.nom}
        </h3>
        {avantagesDe(achat).map((a) => (
          <p key={a.texte} className="construction-avantage">
            <Illustration emoji={a.emoji} classe="construction-coeur" />
            {a.texte}
          </p>
        ))}
        {etat.etat === 'pasAssez' && <p className="construction-manque">{ligne?.texte}</p>}
      </div>
      {prix ? (
        <button
          type="button"
          className="bouton dialogue-bouton principal construction-acheter"
          aria-describedby={idNom}
          disabled={etat.etat !== 'disponible'}
          onClick={onChoisir}
        >
          <Illustration emoji={ICONES_MARCHE.piece} classe="construction-piece" />
          <span aria-hidden="true">{achat.prix}</span>
          <span className="masque">
            {L.acheter}, {remplir(L.prix, { n: achat.prix })}
          </span>
        </button>
      ) : (
        <p className={`construction-etat${verrou ? ' avec-cadenas' : ''}`}>
          {verrou && <Illustration emoji={ICONES_MARCHE.cadenas} classe="construction-cadenas" />}
          {etat.etat === 'pasDePlace' ? L.pasDePlace : ligne?.texte}
        </p>
      )}
    </li>
  );
}

/**
 * « + » → Construire : tout ce qui s'achète pour la ferme, en trois onglets (Jouets, Utile,
 * Terrain). Une ligne par achat, prix sur le bouton, puis ce qu'on a déjà en petit. Les états
 * viennent tous de `etatAchat` (game-core). Le prix ouvre la carte d'achat : l'achat est toujours
 * confirmé.
 */
export function Catalogue({
  ferme,
  onChoisir,
  onSortir,
  onFermer,
  rayonDepart = 'jouets',
}: CatalogueProps) {
  const [rayon, setRayon] = useState<Rayon>(rayonDepart);
  const reserve = reserveDe(ferme).filter((o) => rayonObjet(o) === rayon);
  const { aAcheter, deja } = idsRayon(ferme, rayon);
  const idBase = useId();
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
        <EnTete
          titre={TI.construire}
          icone={<Illustration emoji={TI.emojis.construire} classe="fenetre-icone" />}
          nomFermer={TI.fermer}
          onFermer={onFermer}
          gauche={
            <p className="catalogue-pieces">
              <Illustration emoji={ICONES_MARCHE.piece} classe="construction-piece" />
              <span className="masque">{remplir(L.prix, { n: ferme.pieces })}</span>
              <span aria-hidden="true">{ferme.pieces}</span>
            </p>
          }
        />
        <div className="carnet-onglets" role="tablist" aria-label={TI.construire}>
          {RAYONS.map((r) => (
            <button
              key={r}
              type="button"
              role="tab"
              id={`${idBase}-${r}`}
              aria-selected={rayon === r}
              aria-controls={`${idBase}-panneau`}
              className="bouton carnet-onglet"
              onClick={() => setRayon(r)}
            >
              {EN_PLUS.rayons[r]}
            </button>
          ))}
        </div>
        <div
          key={rayon}
          id={`${idBase}-panneau`}
          className="carnet-panneau"
          role="tabpanel"
          aria-labelledby={`${idBase}-${rayon}`}
        >
          {onSortir && reserve.length > 0 && <Reserve objets={reserve} onSortir={onSortir} />}
          {aAcheter.length > 0 ? (
            <ul className="catalogue-liste">
              {aAcheter.map((id) => (
                <LigneAchat
                  key={id}
                  achat={achatDe(id)}
                  etat={etatAchat(ferme, id)}
                  onChoisir={() => onChoisir(id)}
                />
              ))}
            </ul>
          ) : (
            <p className="catalogue-vide">{EN_PLUS.toutAchete}</p>
          )}
          {deja.length > 0 && (
            <section aria-labelledby={`${idBase}-deja`}>
              <h3 id={`${idBase}-deja`} className="catalogue-deja-titre">
                {EN_PLUS.dejaLa}
              </h3>
              <ul className="catalogue-deja">
                {deja.map((id) => (
                  <li key={id} data-testid={`deja-${id}`}>
                    <DessinAchat id={id} />
                    {achatDe(id).nom}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
