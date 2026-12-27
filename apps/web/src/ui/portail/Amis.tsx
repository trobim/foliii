import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { AMIS, COMPTE, TEXTES_AMIS_PORTAIL } from '@foliii/content';
import {
  avatarDe,
  type Avatar,
  type CodeErreur,
  type CreerCompteReponse,
  type ListeAmis,
  type Suggestions,
} from '@foliii/protocol';
import { AvatarJoueur } from '../AvatarJoueur';
import { Dialogue } from '../Dialogues';
import { remplir, TI } from '../textes';
import type { JoueurProfil } from './MonProfil';
import { useEchap } from './useEchap';
import type { ApiAmisPortail } from './useListeAmis';

const T = TEXTES_AMIS_PORTAIL;

type Personne = { id: string; pseudo: string; avatar: Avatar };
type Vue =
  | { quoi: 'liste' }
  | { quoi: 'ajouter' }
  | { quoi: 'ami'; ami: Personne }
  | { quoi: 'devenus'; ami: Personne };

const LISTE: Vue = { quoi: 'liste' };

const dire = (e: CodeErreur): string =>
  e in T.erreurs ? T.erreurs[e as 'autre'] : T.erreurs.autre;

function Erreur({ erreur }: { erreur: CodeErreur | null }) {
  return (
    <p className="compte-erreur" role="alert">
      {erreur ? dire(erreur) : ''}
    </p>
  );
}

/** Des visages et leurs pseudos ; avec `onChoisir`, on les touche. */
function Visages({
  personnes,
  onChoisir,
}: {
  personnes: readonly Omit<Personne, 'id'>[] | readonly Personne[];
  onChoisir?: (p: Personne) => void;
}) {
  return (
    <ul className="amis-visages">
      {personnes.map((p) => {
        const visage = (
          <>
            <AvatarJoueur avatar={p.avatar} />
            <span className="amis-pseudo">{p.pseudo}</span>
          </>
        );
        return (
          <li key={p.pseudo}>
            {onChoisir && 'id' in p ? (
              <button type="button" className="amis-visage" onClick={() => onChoisir(p)}>
                {visage}
              </button>
            ) : (
              <span className="amis-visage">{visage}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Mes groupes, puis les amis qui ne sont dans aucun. */
export function rangerAmis(liste: ListeAmis): { nom: string | null; amis: ListeAmis['amis'] }[] {
  const groupes = liste.groupes.map((g) => ({
    nom: g.nom,
    amis: liste.amis.filter((a) => g.amis.includes(a.id)),
  }));
  const ranges = new Set(liste.groupes.flatMap((g) => g.amis));
  const visibles = groupes.filter((g) => g.amis.length > 0);
  const autres = liste.amis.filter((a) => !ranges.has(a.id));
  if (autres.length === 0) return visibles;
  return [...visibles, { nom: visibles.length > 0 ? T.autres : null, amis: autres }];
}

interface Props {
  api: ApiAmisPortail;
  joueur: JoueurProfil;
  liste: ListeAmis | null;
  /** Relit la liste ; rend l'erreur, ou null. */
  relire: () => Promise<CodeErreur | null>;
  /** De la liste au menu. */
  onRetour: () => void;
  onFermer: () => void;
}

/**
 * « Amis », dans le menu de la page des jeux (choix de Fabio, 27 décembre 2026) : ceux qui veulent être
 * mes amis, mes groupes, mes amis, et « Ajouter un ami ».
 */
export function Amis({ api, joueur, liste, relire, onRetour, onFermer }: Props) {
  const [vue, setVue] = useState<Vue>(LISTE);
  const [erreur, setErreur] = useState<CodeErreur | null>(null);
  const [occupe, setOccupe] = useState(false);
  const aller = (v: Vue) => {
    setErreur(null);
    setVue(v);
  };
  const reculer = () => (vue.quoi === 'liste' ? onRetour() : aller(LISTE));
  useEchap(reculer);
  useEffect(() => {
    void relire().then(setErreur);
  }, [relire]);

  const repondre = async (d: Personne, oui: boolean) => {
    setOccupe(true);
    setErreur(null);
    const r = await (oui ? api.accepterAmi(d.id) : api.refuserAmi(d.id));
    await relire();
    setOccupe(false);
    if (!r.ok) setErreur(r.erreur);
    else if (oui) aller({ quoi: 'devenus', ami: d });
  };

  if (vue.quoi === 'ajouter')
    return (
      <Ajouter
        api={api}
        liste={liste}
        relire={relire}
        onAmi={(ami) => aller({ quoi: 'devenus', ami })}
        onRetour={reculer}
        onFermer={onFermer}
      />
    );
  if (vue.quoi === 'devenus')
    return (
      <Dialogue
        key="devenus"
        titre={remplir(T.devenus, { pseudo: vue.ami.pseudo })}
        classe="fenetre-amis fenetre-devenus"
        onAnnuler={reculer}
      >
        <div className="amis-duo">
          <AvatarJoueur avatar={avatarDe(joueur)} />
          <AvatarJoueur avatar={vue.ami.avatar} />
        </div>
        <p className="dialogue-texte">{T.devenusAide}</p>
        <div className="dialogue-boutons">
          <button
            type="button"
            className="bouton dialogue-bouton principal"
            data-focus-depart=""
            onClick={reculer}
          >
            {T.ok}
          </button>
        </div>
      </Dialogue>
    );
  if (vue.quoi === 'ami')
    return (
      <FicheAmi
        ami={vue.ami}
        onRetirer={async () => {
          const r = await api.retirerAmi(vue.ami.id);
          if (!r.ok) return r.erreur;
          await relire();
          aller(LISTE);
          return null;
        }}
        onRetour={reculer}
        onFermer={onFermer}
      />
    );

  const sections = liste ? rangerAmis(liste) : [];
  return (
    <Dialogue
      key="liste"
      titre={T.titre}
      classe="fenetre-amis"
      fermer={TI.fermer}
      onFermer={onFermer}
      retour={T.retour}
      onAnnuler={onRetour}
    >
      <div className="amis-defile" data-testid="amis">
        <Erreur erreur={erreur} />
        {!liste && !erreur && (
          <p className="dialogue-texte" role="status">
            {T.chargement}
          </p>
        )}
        {liste?.demandesRecues.map((d) => (
          <div key={d.id} className="amis-ligne amis-demande">
            <AvatarJoueur avatar={d.avatar} />
            <span className="amis-qui">
              <strong>{d.pseudo}</strong>
              <span>{T.veut}</span>
            </span>
            <button
              type="button"
              className="bouton amis-petit principal"
              aria-label={`${T.oui}, ${d.pseudo}`}
              disabled={occupe}
              onClick={() => void repondre(d, true)}
            >
              {T.oui}
            </button>
            <button
              type="button"
              className="bouton amis-petit"
              aria-label={`${T.non}, ${d.pseudo}`}
              disabled={occupe}
              onClick={() => void repondre(d, false)}
            >
              {T.non}
            </button>
          </div>
        ))}
        {liste?.amis.length === 0 && <p className="dialogue-texte">{T.aucun}</p>}
        <div className="amis-groupes">
          {sections.map(({ nom, amis }) => (
            <section key={nom ?? ''} className="amis-groupe" aria-label={nom ?? T.titre}>
              {nom && <h3>{nom}</h3>}
              <Visages personnes={amis} onChoisir={(ami) => aller({ quoi: 'ami', ami })} />
            </section>
          ))}
          {liste && liste.demandesEnvoyees.length > 0 && (
            <section className="amis-groupe amis-attente" aria-label={T.attente}>
              <h3>{T.attente}</h3>
              <Visages personnes={liste.demandesEnvoyees} />
            </section>
          )}
        </div>
      </div>
      <div className="dialogue-boutons">
        <button
          type="button"
          className="bouton dialogue-bouton principal"
          onClick={() => aller({ quoi: 'ajouter' })}
        >
          {T.ajouter}
        </button>
      </div>
    </Dialogue>
  );
}

function FicheAmi({
  ami,
  onRetirer,
  onRetour,
  onFermer,
}: {
  ami: Personne;
  onRetirer: () => Promise<CodeErreur | null>;
  onRetour: () => void;
  onFermer: () => void;
}) {
  /** Retirer demande un deuxième appui sur le même bouton. */
  const [sur, setSur] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<CodeErreur | null>(null);
  const retirer = async () => {
    setEnvoi(true);
    const e = await onRetirer();
    if (e === null) return;
    setErreur(e);
    setEnvoi(false);
    setSur(false);
  };
  return (
    <Dialogue
      key="ami"
      titre={ami.pseudo}
      classe="fenetre-amis"
      fermer={TI.fermer}
      onFermer={onFermer}
      retour={T.retour}
      onAnnuler={onRetour}
    >
      <div className="amis-duo">
        <AvatarJoueur avatar={ami.avatar} />
      </div>
      <Erreur erreur={erreur} />
      <div className="dialogue-boutons">
        <button
          type="button"
          className={`bouton dialogue-bouton ${sur ? 'admin-effacer' : 'secondaire'}`}
          disabled={envoi}
          onClick={(e) => {
            if (!sur) setSur(true);
            // Le deuxième clic d'un double-clic ne confirme rien.
            else if (e.detail < 2) void retirer();
          }}
        >
          {sur ? T.sur : T.retirer}
        </button>
      </div>
    </Dialogue>
  );
}

/** « 48 213 » : cinq chiffres se disent mieux en deux morceaux. */
const enDeux = (numero: string) => `${numero.slice(0, 2)} ${numero.slice(2)}`;

/** Mon numéro à dire, celui (ou le pseudo) de l'autre à taper, et des amis d'amis. */
function Ajouter({
  api,
  liste,
  relire,
  onAmi,
  onRetour,
  onFermer,
}: Pick<Props, 'api' | 'liste' | 'relire' | 'onFermer'> & {
  onAmi: (ami: Personne) => void;
  onRetour: () => void;
}) {
  const id = useId();
  const [numero, setNumero] = useState<string | null>(null);
  const [connus, setConnus] = useState<Suggestions['suggestions']>([]);
  const [qui, setQui] = useState('');
  const [envoyee, setEnvoyee] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<CodeErreur | null>(null);

  // Le numéro reste bon tant qu'il est à l'écran.
  useEffect(() => {
    let actif = true;
    const demander = async () => {
      if (document.visibilityState === 'hidden') return;
      const r = await api.numeroAmi();
      if (!actif) return;
      if (r.ok) setNumero(r.donnees.numero);
      else setErreur(r.erreur);
    };
    void demander();
    void api.suggestionsAmis().then((r) => {
      if (actif && r.ok) setConnus(r.donnees.suggestions);
    });
    const tic = window.setInterval(() => void demander(), (AMIS.numeroMinutes * 60_000) / 2);
    const retour = () => void demander();
    document.addEventListener('visibilitychange', retour);
    return () => {
      actif = false;
      window.clearInterval(tic);
      document.removeEventListener('visibilitychange', retour);
    };
  }, [api]);

  // Mon ami tape mon numéro sur son écran : le mien l'apprend tout seul.
  useEffect(() => {
    const tic = window.setInterval(() => {
      if (document.visibilityState !== 'hidden') void relire();
    }, AMIS.numeroReleveSecondes * 1000);
    return () => window.clearInterval(tic);
  }, [relire]);
  const avant = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!liste) return;
    const nouveau = avant.current && liste.amis.find((a) => !avant.current?.has(a.id));
    avant.current = new Set(liste.amis.map((a) => a.id));
    if (nouveau) onAmi(nouveau);
  });

  const ajouter = async (texte: string) => {
    setEnvoi(true);
    setErreur(null);
    setEnvoyee(null);
    const r = await api.ajouterAmi(texte);
    setEnvoi(false);
    if (!r.ok) return setErreur(r.erreur);
    const { ami } = r.donnees;
    if (ami) onAmi(ami);
    else {
      setEnvoyee(texte);
      setQui('');
      setConnus((c) => c.filter((s) => s.pseudo !== texte));
    }
    void relire();
  };
  const envoyer = (e: FormEvent) => {
    e.preventDefault();
    if (!envoi && qui.trim()) void ajouter(qui.trim());
  };

  return (
    <Dialogue
      key="ajouter"
      titre={T.ajouter}
      classe="fenetre-amis fenetre-ajouter"
      fermer={TI.fermer}
      onFermer={onFermer}
      retour={T.retour}
      onAnnuler={onRetour}
    >
      <div className="amis-numero">
        <p>{T.dire}</p>
        <strong data-testid="mon-numero">{numero ? enDeux(numero) : '–'}</strong>
        <span>{remplir(T.duree, { n: AMIS.numeroMinutes })}</span>
      </div>
      <p className="amis-ou">{T.ou}</p>
      <form className="amis-taper" onSubmit={envoyer} noValidate>
        <label htmlFor={id}>{T.taper}</label>
        <input
          id={id}
          className="champ-saisie"
          placeholder={T.champ}
          value={qui}
          maxLength={COMPTE.pseudo.max}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="send"
          onChange={(e) => setQui(e.target.value)}
        />
        <Erreur erreur={erreur} />
        <p className="amis-envoyee" role="status">
          {envoyee ? remplir(T.envoyee, { pseudo: envoyee }) : ''}
        </p>
        <button
          type="submit"
          className="bouton dialogue-bouton principal"
          disabled={envoi || qui.trim() === ''}
          aria-busy={envoi}
        >
          {T.valider}
        </button>
      </form>
      {connus.length > 0 && (
        <section className="amis-connus" aria-labelledby={`${id}-connus`}>
          <h3 id={`${id}-connus`}>{T.connais}</h3>
          {connus.map((s) => (
            <div key={s.id} className="amis-ligne">
              <AvatarJoueur avatar={s.avatar} />
              <span className="amis-qui">
                <strong>{s.pseudo}</strong>
                <span>
                  {remplir(s.par.length > 1 ? T.amiDeDeux : T.amiDe, {
                    pseudo: s.par[0]!,
                    autre: s.par[1] ?? '',
                  })}
                </span>
              </span>
              <button
                type="button"
                className="bouton amis-petit principal"
                aria-label={remplir(T.ajouterQui, { pseudo: s.pseudo })}
                disabled={envoi}
                onClick={() => void ajouter(s.pseudo)}
              >
                {T.valider}
              </button>
            </div>
          ))}
        </section>
      )}
    </Dialogue>
  );
}

/** Première arrivée avec le lien d'un groupe : ses amis sont déjà là. */
export function BienvenueGroupe({
  groupe,
  onFermer,
}: {
  groupe: NonNullable<CreerCompteReponse['groupe']>;
  onFermer: () => void;
}) {
  useEchap(onFermer);
  const n = groupe.amis.length;
  return (
    <Dialogue
      titre={remplir(T.bienvenue, { groupe: groupe.nom })}
      classe="fenetre-amis"
      onAnnuler={onFermer}
    >
      {n > 0 && (
        <div className="amis-defile">
          <Visages personnes={groupe.amis} />
        </div>
      )}
      <p className="dialogue-texte">{n > 0 ? remplir(T.dejaAmis, { n }) : T.premier}</p>
      <div className="dialogue-boutons">
        <button
          type="button"
          className="bouton dialogue-bouton principal"
          data-focus-depart=""
          onClick={onFermer}
        >
          {T.jouer}
        </button>
      </div>
    </Dialogue>
  );
}
