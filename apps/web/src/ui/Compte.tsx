import { useEffect, useId, useState, type FormEvent, type ReactNode } from 'react';
import {
  CODES_SECRETS_FACILES,
  COMPTE,
  TEXTES,
  TEXTES_AMIS,
  TEXTES_INVITATION,
} from '@foliii/content';
import type { Ferme } from '@foliii/game-core';
import {
  AVATARS,
  InvitationSchema,
  PseudoSchema,
  type CodeErreur,
  type CreerCompteReponse,
  type EntrerReponse,
} from '@foliii/protocol';
import type { Api } from './api';
import { AvatarJoueur } from './AvatarJoueur';
import { ChoisirAvatar } from './ChoisirAvatar';
import { Dialogue } from './Dialogues';
import { IconeCommune } from './Icones';

const T = TEXTES.compte;

/** Erreur montrée sous le formulaire : un code de l'API, ou les deux codes secrets différents. */
export type ErreurCompte = CodeErreur | 'codesDifferents';

/** Codes des copains (J5) : leurs textes sont dans TEXTES_AMIS. */
const ERREURS_AMIS: Readonly<Record<string, string>> = TEXTES_AMIS.erreurs;

/**
 * Texte d'un code d'erreur : ceux du compte (J4) d'abord (« reseau » garde son texte J4 ici),
 * puis ceux des copains (J5).
 */
export const texteErreur = (e: ErreurCompte): string =>
  e in T.erreurs ? T.erreurs[e as keyof typeof T.erreurs] : (ERREURS_AMIS[e] ?? T.erreurs.interne);

export type Onglet = 'creer' | 'entrer';

export interface ChampsCreer {
  pseudo: string;
  codeSecret: string;
  confirmation: string;
  invitation: string;
}

/** Vérification locale avant l'envoi (le serveur revérifie tout). */
export function verifierCreer(c: ChampsCreer): ErreurCompte | null {
  if (!PseudoSchema.safeParse(c.pseudo).success) return 'pseudoInvalide';
  if (c.codeSecret.length < COMPTE.codeSecret.min) return 'codeSecretCourt';
  if (CODES_SECRETS_FACILES.includes(c.codeSecret.toLowerCase())) return 'codeSecretFacile';
  if (c.codeSecret !== c.confirmation) return 'codesDifferents';
  if (!InvitationSchema.safeParse(c.invitation).success) return 'invitationInvalide';
  return null;
}

export function verifierEntrer(pseudo: string, codeSecret: string): ErreurCompte | null {
  if (!PseudoSchema.safeParse(pseudo).success) return 'identifiantsFaux';
  if (codeSecret.length < COMPTE.codeSecret.min) return 'identifiantsFaux';
  return null;
}

/**
 * Le clavier du téléphone ne cache jamais la carte : la zone visible (visualViewport) est
 * recopiée dans --haut-visible / --hauteur-visible, que le voile `voile-haut` suit.
 */
export function useZoneVisible() {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const racine = document.documentElement;
    const suivre = () => {
      racine.style.setProperty('--haut-visible', `${vv.offsetTop}px`);
      racine.style.setProperty('--hauteur-visible', `${vv.height}px`);
    };
    suivre();
    vv.addEventListener('resize', suivre);
    vv.addEventListener('scroll', suivre);
    return () => {
      vv.removeEventListener('resize', suivre);
      vv.removeEventListener('scroll', suivre);
      racine.style.removeProperty('--haut-visible');
      racine.style.removeProperty('--hauteur-visible');
    };
  }, []);
}

/** Le champ touché reste en vue quand le clavier s'ouvre. */
const garderEnVue = (e: { currentTarget: HTMLElement }) => {
  const el = e.currentTarget;
  window.setTimeout(() => el.scrollIntoView?.({ block: 'center', behavior: 'smooth' }), 250);
};

interface ChampProps {
  label: string;
  /** Une ou plusieurs lignes d'aide sous le champ (toutes lues avec lui). */
  aide?: string | readonly string[];
  type?: 'text' | 'password';
  autoComplete: string;
  valeur: string;
  onChange: (v: string) => void;
  focusDepart?: boolean;
  maxLength?: number;
  nom: string;
  /** Déjà écrit en titre de la fenêtre : seulement pour le lecteur d'écran. */
  labelMasque?: boolean;
}

/** Un champ avec son libellé visible au-dessus et sa ligne d'aide dessous. */
export function Champ({
  label,
  labelMasque = false,
  aide,
  type = 'text',
  autoComplete,
  valeur,
  onChange,
  focusDepart,
  maxLength,
  nom,
}: ChampProps) {
  const id = useId();
  const idAide = useId();
  const aides = aide === undefined ? [] : typeof aide === 'string' ? [aide] : aide;
  const idsAides = aides.map((_, i) => `${idAide}-${i}`);
  return (
    <div className="champ">
      <label className={labelMasque ? 'masque' : 'champ-label'} htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        name={nom}
        className="champ-saisie"
        type={type}
        value={valeur}
        autoComplete={autoComplete}
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        maxLength={maxLength}
        aria-describedby={idsAides.length > 0 ? idsAides.join(' ') : undefined}
        data-focus-depart={focusDepart ? '' : undefined}
        onFocus={garderEnVue}
        onChange={(e) => onChange(e.target.value)}
      />
      {aides.map((ligne, i) => (
        <p key={i} id={idsAides[i]} className="champ-aide">
          {ligne}
        </p>
      ))}
    </div>
  );
}

interface PropsFormulaire {
  api: Pick<Api, 'creer' | 'entrer'>;
  /**
   * La ferme qui part dans le compte à la création : celle de l'appareil, ou une ferme neuve si
   * elle appartient à un autre joueur (`Synchro.fermePourNouveauCompte`).
   */
  fermeLocale: () => Ferme;
  onCree: (r: CreerCompteReponse) => void;
  onEntre: (r: EntrerReponse) => void;
  /** Onglet montré d'abord (Créer dans Réglages, Entrer sur la page de connexion). */
  ongletDepart?: Onglet;
  /** Nom accessible de la liste des onglets. */
  titre?: string;
  /** Après l'envoi réussi, la ferme du compte se charge encore : bouton toujours occupé. */
  occupe?: boolean;
  /** Le code venu du lien d'une invitation : pas d'onglets, et pas de code à taper. */
  invitationDonnee?: string | null;
}

interface Props extends PropsFormulaire {
  onFermer: () => void;
}

/**
 * Carte « Ton compte » (Réglages → Compte) : onglets Créer / Entrer. Pseudo inventé, code secret,
 * code d'invitation ; aucune donnée réelle. Erreurs courtes sous le formulaire, bouton grisé
 * pendant l'envoi, carte calée en haut pour rester au-dessus du clavier du téléphone.
 */
export function Compte({ onFermer, ...formulaire }: Props) {
  return (
    <Dialogue
      titre={T.titre}
      onAnnuler={onFermer}
      fermer={T.boutons.fermer}
      classe="carte-compte"
      classeVoile="voile-haut"
    >
      <FormulaireCompte {...formulaire} />
    </Dialogue>
  );
}

/**
 * Onglets Créer / Entrer et leur formulaire : dans la carte « Ton compte » (Réglages) et sur la
 * page de connexion d'avant le jeu (`Connexion`, portail/Connexion.tsx).
 */
export function FormulaireCompte({
  api,
  fermeLocale,
  onCree,
  onEntre,
  ongletDepart = 'creer',
  titre = T.titre,
  occupe = false,
  invitationDonnee = null,
}: PropsFormulaire) {
  useZoneVisible();
  const [onglet, setOnglet] = useState<Onglet>(ongletDepart);
  const [pseudo, setPseudo] = useState('');
  const [avatar, setAvatar] = useState(() => AVATARS[Math.floor(Math.random() * AVATARS.length)]!);
  const [avatarsOuverts, setAvatarsOuverts] = useState(false);
  const [codeSecret, setCodeSecret] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [invitation, setInvitation] = useState(invitationDonnee ?? '');
  /** Refusé (déjà utilisé, trop vieux) : le champ revient, pour en taper un autre. */
  const [refusee, setRefusee] = useState(false);
  const dejaLa = invitationDonnee !== null && !refusee;
  const [erreur, setErreur] = useState<ErreurCompte | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const idErreur = useId();
  const idPanneau = useId();

  const changerOnglet = (o: Onglet) => {
    setOnglet(o);
    setErreur(null);
    setCodeSecret('');
    setConfirmation('');
  };

  const envoyer = async (e: FormEvent) => {
    e.preventDefault();
    if (envoi) return;
    const locale =
      onglet === 'creer'
        ? verifierCreer({ pseudo, codeSecret, confirmation, invitation })
        : verifierEntrer(pseudo, codeSecret);
    if (locale) {
      setErreur(locale);
      return;
    }
    setErreur(null);
    setEnvoi(true);
    if (onglet === 'creer') {
      const r = await api.creer({
        pseudo: pseudo.trim(),
        codeSecret,
        invitation: invitation.trim().toUpperCase(),
        avatar,
        ferme: fermeLocale() as unknown as Record<string, unknown>,
      });
      setEnvoi(false);
      if (r.ok) onCree(r.donnees);
      else {
        setErreur(r.erreur);
        if (r.erreur === 'invitationInvalide') setRefusee(true);
      }
      return;
    }
    const r = await api.entrer({ pseudo: pseudo.trim(), codeSecret });
    setEnvoi(false);
    if (r.ok) onEntre(r.donnees);
    else setErreur(r.erreur);
  };

  // L'onglet montré d'abord est aussi le premier à gauche.
  const creer = { id: 'creer' as const, texte: T.onglets.creer };
  const entrer = { id: 'entrer' as const, texte: T.onglets.entrer };
  const onglets: { id: Onglet; texte: string }[] =
    ongletDepart === 'entrer' ? [entrer, creer] : [creer, entrer];

  let champs: ReactNode;
  if (onglet === 'creer') {
    champs = (
      <>
        <button
          type="button"
          className="compte-avatar"
          aria-label={T.profil.choisir}
          aria-expanded={avatarsOuverts}
          onClick={() => setAvatarsOuverts(!avatarsOuverts)}
        >
          <AvatarJoueur avatar={avatar} />
          <IconeCommune nom="crayon" classe="compte-avatar-crayon" />
        </button>
        {avatarsOuverts && (
          <ChoisirAvatar
            choisi={avatar}
            onChoisir={(a) => {
              setAvatar(a);
              setAvatarsOuverts(false);
            }}
          />
        )}
        <Champ
          nom="pseudo"
          label={T.champs.pseudo}
          aide={[T.aides.pseudo, T.aides.reglesPseudo]}
          autoComplete="username"
          valeur={pseudo}
          onChange={setPseudo}
          maxLength={COMPTE.pseudo.max}
          focusDepart
        />
        <Champ
          nom="code-secret"
          label={T.champs.codeSecret}
          aide={T.aides.codeSecret}
          type="password"
          autoComplete="new-password"
          valeur={codeSecret}
          onChange={setCodeSecret}
        />
        <Champ
          nom="confirmation"
          label={T.champs.confirmation}
          type="password"
          autoComplete="new-password"
          valeur={confirmation}
          onChange={setConfirmation}
        />
        {dejaLa ? (
          <p className="compte-invite">
            <IconeCommune nom="coche" classe="reglage-icone" />
            {TEXTES_INVITATION.dejaLa}
          </p>
        ) : (
          <Champ
            nom="invitation"
            label={T.champs.invitation}
            aide={T.aides.invitation}
            autoComplete="off"
            valeur={invitation}
            onChange={setInvitation}
          />
        )}
      </>
    );
  } else {
    champs = (
      <>
        <Champ
          nom="pseudo"
          label={T.champs.pseudo}
          autoComplete="username"
          valeur={pseudo}
          onChange={setPseudo}
          maxLength={COMPTE.pseudo.max}
          focusDepart
        />
        <Champ
          nom="code-secret"
          label={T.champs.codeSecret}
          aide={T.aides.codeOublie}
          type="password"
          autoComplete="current-password"
          valeur={codeSecret}
          onChange={setCodeSecret}
        />
      </>
    );
  }

  return (
    <>
      {invitationDonnee === null && (
        <div className="compte-onglets" role="tablist" aria-label={titre}>
          {onglets.map((o) => (
            <button
              key={o.id}
              type="button"
              role="tab"
              id={`${idPanneau}-${o.id}`}
              className="bouton compte-onglet"
              aria-selected={onglet === o.id}
              aria-controls={idPanneau}
              onClick={() => changerOnglet(o.id)}
            >
              {o.texte}
            </button>
          ))}
        </div>
      )}
      <form
        id={idPanneau}
        key={onglet}
        role={invitationDonnee === null ? 'tabpanel' : undefined}
        aria-labelledby={invitationDonnee === null ? `${idPanneau}-${onglet}` : undefined}
        className="compte-formulaire"
        data-testid={`compte-${onglet}`}
        onSubmit={(e) => void envoyer(e)}
        noValidate
        aria-describedby={erreur ? idErreur : undefined}
      >
        {champs}
        <p id={idErreur} className="compte-erreur" role="alert">
          {erreur ? texteErreur(erreur) : ''}
        </p>
        <button
          type="submit"
          className="bouton dialogue-bouton principal compte-envoyer"
          disabled={envoi || occupe}
          aria-busy={envoi || occupe}
        >
          {onglet === 'creer' ? T.boutons.creer : T.boutons.entrer}
        </button>
        {onglet === 'creer' && invitationDonnee === null && (
          <p className="champ-aide compte-rassure">{T.aides.rienPerdu}</p>
        )}
      </form>
    </>
  );
}
