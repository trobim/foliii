import { useId, useState, type FormEvent } from 'react';
import { COMPTE, TEXTES } from '@foliii/content';
import { avatarDe, PseudoSchema, type Avatar, type Joueur } from '@foliii/protocol';
import type { Api } from '../api';
import { AvatarJoueur } from '../AvatarJoueur';
import { ChoisirAvatar } from '../ChoisirAvatar';
import { Champ, texteErreur, type ErreurCompte } from '../Compte';
import { Dialogue } from '../Dialogues';
import { IconeCommune } from '../Icones';
import { TI } from '../textes';
import { useEchap } from './useEchap';

const TC = TEXTES.compte;
const T = TC.profil;

export type JoueurProfil = Pick<Joueur, 'id' | 'pseudo' | 'avatar'>;

/** Sans réseau, le texte habituel parle de la ferme : ici, rien n'est gardé pour plus tard. */
const dire = (e: ErreurCompte) => (e === 'reseau' ? T.reseau : texteErreur(e));

/** L'avatar et le pseudo, qu'on touche pour les changer (menu de la page, puis profil). */
export function LigneJoueur({
  joueur,
  nom,
  inactif = false,
  onClick,
}: {
  joueur: JoueurProfil;
  /** Ce que fait le bouton, pour le lecteur d'écran. */
  nom: string;
  inactif?: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" className="ligne-joueur" disabled={inactif} onClick={onClick}>
      <AvatarJoueur avatar={avatarDe(joueur)} />
      <span className="ligne-joueur-pseudo" data-testid="pseudo-connecte">
        {joueur.pseudo}
      </span>
      <span className="masque">{nom}</span>
      <IconeCommune nom="crayon" classe="reglage-icone" />
    </button>
  );
}

interface Props {
  joueur: JoueurProfil;
  api: Pick<Api, 'choisirAvatar' | 'changerPseudo'>;
  /** Le serveur a dit oui : l'appareil le note. */
  onChange: (joueur: Joueur) => void;
  onRetour: () => void;
  onFermer: () => void;
}

/** Le profil : un appui choisit l'avatar tout de suite ; le pseudo a sa petite fenêtre. */
export function MonProfil({ joueur, api, onChange, onRetour, onFermer }: Props) {
  const [renomme, setRenomme] = useState(false);
  /** Montré choisi sans attendre le serveur. */
  const [voulu, setVoulu] = useState<Avatar | null>(null);
  const [erreur, setErreur] = useState<ErreurCompte | null>(null);
  useEchap(() => (renomme ? setRenomme(false) : onRetour()));

  const choisir = async (avatar: Avatar) => {
    if (avatar === avatarDe(joueur)) return;
    setErreur(null);
    setVoulu(avatar);
    const r = await api.choisirAvatar(avatar);
    if (r.ok) onChange(r.donnees.joueur);
    else setErreur(r.erreur);
    setVoulu(null);
  };

  if (renomme)
    return (
      <Pseudo
        joueur={joueur}
        api={api}
        onChange={(j) => {
          onChange(j);
          setRenomme(false);
        }}
        onRetour={() => setRenomme(false)}
        onFermer={onFermer}
      />
    );
  const avatar = voulu ?? avatarDe(joueur);
  return (
    <Dialogue
      key="profil"
      titre={T.titre}
      classe="fenetre-profil"
      fermer={TI.fermer}
      onFermer={onFermer}
      retour={T.retour}
      onAnnuler={onRetour}
    >
      <LigneJoueur
        joueur={{ ...joueur, avatar }}
        nom={T.changerPseudo}
        inactif={voulu !== null}
        onClick={() => setRenomme(true)}
      />
      <p className="compte-erreur" role="alert">
        {erreur ? dire(erreur) : ''}
      </p>
      <ChoisirAvatar choisi={avatar} occupe={voulu !== null} onChoisir={(a) => void choisir(a)} />
    </Dialogue>
  );
}

function Pseudo({ joueur, api, onChange, onRetour, onFermer }: Props) {
  const [pseudo, setPseudo] = useState(joueur.pseudo);
  const [erreur, setErreur] = useState<ErreurCompte | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const idErreur = useId();

  const envoyer = async (e: FormEvent) => {
    e.preventDefault();
    if (envoi) return;
    const lu = PseudoSchema.safeParse(pseudo);
    if (!lu.success) return setErreur('pseudoInvalide');
    if (lu.data === joueur.pseudo) return onRetour();
    setErreur(null);
    setEnvoi(true);
    const r = await api.changerPseudo(lu.data);
    setEnvoi(false);
    if (r.ok) onChange(r.donnees.joueur);
    else setErreur(r.erreur);
  };

  return (
    <Dialogue
      key="pseudo"
      titre={TC.champs.pseudo}
      classe="carte-compte fenetre-pseudo"
      classeVoile="voile-haut"
      fermer={TI.fermer}
      onFermer={onFermer}
      retour={T.retour}
      onAnnuler={onRetour}
    >
      <form
        className="compte-formulaire"
        noValidate
        aria-describedby={erreur ? idErreur : undefined}
        onSubmit={(e) => void envoyer(e)}
      >
        <Champ
          nom="pseudo"
          label={TC.champs.pseudo}
          labelMasque
          aide={[TC.aides.pseudo, TC.aides.reglesPseudo]}
          autoComplete="username"
          valeur={pseudo}
          onChange={setPseudo}
          maxLength={COMPTE.pseudo.max}
          focusDepart
        />
        <p className="dialogue-texte">{T.aide}</p>
        <p id={idErreur} className="compte-erreur" role="alert">
          {erreur ? dire(erreur) : ''}
        </p>
        <button
          type="submit"
          className="bouton dialogue-bouton principal compte-envoyer"
          disabled={envoi}
          aria-busy={envoi}
        >
          {T.ok}
        </button>
      </form>
    </Dialogue>
  );
}
