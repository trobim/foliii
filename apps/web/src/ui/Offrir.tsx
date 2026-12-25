import { useState } from 'react';
import { TEXTES_AMIS, TYPES } from '@foliii/content';
import { peutOffrir, type Cochon, type ContenuCadeau, type Ferme } from '@foliii/game-core';
import type { CodeErreur } from '@foliii/protocol';
import type { AmiChoisi } from './Courrier';
import { texteErreurAmis } from './Courrier';
import { Vignette } from './Carnet';
import { Dialogue } from './Dialogues';
import { IconeAmi } from './Illustrations';
import { remplir, TI } from './textes';

const TA = TEXTES_AMIS;

/** Les bébés qui peuvent partir (game-core décide : jamais un héros, un adulte, un gardé, le nid). */
export function bebesAOffrir(ferme: Ferme, maintenant: number): Cochon[] {
  return ferme.cochons.filter((c) => peutOffrir(ferme, c.id, maintenant) === true);
}

/** Le bébé dans sa vraie robe, comme dans le carnet. */
function Robe({ type }: { type: Cochon['type'] }) {
  const t = TYPES.find((x) => x.id === type);
  return t ? <Vignette type={t} obtenu /> : <IconeAmi id="cochon" classe="offrir-icone" />;
}

interface Props {
  ami: AmiChoisi;
  ferme: Ferme;
  maintenant: number;
  /** Offre (le serveur écrit la ferme) ; rend l'erreur, ou null si le cadeau est parti. */
  onOffrir: (contenu: ContenuCadeau) => Promise<CodeErreur | null>;
  /** La flèche, Échap ou le voile : retour à la fiche de l’ami (Courrier). */
  onRetour: () => void;
  /** La croix : ferme tout, retour à la ferme. */
  onFermer: () => void;
}

/**
 * « Offrir à Lulu » : choisir un bébé ou un champignon, puis « Offrir Noisette à Lulu ? » Oui / Non.
 * Un cadeau par jour (le serveur compte) ; rien ne part sans le « Oui ».
 */
export function Offrir({ ami, ferme, maintenant, onOffrir, onRetour, onFermer }: Props) {
  const [choix, setChoix] = useState<ContenuCadeau | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<CodeErreur | null>(null);
  const bebes = bebesAOffrir(ferme, maintenant);
  const pseudo = ami.pseudo;

  const bebeChoisi =
    choix?.type === 'cochon' ? ferme.cochons.find((c) => c.id === choix.cochonId) : undefined;
  const nomDuChoix = bebeChoisi?.nom;
  // Le bébé est parti entre-temps (grandi, confié…) : retour à la liste.
  if (choix?.type === 'cochon' && !bebes.some((b) => b.id === choix.cochonId) && !envoi) {
    setChoix(null);
  }

  const oui = async () => {
    if (!choix || envoi) return;
    setEnvoi(true);
    setErreur(null);
    const e = await onOffrir(choix);
    setEnvoi(false);
    if (e) setErreur(e);
  };

  const ligneErreur = (
    <p className={erreur ? 'copains-message visible erreur' : 'copains-message'} role="status">
      {erreur ? texteErreurAmis(erreur) : ''}
    </p>
  );

  if (choix) {
    return (
      <Dialogue
        titre={
          choix.type === 'cochon'
            ? remplir(TA.offrir.question, { nom: nomDuChoix, pseudo })
            : remplir(TA.offrir.questionChampignon, { pseudo })
        }
        onAnnuler={() => setChoix(null)}
        classe="carte-offrir carte-offrir-question"
      >
        {ligneErreur}
        {bebeChoisi ? (
          <Robe type={bebeChoisi.type} />
        ) : (
          <IconeAmi id="champignon" classe="dialogue-illustration" />
        )}
        <div className="dialogue-boutons">
          <button
            type="button"
            className="bouton dialogue-bouton secondaire"
            data-focus-depart=""
            onClick={() => setChoix(null)}
          >
            {TA.boutons.non}
          </button>
          <button
            type="button"
            className="bouton dialogue-bouton principal"
            disabled={envoi}
            aria-busy={envoi}
            onClick={() => void oui()}
          >
            {TA.boutons.oui}
          </button>
        </div>
      </Dialogue>
    );
  }

  return (
    <Dialogue
      titre={remplir(TA.offrir.titre, { pseudo })}
      onAnnuler={onRetour}
      retour={TA.boutons.retour}
      fermer={TI.fermer}
      onFermer={onFermer}
      classe="carte-compte carte-offrir"
      classeVoile="voile-haut"
    >
      {ligneErreur}
      <ul className="offrir-liste">
        {bebes.map((b) => (
          <li key={b.id}>
            <button
              type="button"
              className="bouton offrir-choix"
              onClick={() => setChoix({ type: 'cochon', cochonId: b.id })}
            >
              <Robe type={b.type} />
              <span className="offrir-nom">{b.nom}</span>
              <span className="offrir-race">{TYPES.find((t) => t.id === b.type)?.nom}</span>
            </button>
          </li>
        ))}
        <li>
          <button
            type="button"
            className="bouton offrir-choix"
            disabled={ferme.champignons <= 0}
            onClick={() => setChoix({ type: 'champignon' })}
          >
            <IconeAmi id="champignon" classe="offrir-icone" />
            <span className="offrir-nom">{TA.offrir.champignon}</span>
            <span className="offrir-race" aria-hidden="true">
              {`× ${ferme.champignons}`}
            </span>
          </button>
        </li>
      </ul>
      {bebes.length === 0 && <p className="copains-vide">{TA.offrir.aucunBebe}</p>}
      {ferme.champignons <= 0 && <p className="copains-vide">{TA.offrir.aucunChampignon}</p>}
    </Dialogue>
  );
}
