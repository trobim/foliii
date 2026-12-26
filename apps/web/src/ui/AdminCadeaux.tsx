import { useRef, useState, type ReactNode } from 'react';
import { CADEAUX_ADMIN, OBJETS_CADEAU, TEXTES, type ObjetCadeauId } from '@foliii/content';
import {
  LETTRE_MAX_CARACTERES,
  type CadeauLettre,
  type EnvoyerCadeau,
  type ListeJoueurs,
} from '@foliii/protocol';
import type { Api } from './api';
import { texteErreur, type ErreurCompte } from './Compte';
import { VIGNETTES_CONSTRUCTION } from './constructions';
import { remplir } from './textes';

const A = TEXTES.compte.admin;
const SORTES = ['pieces', 'indices', 'objet'] as const;
type Sorte = (typeof SORTES)[number];

/** Une ligne de choix : un seul est pris. */
export function Choix<V extends string | number>({
  nom,
  options,
  valeur,
  onChoisir,
}: {
  nom: string;
  options: readonly { v: V; texte: ReactNode; nom?: string }[];
  valeur: V;
  onChoisir: (v: V) => void;
}) {
  return (
    <div className="admin-choix" role="group" aria-label={nom}>
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          className="bouton"
          aria-label={o.nom}
          aria-pressed={o.v === valeur}
          onClick={() => onChoisir(o.v)}
        >
          {o.texte}
        </button>
      ))}
    </div>
  );
}

interface Props {
  api: Pick<Api, 'envoyerCadeau'>;
  joueurs: ListeJoueurs['joueurs'] | null;
  panneJoueurs: ErreurCompte | null;
  /** Le joueur choisi (null : tous ; '' : personne encore). */
  pour: string | null;
}

/** Un cadeau pour un joueur ou pour tous : des pièces, des indices ou un objet, et un petit mot. */
export function Cadeaux({ api, joueurs, panneJoueurs, pour: depart }: Props) {
  const [pour, setPour] = useState(depart);
  const [sorte, setSorte] = useState<Sorte>('pieces');
  const [pieces, setPieces] = useState<number>(CADEAUX_ADMIN.pieces[1]);
  const [indices, setIndices] = useState<number>(CADEAUX_ADMIN.indices[0]);
  const [objet, setObjet] = useState<ObjetCadeauId>(OBJETS_CADEAU[0].id);
  const [mot, setMot] = useState('');
  /** « Tous » demande un deuxième appui, pas un double appui. */
  const arme = useRef(0);
  const [sur, setSur] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [parti, setParti] = useState<number | null>(null);
  const [erreur, setErreur] = useState<ErreurCompte | null>(null);
  /** Le même cadeau renvoyé après une panne garde son numéro : il n'arrive qu'une fois. */
  const numero = useRef({ contenu: '', envoi: '' });

  const change = <V,>(poser: (v: V) => void) => {
    return (v: V) => {
      poser(v);
      setSur(false);
      setParti(null);
      setErreur(null);
    };
  };
  const cadeau: CadeauLettre =
    sorte === 'pieces'
      ? { quoi: 'pieces', nombre: pieces }
      : sorte === 'indices'
        ? { quoi: 'indices', nombre: indices }
        : { quoi: 'objet', objet };
  const panne = erreur ?? (joueurs === null ? panneJoueurs : null);
  const pseudo = joueurs?.find((j) => j.id === pour)?.pseudo;

  const envoyer = async (instant: number) => {
    if (pour === null && !sur) {
      arme.current = instant;
      setSur(true);
      return;
    }
    if (pour === null && instant - arme.current < 600) return;
    const lettre: Omit<EnvoyerCadeau, 'envoi'> = { joueurId: pour, texte: mot.trim(), cadeau };
    const contenu = JSON.stringify(lettre);
    if (numero.current.contenu !== contenu)
      numero.current = { contenu, envoi: crypto.randomUUID() };
    setEnvoi(true);
    setErreur(null);
    const r = await api.envoyerCadeau({ ...lettre, envoi: numero.current.envoi });
    setEnvoi(false);
    setSur(false);
    if (!r.ok) {
      setErreur(r.erreur);
      return;
    }
    numero.current = { contenu: '', envoi: '' };
    setParti(r.donnees.joueurs);
    setMot('');
  };

  return (
    <div className="admin-section" data-testid="admin-cadeaux">
      <h3 className="admin-sous-titre">{A.pour}</h3>
      <Choix
        nom={A.pour}
        valeur={pour === null ? 'tous' : 'un'}
        options={[
          { v: 'un', texte: A.unJoueur },
          { v: 'tous', texte: A.tous },
        ]}
        onChoisir={(v) => change(setPour)(v === 'tous' ? null : (depart ?? ''))}
      />
      {pour !== null && (
        <select
          className="champ-saisie"
          aria-label={A.choisir}
          value={pour}
          onChange={(e) => change(setPour)(e.target.value)}
        >
          <option value="" disabled>
            {A.choisir}
          </option>
          {joueurs?.map((j) => (
            <option key={j.id} value={j.id}>
              {j.pseudo}
            </option>
          ))}
        </select>
      )}
      <h3 className="admin-sous-titre">{A.quoi}</h3>
      <Choix
        nom={A.quoi}
        valeur={sorte}
        options={SORTES.map((v) => ({ v, texte: A.sortes[v] }))}
        onChoisir={change(setSorte)}
      />
      {sorte === 'pieces' && (
        <Choix
          nom={A.sortes.pieces}
          valeur={pieces}
          options={CADEAUX_ADMIN.pieces.map((v) => ({ v, texte: v }))}
          onChoisir={change(setPieces)}
        />
      )}
      {sorte === 'indices' && (
        <Choix
          nom={A.sortes.indices}
          valeur={indices}
          options={CADEAUX_ADMIN.indices.map((v) => ({ v, texte: v }))}
          onChoisir={change(setIndices)}
        />
      )}
      {sorte === 'objet' && (
        <div className="admin-objets">
          <Choix
            nom={A.sortes.objet}
            valeur={objet}
            options={OBJETS_CADEAU.map(({ id, nom }) => ({
              v: id,
              texte: (
                <>
                  <img src={VIGNETTES_CONSTRUCTION[id]} alt="" />
                  {nom}
                </>
              ),
            }))}
            onChoisir={change(setObjet)}
          />
        </div>
      )}
      <p className="admin-vide">{A.ou[sorte]}</p>
      <label className="admin-champ">
        <span className="admin-sous-titre">{A.mot}</span>
        <textarea
          className="champ-saisie avis-texte"
          value={mot}
          maxLength={LETTRE_MAX_CARACTERES}
          rows={2}
          onChange={(e) => change(setMot)(e.target.value)}
        />
      </label>
      <button
        type="button"
        className="bouton dialogue-bouton principal admin-principal"
        disabled={envoi || (pour !== null && !pseudo)}
        aria-busy={envoi}
        onClick={(e) => void envoyer(e.timeStamp)}
      >
        {pour === null
          ? sur
            ? A.sur
            : A.envoyerTous
          : pseudo
            ? remplir(A.envoyerA, { pseudo })
            : TEXTES.compte.boutons.envoyer}
      </button>
      <p className="admin-vide" role="status">
        {parti === null ? '' : remplir(A.envoye, { n: parti })}
      </p>
      <p className="compte-erreur" role="alert">
        {panne ? texteErreur(panne) : ''}
      </p>
    </div>
  );
}
