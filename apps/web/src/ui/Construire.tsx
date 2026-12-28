import { useId, useRef, useState } from 'react';
import {
  ACHATS,
  CONFORT,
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
import { confortFerme, etatAchat, reserveDe, type EtatAchat, type Ferme } from '@foliii/game-core';
import { EnTete } from './Fenetre';
import { ICONES_MARCHE, ICONES_OBJET, Illustration } from './Illustrations';
import { nomObjet } from './deplacement';
import { achatDAllure, estAmeliorable } from './allures';
import { avantagesDe, DESSIN_ACHAT, ligneEtatAchat, vignetteAchat } from './MarcheCartes';
import { remplir, TI } from './textes';
import { useFenetre } from './useFenetre';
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

/** « Jouets », sauf si des objets rangés attendent seulement dans un autre onglet. */
export function rayonAuDepart(ferme: Ferme): Rayon {
  const ranges = new Set(reserveDe(ferme).map(rayonObjet));
  return RAYONS.find((r) => ranges.has(r)) ?? 'jouets';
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
      // Rangé avec ses améliorations : elles sont dans la réserve aussi.
      .filter((a) => a.ou !== 'amelioration' || !ranges.some((r) => a.id.startsWith(r)))
      .filter((a) => !achats.some((b) => b.requiert === a.id && pris(b.id)))
      .map((a) => a.id),
  };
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
  /** Onglet ouvert au départ (par défaut, voir `rayonAuDepart`). */
  rayonDepart?: Rayon;
}

/** Dessin d'un objet de la réserve : la vignette d'une construction, sinon une illustration. */
function DessinReserve({ objet, ferme }: { objet: ObjetId; ferme: Ferme }) {
  const achat = estAmeliorable(objet) ? achatDAllure(ferme, objet) : (objet as AchatId);
  const vignette = vignetteAchat(achat);
  if (vignette) {
    return (
      <img
        className="reserve-vignette"
        src={vignette}
        alt=""
        width={256}
        height={256}
        draggable={false}
      />
    );
  }
  const emoji = objet.startsWith('fleur')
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
  ferme,
  objets,
  onSortir,
}: {
  ferme: Ferme;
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
                <DessinReserve objet={o} ferme={ferme} />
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
  const vignette = vignetteAchat(id);
  return vignette ? (
    <img
      className="construction-vignette"
      src={vignette}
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
export function LigneAchat({
  achat,
  etat,
  confortPlein = false,
  onChoisir,
  court = false,
}: {
  achat: Achat;
  /** Une seule ligne de texte : ce que ça apporte, à la place du nom (carte du garde-manger). */
  court?: boolean;
  etat: EtatAchat;
  /** Le confort de la ferme est au maximum : un achat de plus n'en donne pas. */
  confortPlein?: boolean;
  onChoisir: () => void;
}) {
  const idNom = useId();
  const ligne = ligneEtatAchat(etat);
  const verrou = ligne?.cadenas === true;
  const avantages = avantagesDe(achat, confortPlein);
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
          {court ? (avantages[0]?.texte ?? achat.nom) : achat.nom}
        </h3>
        {(court ? avantages.slice(1) : avantages).map((a) => (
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
export function Catalogue({ ferme, onChoisir, onSortir, onFermer, rayonDepart }: CatalogueProps) {
  const [rayon, setRayon] = useState<Rayon>(() => rayonDepart ?? rayonAuDepart(ferme));
  const reserve = reserveDe(ferme).filter((o) => rayonObjet(o) === rayon);
  const { aAcheter, deja } = idsRayon(ferme, rayon);
  const idBase = useId();
  const confortPlein = confortFerme(ferme) >= CONFORT.max;
  const carte = useRef<HTMLDivElement>(null);
  useFenetre(carte);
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
          {onSortir && reserve.length > 0 && (
            <Reserve ferme={ferme} objets={reserve} onSortir={onSortir} />
          )}
          {aAcheter.length > 0 ? (
            <ul className="catalogue-liste">
              {aAcheter.map((id) => (
                <LigneAchat
                  key={id}
                  achat={achatDe(id)}
                  etat={etatAchat(ferme, id)}
                  confortPlein={confortPlein}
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
