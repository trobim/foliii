import { useState } from 'react';
import { AMIS, COMPTE, TEXTES, TEXTES_INVITATION } from '@foliii/content';
import {
  INVITATION_NOM_MAX,
  type ListeGroupes,
  type ListeInvitations,
  type ListeJoueurs,
} from '@foliii/protocol';
import type { APartager } from './AdminInviter';
import type { Api } from './api';
import { AvatarJoueur } from './AvatarJoueur';
import { texteErreur, type ErreurCompte } from './Compte';
import { IconeCommune } from './Icones';
import { remplir } from './textes';

const T = TEXTES_INVITATION.groupes;

export type Groupe = ListeGroupes['groupes'][number];

/** Les visages montrés sur la ligne d'un groupe ; les autres sont comptés. */
const VISAGES_MAX = 5;

/** Mes groupes : un appui sur « Inviter » donne le lien, un appui sur le groupe le change. */
export function MesGroupes({
  api,
  groupes,
  invitations,
  onPartager,
  onChanger,
  onErreur,
}: {
  api: Pick<Api, 'creerInvitation'>;
  groupes: Groupe[];
  invitations: ListeInvitations['invitations'];
  onPartager: (invitation: APartager) => void;
  /** null : un nouveau groupe. */
  onChanger: (groupe: Groupe | null) => void;
  onErreur: (erreur: ErreurCompte) => void;
}) {
  const [envoi, setEnvoi] = useState(false);
  const inviter = async ({ id, nom }: Groupe) => {
    // Son lien encore ouvert, sinon un neuf avec les choix habituels.
    const ouverte = invitations.find((i) => i.groupe === id && i.etat === 'libre' && i.code);
    if (ouverte?.code) {
      const { code, expireLe, places } = ouverte;
      return onPartager({ code, nom, expireLe, places, groupe: id });
    }
    setEnvoi(true);
    const places = COMPTE.invitationPlacesGroupe;
    const r = await api.creerInvitation({
      nom,
      places,
      jours: COMPTE.invitationJours,
      pieces: null,
      amis: [],
      groupe: id,
    });
    setEnvoi(false);
    if (r.ok) onPartager({ ...r.donnees, nom, places, groupe: id });
    else onErreur(r.erreur);
  };
  return (
    <div className="admin-section" data-testid="admin-groupes">
      {groupes.map((g) => (
        <div key={g.id} className="admin-ligne admin-groupe">
          <button type="button" className="admin-groupe-qui" onClick={() => onChanger(g)}>
            <span className="admin-etat">
              {g.nom} <IconeCommune nom="crayon" />
            </span>
            <span className="admin-date">
              {g.membres.length === 0 ? T.personne : remplir(T.joueurs, { n: g.membres.length })}
            </span>
            <span className="admin-visages">
              {g.membres.slice(0, VISAGES_MAX).map((m) => (
                <AvatarJoueur key={m.id} avatar={m.avatar} />
              ))}
              {g.membres.length > VISAGES_MAX && (
                <span className="admin-date">+{g.membres.length - VISAGES_MAX}</span>
              )}
            </span>
            <span className="masque">{remplir(T.changer, { nom: g.nom })}</span>
          </button>
          <button
            type="button"
            className="bouton dialogue-bouton principal admin-groupe-inviter"
            aria-label={`${T.inviter}, ${g.nom}`}
            disabled={envoi}
            onClick={() => void inviter(g)}
          >
            <IconeCommune nom="partager" />
            {T.inviter}
          </button>
        </div>
      ))}
      <button
        type="button"
        className="bouton dialogue-bouton secondaire admin-principal"
        onClick={() => onChanger(null)}
      >
        {T.nouveau}
      </button>
      <p className="champ-aide admin-centre">{T.aide}</p>
    </div>
  );
}

/** Un groupe, neuf ou à changer : son nom, et qui est dedans. */
export function ReglerGroupe({
  api,
  groupe,
  joueurs,
  onFini,
}: {
  api: Pick<Api, 'creerGroupe' | 'reglerGroupe' | 'effacerGroupe'>;
  groupe: Groupe | null;
  joueurs: ListeJoueurs['joueurs'];
  onFini: () => void;
}) {
  const avant = groupe?.membres.map((m) => m.id) ?? [];
  const [nom, setNom] = useState(groupe?.nom ?? '');
  // Dans un nouveau groupe, l'admin d'abord.
  const [membres, setMembres] = useState<string[]>(
    groupe ? avant : joueurs.filter((j) => j.admin).map((j) => j.id),
  );
  const [sur, setSur] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<ErreurCompte | null>(null);
  const possibles = [...joueurs].sort(
    (a, b) => Number(b.admin) - Number(a.admin) || a.pseudo.localeCompare(b.pseudo),
  );
  const faire = async (appel: ReturnType<typeof api.creerGroupe>) => {
    setEnvoi(true);
    setErreur(null);
    const r = await appel;
    setEnvoi(false);
    setSur(false);
    if (r.ok) onFini();
    else setErreur(r.erreur);
  };
  return (
    <form
      className="admin-section"
      data-testid="admin-groupe"
      onSubmit={(e) => {
        e.preventDefault();
        if (envoi || !nom.trim()) return;
        void faire(
          groupe
            ? api.reglerGroupe(groupe.id, {
                nom: nom.trim(),
                ajouter: membres.filter((id) => !avant.includes(id)),
                retirer: avant.filter((id) => !membres.includes(id)),
              })
            : api.creerGroupe({ nom: nom.trim(), membres }),
        );
      }}
    >
      <label className="admin-sous-titre" htmlFor="groupe-nom">
        {T.nom}
      </label>
      <input
        id="groupe-nom"
        className="champ-saisie"
        value={nom}
        maxLength={INVITATION_NOM_MAX}
        autoComplete="off"
        aria-describedby="groupe-nom-aide"
        onChange={(e) => setNom(e.target.value)}
      />
      <p className="champ-aide" id="groupe-nom-aide">
        {T.nomAide}
      </p>
      <h3 className="admin-sous-titre">{T.qui}</h3>
      <div className="admin-choix admin-amis-depart" role="group" aria-label={T.qui}>
        {possibles.map((j) => {
          const la = membres.includes(j.id);
          return (
            <button
              key={j.id}
              type="button"
              className="bouton"
              aria-pressed={la}
              disabled={!la && membres.length >= AMIS.groupeMax}
              onClick={() =>
                setMembres(la ? membres.filter((m) => m !== j.id) : [...membres, j.id])
              }
            >
              {j.pseudo}
            </button>
          );
        })}
      </div>
      <p className="champ-aide">{T.aide}</p>
      <button
        type="submit"
        className="bouton dialogue-bouton principal admin-principal"
        disabled={envoi || !nom.trim()}
        aria-busy={envoi}
      >
        {groupe ? T.enregistrer : TEXTES_INVITATION.creer}
      </button>
      <Erreur erreur={erreur} />
      {groupe && (
        <>
          <button
            type="button"
            className={`bouton dialogue-bouton admin-principal ${sur ? 'admin-effacer' : 'secondaire'}`}
            disabled={envoi}
            onClick={(e) => {
              if (!sur) setSur(true);
              // Le deuxième clic d'un double-clic ne confirme rien.
              else if (e.detail < 2) void faire(api.effacerGroupe(groupe.id));
            }}
          >
            {sur ? TEXTES.compte.admin.amis.sur : T.effacer}
          </button>
          <p className="champ-aide admin-centre">{T.effacerAide}</p>
        </>
      )}
    </form>
  );
}

function Erreur({ erreur }: { erreur: ErreurCompte | null }) {
  return (
    <p className="compte-erreur" role="alert">
      {erreur ? texteErreur(erreur) : ''}
    </p>
  );
}
