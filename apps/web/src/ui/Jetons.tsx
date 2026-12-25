import {
  ACHATS,
  TEXTES_AMIS,
  TEXTES_COURSE,
  TEXTES_MAISON,
  TEXTES_MARCHE,
  TEXTES_MONDES,
  TEXTES_NEIGE,
  TYPES,
  type CoteFerme,
  type MondeAventureId,
  type VillageoisId,
} from '@foliii/content';
import { CIBLE_POUPI, satisfaction, type Ferme } from '@foliii/game-core';
import { ACHATS_EMPLACEMENT, type AchatEmplacement } from '../scene/marcheScene';
import { Etoile } from './BoutonAction';
import { nomObjet } from './deplacement';
import { Illustration } from './Illustrations';
import { nomAgrandir, type EvolutionCabane } from './MenuCabane';
import { nomCulture, type GenreCulture } from './MenuCulture';
import { Jauge, MiniJauge } from './Jauge';
import { nomHeros, portailsDans } from './mondes';
import { remplir, TI } from './textes';

interface ChoixProps {
  ferme: Ferme;
  selectionId: string | null;
  /** Cochon d'Inde à aller voir d'abord (conseil de Piquou), s'il n'est pas déjà choisi. */
  cochonConseille: string | null;
  onChoisir: (id: string) => void;
}

/**
 * Choix d'un cochon d'Inde sans toucher la scène (clavier, lecteur d'écran). À l'œil, on choisit
 * en touchant le cochon d'Inde dans la prairie : ce groupe reste donc caché, et ne se montre
 * qu'au focus clavier, comme un lien d'évitement.
 */
export function ChoixCochons({ ferme, selectionId, cochonConseille, onChoisir }: ChoixProps) {
  return (
    <div
      className="cache-focus choix-cochons"
      role="group"
      aria-label={TI.choixCochon}
      data-evite-menu=""
    >
      {ferme.cochons.map((c) => {
        const conseille = c.id === cochonConseille;
        return (
          <div key={c.id} className="jeton">
            <button
              type="button"
              className={`bouton jeton-bouton${conseille ? ' conseille' : ''}`}
              aria-pressed={c.id === selectionId}
              onClick={() => onChoisir(c.id)}
            >
              {conseille && <Etoile />}
              <span className="jeton-nom">{c.nom}</span>
            </button>
            <MiniJauge
              nom={remplir(TI.jauges.sante, { nom: c.nom })}
              valeur={satisfaction(c, ferme)}
            />
          </div>
        );
      })}
    </div>
  );
}

interface CabaneProps {
  proprete: number;
  nettoyerConseille: boolean;
  onNettoyer: () => void;
  /** Prochaine évolution de la cabane : bouton « Agrandir » ; null une fois le manoir construit. */
  agrandir: EvolutionCabane | null;
  /** Ouvre la carte d'achat de cette évolution. */
  onAgrandir: () => void;
  /** Maison en modules : ouvre le mode construction (tiroir des modules). */
  onConstruire?: (() => void) | undefined;
}

/**
 * La cabane pour le clavier et les lecteurs d'écran. À l'œil, sa propreté est la barre au-dessus
 * du toit et on la nettoie en touchant la cabane dans la scène : ce groupe reste caché et ne se
 * montre qu'au focus clavier, comme le choix des cochons d'Inde.
 */
export function CabaneClavier({
  proprete,
  nettoyerConseille,
  onNettoyer,
  agrandir,
  onAgrandir,
  onConstruire,
}: CabaneProps) {
  return (
    <div
      className="cache-focus jeton-cabane"
      role="group"
      aria-label={TI.cabane}
      data-evite-menu=""
    >
      <Jauge
        nom={TI.jauges.cabane}
        titre={TI.titresJauges.cabane}
        emoji={TI.emojis.cabane}
        valeur={proprete}
        couleur="cabane"
      />
      <button
        type="button"
        className={`bouton nettoyer bouton-nettoyer${nettoyerConseille ? ' conseille' : ''}`}
        onClick={onNettoyer}
      >
        {nettoyerConseille && <Etoile />}
        <Illustration emoji={TI.emojis.nettoyer} classe="action-emoji" />
        {TI.nettoyer}
      </button>
      {agrandir && (
        <button
          type="button"
          className="bouton bouton-agrandir"
          aria-label={nomAgrandir(agrandir.achat)}
          onClick={onAgrandir}
        >
          {TEXTES_MARCHE.libelles.agrandir}
        </button>
      )}
      {onConstruire && (
        <button
          type="button"
          className="bouton bouton-construire-maison"
          aria-label={TEXTES_MAISON.menu.construireMaison}
          onClick={onConstruire}
        >
          {TI.construire}
        </button>
      )}
    </div>
  );
}

/**
 * Le nid douillet pour le clavier et les lecteurs d'écran (à l'œil, on touche le nid dans la
 * scène) : caché, il n'apparaît qu'au focus, comme la cabane.
 */
export function NidClavier({ ouvert, onToucher }: { ouvert: boolean; onToucher: () => void }) {
  return (
    <div className="cache-focus jeton-nid" data-evite-menu="">
      <button
        type="button"
        className="bouton bouton-nid"
        aria-expanded={ouvert}
        onClick={onToucher}
      >
        {TI.nid}
      </button>
    </div>
  );
}

/** L'arche de la course, pour le clavier et les lecteurs d'écran (cachée, visible au focus). */
export function CourseClavier({ onToucher }: { onToucher: () => void }) {
  return (
    <div className="cache-focus jeton-course" data-evite-menu="">
      <button type="button" className="bouton bouton-nid" onClick={onToucher}>
        {TEXTES_COURSE.nom}
      </button>
    </div>
  );
}

/**
 * J5 : la boîte aux lettres pour le clavier et les lecteurs d'écran (à l'œil, on la touche dans
 * la scène). Son nom dit s'il y a du nouveau (drapeau levé).
 */
export function BoiteClavier({ drapeau, onToucher }: { drapeau: boolean; onToucher: () => void }) {
  return (
    <div className="cache-focus jeton-boite" data-evite-menu="">
      <button type="button" className="bouton bouton-nid" onClick={onToucher}>
        {drapeau ? TEXTES_AMIS.boiteAuxLettres.nouveau : TEXTES_AMIS.boiteAuxLettres.nom}
      </button>
    </div>
  );
}

interface VillageoisClavierProps {
  /** Les villageois à la barrière (`villageoisALaBarriere`), dans l'ordre d'arrivée. */
  villageois: readonly { id: VillageoisId; prenom: string }[];
  /** Villageois dont on est en train de remplir la commande (mode confier). */
  actifId: VillageoisId | null;
  onToucher: (id: VillageoisId) => void;
}

/**
 * Les villageois de la barrière pour le clavier et les lecteurs d'écran (à l'œil, on touche le
 * villageois dans la scène) : cachés, ils n'apparaissent qu'au focus, comme la cabane.
 */
export function VillageoisClavier({ villageois, actifId, onToucher }: VillageoisClavierProps) {
  if (villageois.length === 0) return null;
  return (
    <div
      className="cache-focus jeton-villageois"
      role="group"
      aria-label={TEXTES_MARCHE.libelles.barriere}
      data-evite-menu=""
    >
      {villageois.map((v) => (
        <button
          key={v.id}
          type="button"
          className="bouton bouton-villageois"
          data-villageois={v.id}
          aria-pressed={v.id === actifId}
          onClick={() => onToucher(v.id)}
        >
          {remplir(TEXTES_MARCHE.libelles.villageois, { nom2: v.prenom })}
        </button>
      ))}
    </div>
  );
}

/**
 * Les emplacements d'achat (mangeoire, abreuvoir) pour le clavier et les lecteurs d'écran :
 * cachés, visibles au focus. À l'œil, on touche l'emplacement dans la scène.
 */
export function EmplacementsClavier({
  onToucher,
  installes = [],
}: {
  onToucher: (achat: AchatEmplacement) => void;
  /**
   * Emplacements dont l'objet est installé dans la ferme : plus de carte au toucher (il frétille,
   * l'appui long le bouge, le vend ou le range ; son jeton « Déplacer » s'en charge).
   */
  installes?: readonly AchatEmplacement[];
}) {
  return (
    <div className="cache-focus jeton-emplacements" data-evite-menu="">
      {ACHATS_EMPLACEMENT.filter((id) => !installes.includes(id)).map((id) => (
        <button
          key={id}
          type="button"
          className="bouton bouton-emplacement"
          data-achat={id}
          onClick={() => onToucher(id)}
        >
          {remplir(TEXTES_MARCHE.libelles.emplacement, {
            nom: ACHATS.find((a) => a.id === id)?.nom,
          })}
        </button>
      ))}
    </div>
  );
}

/**
 * Extensions : les terrains à acheter pour le clavier et les lecteurs d'écran (« Agrandir à
 * gauche »…), cachés, visibles au focus. À l'œil, on touche le terrain ou son panneau dans la
 * scène.
 */
export function TerrainsClavier({
  cotes,
  onToucher,
}: {
  cotes: readonly CoteFerme[];
  onToucher: (cote: CoteFerme) => void;
}) {
  if (cotes.length === 0) return null;
  return (
    <div className="cache-focus jeton-emplacements" data-evite-menu="">
      {cotes.map((cote) => (
        <button
          key={cote}
          type="button"
          className="bouton bouton-emplacement"
          data-terrain={cote}
          onClick={() => onToucher(cote)}
        >
          {TEXTES_MARCHE.extensions.cotes[cote]}
        </button>
      ))}
    </div>
  );
}

/**
 * Petits pots, potager, verger et garde-manger pour le clavier et les lecteurs d'écran (à l'œil, on
 * touche l'objet dans la scène) : un bouton par pot présent, par parcelle, par emplacement d'arbre,
 * et un pour le garde-manger, cachés, visibles au focus seulement. `parcelles`, `arbres` : leur
 * nombre (0 si l'extension n'est pas achetée) ; `pots` : les rangs (dans POTS) des pots présents.
 */
export function CulturesClavier({
  pots = [],
  parcelles,
  arbres,
  ouvert,
  onPot,
  onParcelle,
  onArbre,
  gardeManger,
  onGardeManger,
  onSerre,
}: {
  pots?: readonly number[];
  parcelles: number;
  arbres: number;
  /** La place dont la bulle de choix est ouverte (aria-expanded). */
  ouvert: { genre: GenreCulture; n: number } | null;
  onPot?: (n: number) => void;
  onParcelle: (n: number) => void;
  onArbre: (n: number) => void;
  /** Nom du garde-manger (son bouton n'existe qu'avec `onGardeManger`). */
  gardeManger?: string;
  onGardeManger?: (() => void) | undefined;
  /** Serre à champignons posée : cueillir (absent : pas de bouton). */
  onSerre?: (() => void) | undefined;
}) {
  const places = [
    ...(onPot ? pots.map((n) => ({ genre: 'pot' as const, n })) : []),
    ...Array.from({ length: parcelles }, (_, n) => ({ genre: 'parcelle' as const, n })),
    ...Array.from({ length: arbres }, (_, n) => ({ genre: 'arbre' as const, n })),
  ];
  if (places.length === 0 && !onGardeManger && !onSerre) return null;
  const toucher = (genre: GenreCulture, n: number) =>
    genre === 'pot' ? onPot?.(n) : genre === 'parcelle' ? onParcelle(n) : onArbre(n);
  return (
    <div className="cache-focus jeton-emplacements" data-evite-menu="">
      {onGardeManger && (
        <button
          type="button"
          className="bouton bouton-emplacement"
          data-culture="gardeManger"
          onClick={onGardeManger}
        >
          {gardeManger}
        </button>
      )}
      {onSerre && (
        <button
          type="button"
          className="bouton bouton-emplacement"
          data-culture="serre"
          onClick={onSerre}
        >
          {nomObjet('serre')}
        </button>
      )}
      {places.map(({ genre, n }) => (
        <button
          key={`${genre}-${n}`}
          type="button"
          className="bouton bouton-emplacement"
          data-culture={`${genre}-${n}`}
          aria-expanded={ouvert?.genre === genre && ouvert.n === n}
          onClick={() => toucher(genre, n)}
        >
          {nomCulture(genre, n)}
        </button>
      ))}
    </div>
  );
}

/** Les portails de la ferme (Neige, puis les autres mondes), pour le clavier. */
export function PorteClavier({
  onToucher,
}: {
  onToucher: (vers: 'montGivre' | MondeAventureId) => void;
}) {
  return (
    <>
      <div className="cache-focus jeton-porte" data-evite-menu="">
        <button type="button" className="bouton bouton-nid" onClick={() => onToucher('montGivre')}>
          {TEXTES_NEIGE.libelles.porte}
        </button>
      </div>
      {portailsDans('ferme').map((id) => (
        <div key={id} className="cache-focus jeton-portail" data-evite-menu="">
          <button type="button" className="bouton bouton-nid" onClick={() => onToucher(id)}>
            {TEXTES_MONDES[id].libelles.portail}
          </button>
        </div>
      ))}
    </>
  );
}

/** Un monde d'après la Neige pour le clavier et les lecteurs d'écran, comme le Mont Givre. */
export function MondeClavier({
  monde,
  sauvages,
  heros,
  onSauvage,
  onHeros,
  onRepaire,
  onPortail,
}: {
  monde: MondeAventureId;
  sauvages: readonly string[];
  /** Le héros se montre devant son repaire : son jeton. */
  heros: boolean;
  onSauvage: (id: string) => void;
  onHeros: () => void;
  onRepaire: () => void;
  /** Un portail : rentrer à la ferme, ou partir vers un monde posé ici. */
  onPortail: (vers: 'ferme' | MondeAventureId) => void;
}) {
  const L = TEXTES_MONDES[monde].libelles;
  return (
    <div
      className="cache-focus choix-cochons jeton-monde"
      role="group"
      aria-label={L.scene}
      data-evite-menu=""
    >
      {sauvages.map((id, i) => (
        <button
          key={id}
          type="button"
          className="bouton jeton-bouton"
          onClick={() => onSauvage(id)}
        >
          {`${L.sauvage} ${i + 1}`}
        </button>
      ))}
      {heros && (
        <button type="button" className="bouton jeton-bouton" onClick={onHeros}>
          {nomHeros(monde)}
        </button>
      )}
      <button type="button" className="bouton jeton-bouton" onClick={onRepaire}>
        {L.repaire}
      </button>
      {portailsDans(monde).map((id) => (
        <button
          key={id}
          type="button"
          className="bouton jeton-bouton"
          onClick={() => onPortail(id)}
        >
          {TEXTES_MONDES[id].libelles.portail}
        </button>
      ))}
      <button type="button" className="bouton jeton-bouton" onClick={() => onPortail('ferme')}>
        {L.rentrer}
      </button>
    </div>
  );
}

interface MontGivreClavierProps {
  /** Ids des Givre sauvages de l'île, dans l'ordre de leurs places. */
  givres: readonly string[];
  /** Poupi se montre (grotte ouverte) : son jeton. */
  poupi: boolean;
  onGivre: (id: string) => void;
  onPoupi: () => void;
  onGrotte: () => void;
  onPorte: () => void;
}

/**
 * J7 : le Mont Givre pour le clavier et les lecteurs d'écran (à l'œil, on touche les Givre, la
 * grotte et la porte dans la scène) : caché, il n'apparaît qu'au focus, comme la cabane.
 */
export function MontGivreClavier({
  givres,
  poupi,
  onGivre,
  onPoupi,
  onGrotte,
  onPorte,
}: MontGivreClavierProps) {
  const L = TEXTES_NEIGE.libelles;
  return (
    <div
      className="cache-focus choix-cochons jeton-mont-givre"
      role="group"
      aria-label={L.ile}
      data-evite-menu=""
    >
      {givres.map((id, i) => (
        <button key={id} type="button" className="bouton jeton-bouton" onClick={() => onGivre(id)}>
          {`${L.givreSauvage} ${i + 1}`}
        </button>
      ))}
      {poupi && (
        <button type="button" className="bouton jeton-bouton" onClick={onPoupi}>
          {TYPES.find((t) => t.id === CIBLE_POUPI)?.nom ?? L.grotte}
        </button>
      )}
      <button type="button" className="bouton jeton-bouton" onClick={onGrotte}>
        {L.grotte}
      </button>
      <button type="button" className="bouton jeton-bouton" onClick={onPorte}>
        {L.porte}
      </button>
    </div>
  );
}
