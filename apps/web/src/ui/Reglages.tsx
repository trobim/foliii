import { useMemo, useState } from 'react';
import { ADRESSE_PORTAIL, TEXTES, TEXTES_PORTAIL, TEXTES_TUTO } from '@foliii/content';
import type { Joueur } from '@foliii/protocol';
import { refAvecSortie } from './sortieDouce';
import { IconeNuage, IconeReglages } from './Icones';
import type { EtatSynchro } from './synchro';
import { LISTE_MUSIQUES, MUSIQUES, type Musique } from './sons';
import { remplir, TI } from './textes';

const TC = TEXTES.compte;

const ID_PANNEAU = 'panneau-reglages';
const ID_SONS = 'reglages-sons';

/** Un curseur de volume (0 à 100 %, par pas de 10), enregistré entre 0 et 1. */
function Curseur({
  texte,
  valeur,
  onChange,
}: {
  texte: string;
  valeur: number;
  onChange: (v: number) => void;
}) {
  const pourcent = Math.round(valeur * 100);
  return (
    <label className="curseur-volume">
      <span className="curseur-texte">{texte}</span>
      <input
        type="range"
        min={0}
        max={100}
        step={10}
        value={pourcent}
        aria-valuetext={`${pourcent} %`}
        onChange={(e) => onChange(Number(e.currentTarget.value) / 100)}
      />
    </label>
  );
}

interface Props {
  ouvert: boolean;
  onBasculer: () => void;
  /** Mouvements réduits en vigueur (choix du joueur ou réglage du système). */
  mouvementReduit: boolean;
  /** Le système impose déjà les mouvements réduits : l'interrupteur est verrouillé. */
  imposeParSysteme: boolean;
  onMouvementReduit: (oui: boolean) => void;
  /** Volume des effets (0 à 1, 0 = coupés). */
  effets: number;
  onEffets: (v: number) => void;
  /** Volume de la musique (0 à 1). */
  volumeMusique: number;
  onVolumeMusique: (v: number) => void;
  /** Musique de fond choisie (null : aucune). Choix montré seulement s'il y a des musiques. */
  musique: Musique | null;
  onMusique?: ((m: Musique | null) => void) | undefined;
  /** Le focus clavier quitte les réglages : le panneau se replie (il ne cache rien derrière lui). */
  onFermer: () => void;
  /** J4 : le joueur connecté (null : pas de compte, seul « Compte » est proposé). */
  joueur?: Joueur | null;
  sauvegarde?: EtatSynchro;
  onCompte?: () => void;
  onAvis?: () => void;
  onSortir?: () => void;
  onAdmin?: () => void;
  /** « Jeux » : retour à la page des jeux (la ferme finit d'abord d'être envoyée). */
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
      aria-label={`${TC.sauvegarde.titre} : ${texteSauvegarde(etat)}`}
      data-testid="pastille-sauvegarde"
      data-etat={etat}
    >
      <IconeNuage etat={etat} classe="pastille-nuage" />
      <span aria-hidden="true">{texteSauvegarde(etat)}</span>
    </p>
  );
}

/** Bouton ⚙️ en haut à droite et son petit panneau : mouvements réduits, sons. */
export function Reglages({
  ouvert,
  onBasculer,
  mouvementReduit,
  imposeParSysteme,
  onMouvementReduit,
  effets,
  onEffets,
  volumeMusique,
  onVolumeMusique,
  musique,
  onMusique,
  onFermer,
  joueur = null,
  sauvegarde = 'sauve',
  onCompte,
  onAvis,
  onSortir,
  onAdmin,
  onJeux,
  onTuto,
}: Props) {
  const refPanneau = useMemo(() => refAvecSortie(), []);
  const [sonsOuverts, setSonsOuverts] = useState(false);
  return (
    <div
      className="reglages"
      data-evite-menu=""
      onBlur={(e) => {
        const vers = e.relatedTarget;
        if (ouvert && vers instanceof Node && !e.currentTarget.contains(vers)) onFermer();
      }}
    >
      <button
        type="button"
        className="bouton rond bouton-reglages"
        aria-label={TI.reglages}
        aria-expanded={ouvert}
        aria-controls={ouvert ? ID_PANNEAU : undefined}
        onClick={onBasculer}
      >
        <IconeReglages />
      </button>
      {ouvert && (
        <div
          ref={refPanneau}
          id={ID_PANNEAU}
          className="panneau-reglages"
          role="region"
          aria-label={TI.reglages}
        >
          <button
            type="button"
            className="bouton interrupteur"
            aria-pressed={mouvementReduit}
            disabled={imposeParSysteme}
            onClick={() => onMouvementReduit(!mouvementReduit)}
          >
            <span className="interrupteur-texte">{TI.mouvementsReduits}</span>
            <span className="interrupteur-piste" aria-hidden="true">
              <span className="interrupteur-bouton" />
            </span>
          </button>
          <button
            type="button"
            className="bouton interrupteur reglages-sons-bouton"
            aria-expanded={sonsOuverts}
            aria-controls={sonsOuverts ? ID_SONS : undefined}
            onClick={() => setSonsOuverts(!sonsOuverts)}
          >
            <span className="interrupteur-texte">{TI.sons}</span>
            <span className="reglages-sons-fleche" aria-hidden="true">
              {sonsOuverts ? '▾' : '▸'}
            </span>
          </button>
          {sonsOuverts && (
            <section id={ID_SONS} className="reglages-sons" aria-label={TI.sons}>
              <Curseur texte={TI.effets} valeur={effets} onChange={onEffets} />
              {onMusique && LISTE_MUSIQUES.length > 0 && (
                <>
                  <Curseur texte={TI.musique} valeur={volumeMusique} onChange={onVolumeMusique} />
                  <div className="choix-musique" role="group" aria-label={TI.musique}>
                    {[null, ...LISTE_MUSIQUES].map((m) => (
                      <button
                        key={m ?? 'aucune'}
                        type="button"
                        className="bouton choix-musique-bouton"
                        aria-pressed={musique === m}
                        onClick={() => onMusique(m)}
                      >
                        {m === null ? TI.aucuneMusique : MUSIQUES[m].nom}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </section>
          )}
          {onJeux && (
            <a
              className="bouton reglage-compte reglage-jeux"
              href={ADRESSE_PORTAIL}
              onClick={(e) => {
                e.preventDefault();
                onJeux();
              }}
            >
              {TEXTES_PORTAIL.retour}
            </a>
          )}
          {onTuto && (
            <button type="button" className="bouton reglage-compte reglage-tuto" onClick={onTuto}>
              {TEXTES_TUTO.reglages}
            </button>
          )}
          {joueur === null && onCompte && (
            <button type="button" className="bouton reglage-compte" onClick={onCompte}>
              {TC.boutons.compte}
            </button>
          )}
          {joueur !== null && (
            <section className="reglages-compte" aria-label={TC.titre}>
              <p className="reglages-pseudo" data-testid="pseudo-connecte">
                {remplir(TC.connecte, { pseudo: joueur.pseudo })}
              </p>
              <PastilleSauvegarde etat={sauvegarde} />
              <div className="reglages-boutons">
                {onAvis && (
                  <button type="button" className="bouton reglage-compte" onClick={onAvis}>
                    {TC.boutons.avis}
                  </button>
                )}
                {joueur.admin && onAdmin && (
                  <button type="button" className="bouton reglage-compte" onClick={onAdmin}>
                    {TC.boutons.admin}
                  </button>
                )}
                {onSortir && (
                  <button type="button" className="bouton reglage-compte" onClick={onSortir}>
                    {TC.boutons.sortir}
                  </button>
                )}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
