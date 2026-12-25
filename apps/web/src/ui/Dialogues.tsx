import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { REGLES_NOM, TEXTES } from '@foliii/content';
import { nomAuHasard, texteDe, validerNom, type Cochon, type Ferme } from '@foliii/game-core';
import { EnTete } from './Fenetre';
import { Illustration } from './Illustrations';
import { remplir, TI } from './textes';

interface DialogueProps {
  titre: string;
  /** Appui sur le voile autour de la carte, ou Échap (géré par l'écran) : on annule. */
  onAnnuler: () => void;
  classe?: string;
  /** Nom accessible d'une croix en haut à droite (qui annule aussi). */
  fermer?: string;
  /** La croix ferme tout, quand ce n'est pas la même chose qu'annuler (avec `retour`). */
  onFermer?: (() => void) | undefined;
  /** Nom accessible d'une flèche en haut à gauche, qui annule (retour à l'écran d'avant). */
  retour?: string;
  /** Petit dessin devant le titre (avec `fermer`). */
  icone?: ReactNode;
  /** Classe en plus sur le voile (`voile-haut` : carte calée en haut, au-dessus du clavier). */
  classeVoile?: string;
  children: ReactNode;
}

/**
 * Petite carte crème au milieu de l'écran, sur un voile doux : les questions importantes
 * (nom, départ au Pérou). Toujours un bouton pour annuler.
 */
export function Dialogue({
  titre,
  onAnnuler,
  classe,
  fermer,
  onFermer,
  retour,
  icone,
  classeVoile,
  children,
}: DialogueProps) {
  const idTitre = useId();
  const carte = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const premier = carte.current?.querySelector<HTMLElement>('[data-focus-depart]');
    (premier ?? carte.current)?.focus();
  }, []);
  return (
    <div
      className={classeVoile ? `voile ${classeVoile}` : 'voile'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onAnnuler();
      }}
    >
      <div
        ref={carte}
        className={classe ? `dialogue ${classe}` : 'dialogue'}
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitre}
        tabIndex={-1}
      >
        {fermer ? (
          <EnTete
            idTitre={idTitre}
            titre={titre}
            icone={icone}
            nomFermer={fermer}
            onFermer={onFermer ?? onAnnuler}
            retour={retour ? { nom: retour, onRetour: onAnnuler } : undefined}
          />
        ) : (
          <h2 id={idTitre} className="dialogue-titre">
            {titre}
          </h2>
        )}
        {children}
      </div>
    </div>
  );
}

/** Graine pour le dé des noms (l'interface tire le hasard, game-core choisit le nom). */
const graineAuHasard = () => Math.floor(Math.random() * 2 ** 31);

interface NommerProps {
  cochon: Cochon;
  ferme: Ferme;
  onValider: (nom: string) => void;
  onAnnuler: () => void;
}

/** « Donner un nom » : un champ de 12 lettres, un dé pour un nom au hasard, Valider. */
export function DialogueNom({ cochon, ferme, onValider, onAnnuler }: NommerProps) {
  const [nom, setNom] = useState(cochon.nom);
  const [erreur, setErreur] = useState<string | null>(null);
  const idAide = useId();
  const valider = (e: FormEvent) => {
    e.preventDefault();
    const verdict = validerNom(nom);
    if (verdict !== 'ok') {
      setErreur(texteDe({ groupe: 'reproduction', cle: verdict, valeurs: {} }));
      return;
    }
    onValider(nom);
  };
  return (
    <Dialogue titre={TI.donnerNom} onAnnuler={onAnnuler} classe="dialogue-nom">
      <form className="nom-formulaire" onSubmit={valider} noValidate>
        <div className="nom-ligne">
          <input
            className="nom-champ"
            type="text"
            value={nom}
            maxLength={REGLES_NOM.longueurMax}
            autoComplete="off"
            autoCapitalize="words"
            spellCheck={false}
            enterKeyHint="done"
            aria-label={TI.champNom}
            aria-describedby={idAide}
            aria-invalid={erreur !== null}
            data-focus-depart=""
            onChange={(e) => {
              setNom(e.target.value);
              setErreur(null);
            }}
          />
          <button
            type="button"
            className="bouton rond nom-de"
            aria-label={TI.nomHasard}
            onClick={() => {
              setNom(nomAuHasard(graineAuHasard(), ferme));
              setErreur(null);
            }}
          >
            <Illustration emoji={TI.emojis.de} />
          </button>
        </div>
        <p id={idAide} className={erreur ? 'nom-aide erreur' : 'nom-aide'} role="status">
          {erreur ?? TI.nomAide}
        </p>
        <div className="dialogue-boutons">
          <button type="button" className="bouton dialogue-bouton secondaire" onClick={onAnnuler}>
            {TI.annuler}
          </button>
          <button type="submit" className="bouton dialogue-bouton principal">
            {TI.valider}
          </button>
        </div>
      </form>
    </Dialogue>
  );
}

interface PerouProps {
  cochon: Cochon;
  onPartir: () => void;
  onAnnuler: () => void;
}

/**
 * Confirmation douce du départ au Pérou : le bouton qui garde le cochon d'Inde a le focus,
 * pour qu'un appui sur Entrée ou un doigt pressé ne le fasse jamais partir par erreur.
 */
export function DialoguePerou({ cochon, onPartir, onAnnuler }: PerouProps) {
  const nom = cochon.nom;
  return (
    <Dialogue titre={TI.vacancesPerou} onAnnuler={onAnnuler} classe="dialogue-perou">
      <Illustration emoji={TI.emojis.perou} classe="dialogue-illustration" />
      <p className="dialogue-texte">{remplir(TEXTES.reproduction.perouQuestion, { nom })}</p>
      <div className="dialogue-boutons">
        <button
          type="button"
          className="bouton dialogue-bouton principal"
          data-focus-depart=""
          onClick={onAnnuler}
        >
          {remplir(TI.perouNon, { nom })}
        </button>
        <button type="button" className="bouton dialogue-bouton secondaire" onClick={onPartir}>
          {TI.perouOui}
        </button>
      </div>
    </Dialogue>
  );
}
