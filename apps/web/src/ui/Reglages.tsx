import { useRef } from 'react';
import { deuxPoints } from '@foliii/langues';
import { ADRESSE_PORTAIL, TEXTES, TEXTES_PORTAIL, TEXTES_TUTO } from '@foliii/content';
import type { Joueur } from '@foliii/protocol';
import { Dialogue } from './Dialogues';
import { AvatarCochon } from './DessinsCourrier';
import { IconeCommune, IconeNuage, IconeReglages } from './Icones';
import type { Icone } from '@foliii/navigateur';
import type { EtatSynchro } from './synchro';
import { LISTE_MUSIQUES, MUSIQUES, type Musique } from './sons';
import { remplir, TI } from './textes';

const TC = TEXTES.compte;

/** Une force (0 à 1) et celle que rallumer remettra. */
type Regler = (force: number, avant: number) => void;

/**
 * Un volume, comme dans tous les jeux : un curseur (0 à 100 %, enregistré entre 0 et 1) et un
 * interrupteur. À zéro, c'est coupé.
 */
function Curseur({
  icone,
  texte,
  valeur,
  avant,
  onChange,
}: {
  icone: 'son' | 'musique';
  texte: string;
  valeur: number;
  /** La force que rallumer remet. */
  avant: number;
  onChange: Regler;
}) {
  // La force au début du glissé : descendre à zéro ne garde pas le dernier cran traversé.
  const depart = useRef(valeur);
  const partir = () => {
    depart.current = valeur > 0 ? valeur : avant;
  };
  const pourcent = Math.round(valeur * 100);
  return (
    <div className="curseur-volume">
      <IconeCommune nom={icone} classe="reglage-icone" />
      <span className="curseur-texte">{texte}</span>
      <input
        type="range"
        aria-label={texte}
        min={0}
        max={100}
        step={10}
        value={pourcent}
        aria-valuetext={`${pourcent} %`}
        onPointerDown={partir}
        onKeyDown={partir}
        onChange={(e) => {
          const v = Number(e.currentTarget.value) / 100;
          onChange(v, v > 0 ? v : depart.current);
        }}
      />
      <button
        type="button"
        role="switch"
        className="curseur-interrupteur"
        aria-label={texte}
        aria-checked={valeur > 0}
        onClick={() => (valeur > 0 ? onChange(0, valeur) : onChange(avant, avant))}
      >
        <span className="interrupteur-piste" aria-hidden="true">
          <span className="interrupteur-bouton" />
        </span>
      </button>
    </div>
  );
}

interface Props {
  /** Mouvements réduits en vigueur (choix du joueur ou réglage du système). */
  mouvementReduit: boolean;
  /** Le système impose déjà les mouvements réduits : l'interrupteur est verrouillé. */
  imposeParSysteme: boolean;
  onMouvementReduit: (oui: boolean) => void;
  /** Volume des effets (0 à 1, 0 = coupés). */
  effets: number;
  effetsAvant: number;
  onEffets: Regler;
  /** Volume de la musique (0 à 1). */
  volumeMusique: number;
  volumeMusiqueAvant: number;
  onVolumeMusique: Regler;
  /** Morceau choisi (null : le jeu n'en a aucun, pas de choix montré). */
  musique: Musique | null;
  onMusique: (m: Musique) => void;
  /** La croix, Échap ou un appui à côté. */
  onFermer: () => void;
  /** J4 : le joueur connecté (null : pas de compte, seul « Compte » est proposé). */
  joueur?: Joueur | null;
  sauvegarde?: EtatSynchro;
  onCompte?: () => void;
  onAvis?: () => void;
  onAdmin?: () => void;
  /** « Changer de jeu », la seule sortie de la ferme : retour à la page des jeux (la ferme finit d'abord d'être envoyée). */
  onJeux?: () => void;
  /** Tutoriel : « Tuto » remet les premiers pas à l'étape 1. */
  onTuto?: () => void;
}

/** Mot de la pastille ; ferme refusée par le serveur : la phrase qui rassure (elle reste ici). */
const texteSauvegarde = (etat: EtatSynchro) =>
  etat === 'refuse' ? TC.erreurs.fermeInvalide : TC.sauvegarde[etat];

/** J4 : petite pastille de sauvegarde (nuage + un mot), lue comme un statut. */
export function PastilleSauvegarde({ etat }: { etat: EtatSynchro }) {
  return (
    <p
      className={`pastille-sauvegarde sauvegarde-${etat}`}
      role="status"
      aria-label={deuxPoints(TC.sauvegarde.titre, texteSauvegarde(etat))}
      data-testid="pastille-sauvegarde"
      data-etat={etat}
    >
      <IconeNuage etat={etat} classe="pastille-nuage" />
      <span aria-hidden="true">{texteSauvegarde(etat)}</span>
    </p>
  );
}

/** Bouton du menu, en haut à droite : il ouvre la fenêtre `Reglages`. */
export function BoutonReglages({ ouvert, onOuvrir }: { ouvert: boolean; onOuvrir: () => void }) {
  return (
    <button
      type="button"
      className="bouton rond bouton-reglages"
      data-evite-menu=""
      aria-label={TI.reglages}
      aria-haspopup="dialog"
      aria-expanded={ouvert}
      onClick={onOuvrir}
    >
      <IconeReglages />
    </button>
  );
}

/** Une tuile (dessin et mot) : « Tuto », « Avis »… */
function Tuile({ icone, texte, onClick }: { icone: Icone; texte: string; onClick: () => void }) {
  return (
    <button type="button" className="bouton reglage-tuile" onClick={onClick}>
      <IconeCommune nom={icone} classe="reglage-icone" />
      {texte}
    </button>
  );
}

/**
 * La fenêtre Menu, rangée comme dans tous les jeux Foliii : le joueur et sa sauvegarde, les sons, « Calme », puis Tuto, Avis et
 * « Changer de jeu ». Tout se voit d'un coup, rien à déplier.
 */
export function Reglages({
  mouvementReduit,
  imposeParSysteme,
  onMouvementReduit,
  effets,
  effetsAvant,
  onEffets,
  volumeMusique,
  volumeMusiqueAvant,
  onVolumeMusique,
  musique,
  onMusique,
  onFermer,
  joueur = null,
  sauvegarde = 'sauve',
  onCompte,
  onAvis,
  onAdmin,
  onJeux,
  onTuto,
}: Props) {
  return (
    <Dialogue titre={TI.reglages} classe="fenetre-reglages" fermer={TI.fermer} onAnnuler={onFermer}>
      {joueur !== null && (
        <section className="reglages-compte" aria-label={TC.titre}>
          <AvatarCochon cle={joueur.id} classe="reglages-avatar" />
          <p className="reglages-pseudo" data-testid="pseudo-connecte">
            {remplir(TC.connecte, { pseudo: joueur.pseudo })}
          </p>
          <PastilleSauvegarde etat={sauvegarde} />
        </section>
      )}
      <section className="reglages-sons" aria-label={TI.sons}>
        <Curseur
          icone="son"
          texte={TI.effets}
          valeur={effets}
          onChange={onEffets}
          avant={effetsAvant}
        />
        {musique !== null && (
          <>
            <Curseur
              icone="musique"
              texte={TI.musique}
              valeur={volumeMusique}
              onChange={onVolumeMusique}
              avant={volumeMusiqueAvant}
            />
            <div className="choix-musique">
              <select
                aria-label={TI.morceau}
                value={musique}
                onChange={(e) => onMusique(e.currentTarget.value as Musique)}
              >
                {LISTE_MUSIQUES.map((m) => (
                  <option key={m} value={m}>
                    {MUSIQUES[m].nom}
                  </option>
                ))}
              </select>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 9.5l6 6 6-6" />
              </svg>
            </div>
          </>
        )}
      </section>
      <button
        type="button"
        className="bouton interrupteur"
        aria-pressed={mouvementReduit}
        disabled={imposeParSysteme}
        onClick={() => onMouvementReduit(!mouvementReduit)}
      >
        <IconeCommune nom="calme" classe="reglage-icone" />
        <span className="interrupteur-texte">{TI.mouvementsReduits}</span>
        <span className="interrupteur-piste" aria-hidden="true">
          <span className="interrupteur-bouton" />
        </span>
      </button>
      <div className="reglages-tuiles">
        {onTuto && <Tuile icone="aide" texte={TEXTES_TUTO.reglages} onClick={onTuto} />}
        {joueur === null && onCompte && (
          <Tuile icone="compte" texte={TC.boutons.compte} onClick={onCompte} />
        )}
        {joueur !== null && onAvis && (
          <Tuile icone="avis" texte={TC.boutons.avis} onClick={onAvis} />
        )}
        {joueur?.admin && onAdmin && (
          <Tuile icone="cadenas" texte={TC.boutons.admin} onClick={onAdmin} />
        )}
      </div>
      {onJeux && (
        <a
          className="bouton reglage-jeux"
          href={ADRESSE_PORTAIL}
          onClick={(e) => {
            e.preventDefault();
            onJeux();
          }}
        >
          <IconeCommune nom="jeux" classe="reglage-icone" />
          {TEXTES_PORTAIL.retour}
        </a>
      )}
    </Dialogue>
  );
}
