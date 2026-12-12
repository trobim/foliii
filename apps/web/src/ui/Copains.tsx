import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { COMPTE, EMOJIS_AMIS, TEXTES_AMIS, type EmojiAmiId } from '@foliii/content';
import type {
  Ami,
  CadeauRecu,
  Classement,
  CodeErreur,
  ListeAmis,
  Nouvelles,
} from '@foliii/protocol';
import type { Api, Reponse } from './api';
import { trierClassement } from './amis';
import { texteErreur } from './Compte';
import { Dialogue } from './Dialogues';
import { IconeAmi } from './Illustrations';
import { remplir } from './textes';

const TA = TEXTES_AMIS;

export type OngletCopains = 'amis' | 'boite' | 'top';

/** Un ami tel que l'écran s'en sert (visiter, offrir) : son id et son pseudo. */
export interface AmiChoisi {
  id: string;
  pseudo: string;
}

/** Message en haut de la carte (succès ou erreur d'un geste fait dans la carte). */
interface Message {
  texte: string;
  erreur: boolean;
}

/** Texte d'une erreur des copains (« reseau » a son texte à lui : le facteur repassera). */
export function texteErreurAmis(e: CodeErreur): string {
  return e === 'reseau' ? TA.erreurs.reseau : texteErreur(e);
}

/* ---------- Rangée des 6 dessins ---------- */

interface RangeeProps {
  /** Nom accessible du groupe (« Envoyer un dessin à Lulu »). */
  nom: string;
  onEnvoyer: (emoji: EmojiAmiId) => void;
  desactive?: boolean;
}

/** Les 6 dessins à envoyer d'un toucher (pas de chat libre). */
export function RangeeEmojis({ nom, onEnvoyer, desactive }: RangeeProps) {
  return (
    <div className="emojis-rangee" role="group" aria-label={nom}>
      <div className="emojis-grille">
        {EMOJIS_AMIS.map((e) => (
          <button
            key={e}
            type="button"
            className="bouton emoji-ami"
            aria-label={TA.emojis[e]}
            disabled={desactive}
            onClick={() => onEnvoyer(e)}
          >
            <IconeAmi id={e} />
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------- Sans compte ---------- */

/** Toucher la boîte aux lettres sans compte : une petite carte et « Compte ». */
export function CarteSansCompte({
  onCompte,
  onFermer,
}: {
  onCompte: () => void;
  onFermer: () => void;
}) {
  return (
    <Dialogue
      titre={TA.boiteAuxLettres.nom}
      onAnnuler={onFermer}
      fermer={TA.boutons.fermer}
      classe="carte-compte carte-sans-compte"
    >
      <IconeAmi id="lettre" classe="dialogue-illustration" />
      <p className="dialogue-texte">{TA.boiteAuxLettres.sansCompte}</p>
      <div className="dialogue-boutons">
        <button
          type="button"
          className="bouton dialogue-bouton principal"
          data-focus-depart=""
          onClick={onCompte}
        >
          {TA.boutons.compte}
        </button>
      </div>
    </Dialogue>
  );
}

/* ---------- Carte « Copains » ---------- */

export type ApiCopains = Pick<
  Api,
  | 'listeAmis'
  | 'demanderAmi'
  | 'accepterAmi'
  | 'refuserAmi'
  | 'retirerAmi'
  | 'envoyerEmoji'
  | 'emojisLus'
  | 'viderEmojis'
  | 'classement'
>;

interface Props {
  api: ApiCopains;
  nouvelles: Nouvelles | null;
  onglet: OngletCopains;
  onOnglet: (o: OngletCopains) => void;
  onFermer: () => void;
  onVisiter: (ami: AmiChoisi) => void;
  onOffrir: (ami: AmiChoisi) => void;
  /** Ouvre un cadeau (le serveur écrit la ferme) ; rend l'erreur, ou null si tout va bien. */
  onOuvrir: (cadeau: CadeauRecu) => Promise<CodeErreur | null>;
  /** Relit la boîte aux lettres (après une demande acceptée, par exemple). */
  onRelever: () => void;
}

const AUCUN_EMOJI: Nouvelles['emojis'] = [];

/**
 * Carte « Copains » (on l'ouvre en touchant la boîte aux lettres) : onglets Amis, Boîte, Top.
 * Mode concentration (l'écran l'ajoute à `menuOuvert`), carte crème calée en haut pour rester
 * au-dessus du clavier. Les messages d'un geste s'affichent en haut de la carte, sous les onglets.
 */
export function Copains({
  api,
  nouvelles,
  onglet,
  onOnglet,
  onFermer,
  onVisiter,
  onOffrir,
  onOuvrir,
  onRelever,
}: Props) {
  const idPanneau = useId();
  const [liste, setListe] = useState<ListeAmis | null>(null);
  const [classement, setClassement] = useState<Classement | null>(null);
  const [message, setMessage] = useState<Message | null>(null);
  const [occupe, setOccupe] = useState(false);
  /**
   * Dessins reçus des derniers jours (AMIS.dessinsGardesHeures), vus ou non : la boîte les
   * garde. Ceux pas encore vus sont bordés et marqués lus dès que l'onglet Boîte les montre
   * (la bordure part à la relève suivante : fermeture de la carte, ou au plus 60 s).
   */
  const emojisVus = nouvelles?.emojis ?? AUCUN_EMOJI;
  const emojisMarques = useRef(new Set<string | number>());

  const dire = (texte: string, erreur = false) => setMessage({ texte, erreur });
  const direErreur = (e: CodeErreur) => dire(texteErreurAmis(e), true);

  const chargerListe = async () => {
    const r = await api.listeAmis();
    if (r.ok) setListe(r.donnees);
    else {
      setListe((l) => l ?? { amis: [], demandesRecues: [], demandesEnvoyees: [] });
      direErreur(r.erreur);
    }
  };

  useEffect(() => {
    void (async () => {
      const r = await api.listeAmis();
      if (r.ok) setListe(r.donnees);
      else {
        setListe({ amis: [], demandesRecues: [], demandesEnvoyees: [] });
        setMessage({ texte: texteErreurAmis(r.erreur), erreur: true });
      }
    })();
  }, [api]);

  useEffect(() => {
    if (onglet !== 'top') return;
    void (async () => {
      const r = await api.classement();
      if (r.ok) setClassement(r.donnees);
      else {
        setClassement({ lignes: [] });
        setMessage({ texte: texteErreurAmis(r.erreur), erreur: true });
      }
    })();
  }, [api, onglet]);

  // Onglet Boîte ouvert : les dessins montrés sont lus (ils ne relèvent plus le drapeau).
  useEffect(() => {
    if (onglet !== 'boite') return;
    const nonLus = emojisVus
      .filter((e) => !e.lu && !emojisMarques.current.has(e.id))
      .map((e) => e.id)
      .slice(0, 100);
    if (nonLus.length === 0) return;
    for (const id of nonLus) emojisMarques.current.add(id);
    void api.emojisLus(nonLus);
  }, [api, onglet, emojisVus]);

  /** Un geste de la carte : une requête à la fois, message en haut, liste relue. */
  const geste = async (
    requete: () => Promise<Reponse<unknown>>,
    reussi: string,
    apres?: () => void,
  ) => {
    if (occupe) return false;
    setOccupe(true);
    const r = await requete();
    setOccupe(false);
    if (!r.ok) {
      direErreur(r.erreur);
      return false;
    }
    dire(reussi);
    apres?.();
    return true;
  };

  const changerOnglet = (o: OngletCopains) => {
    setMessage(null);
    onOnglet(o);
  };

  const nbBoite =
    (nouvelles?.cadeaux.length ?? 0) +
    emojisVus.filter((e) => !e.lu).length +
    (liste?.demandesRecues.length ?? 0);
  const onglets: { id: OngletCopains; texte: string; pastille?: number }[] = [
    { id: 'amis', texte: TA.onglets.amis },
    { id: 'boite', texte: TA.onglets.boite, pastille: nbBoite },
    { id: 'top', texte: TA.onglets.top },
  ];

  let panneau: ReactNode;
  if (onglet === 'amis') {
    panneau = (
      <PanneauAmis
        liste={liste}
        occupe={occupe}
        cadeauDuJourFait={nouvelles?.cadeauDuJourFait ?? false}
        onVisiter={onVisiter}
        onOffrir={(ami) => {
          if (nouvelles?.cadeauDuJourFait) dire(TA.offrir.dejaFait, true);
          else onOffrir(ami);
        }}
        onRetirer={(ami) =>
          geste(
            () => api.retirerAmi(ami.id),
            remplir(TA.amis.retire, { pseudo: ami.pseudo }),
            () => void chargerListe(),
          )
        }
        onEmoji={(ami, e) =>
          void geste(
            () => api.envoyerEmoji(ami.id, e),
            remplir(TA.amis.emojiEnvoye, { pseudo: ami.pseudo }),
          )
        }
      />
    );
  } else if (onglet === 'boite') {
    panneau = (
      <PanneauBoite
        liste={liste}
        cadeaux={nouvelles?.cadeaux ?? []}
        emojis={emojisVus}
        occupe={occupe}
        onVider={() => void geste(() => api.viderEmojis(), TA.boite.videe, onRelever)}
        onRepondre={(d, oui) =>
          void geste(
            () => (oui ? api.accepterAmi(d.id) : api.refuserAmi(d.id)),
            oui ? remplir(TA.boite.demandeAcceptee, { pseudo: d.pseudo }) : TA.boite.demandeRefusee,
            () => {
              void chargerListe();
              onRelever();
            },
          )
        }
        onOuvrir={async (c) => {
          if (occupe) return;
          setOccupe(true);
          const e = await onOuvrir(c);
          setOccupe(false);
          if (e) direErreur(e);
        }}
      />
    );
  } else {
    panneau = <PanneauTop classement={classement} />;
  }

  return (
    <Dialogue
      titre={TA.carte.titre}
      onAnnuler={onFermer}
      fermer={TA.boutons.fermer}
      classe="carte-compte carte-copains"
      classeVoile="voile-haut"
    >
      <div className="compte-onglets" role="tablist" aria-label={TA.carte.titre}>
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
            {o.pastille ? (
              <span className="onglet-pastille" aria-hidden="true">
                {o.pastille}
              </span>
            ) : null}
          </button>
        ))}
      </div>
      <p
        className={
          message ? `copains-message visible${message.erreur ? ' erreur' : ''}` : 'copains-message'
        }
        role="status"
      >
        {message?.texte}
      </p>
      <div
        id={idPanneau}
        role="tabpanel"
        aria-labelledby={`${idPanneau}-${onglet}`}
        className="copains-panneau"
        data-testid={`copains-${onglet}`}
      >
        {panneau}
      </div>
      {onglet === 'amis' && (
        <AjoutAmi
          nbAmis={liste?.amis.length ?? 0}
          occupe={occupe}
          onAjouter={(pseudo) =>
            geste(
              () => api.demanderAmi(pseudo),
              remplir(TA.amis.demandeEnvoyee, { pseudo }),
              () => void chargerListe(),
            )
          }
        />
      )}
    </Dialogue>
  );
}

/* ---------- Onglet Amis ---------- */

interface PanneauAmisProps {
  liste: ListeAmis | null;
  occupe: boolean;
  cadeauDuJourFait: boolean;
  onVisiter: (ami: AmiChoisi) => void;
  onOffrir: (ami: AmiChoisi) => void;
  onRetirer: (ami: Ami) => Promise<boolean>;
  onEmoji: (ami: Ami, e: EmojiAmiId) => void;
}

function PanneauAmis({
  liste,
  occupe,
  cadeauDuJourFait,
  onVisiter,
  onOffrir,
  onRetirer,
  onEmoji,
}: PanneauAmisProps) {
  const [aRetirer, setARetirer] = useState<string | null>(null);
  if (!liste) return <p className="copains-vide">{TA.carte.chargement}</p>;
  return (
    <>
      {liste.amis.length === 0 && <p className="copains-vide">{TA.amis.aucun}</p>}
      <ul className="copains-liste">
        {liste.amis.map((ami) => (
          <li key={ami.id} className="ami">
            <p className="ami-tete">
              <span className="ami-pseudo">{ami.pseudo}</span>
              <span className="ami-infos">
                {remplir(TA.amis.niveau, { n: ami.niveau })} ·{' '}
                {remplir(TA.amis.pages, { n: ami.carnet })}
              </span>
            </p>
            {aRetirer === ami.id ? (
              <div className="ami-confirmer">
                <p className="ami-question">
                  {remplir(TA.amis.retirerQuestion, { pseudo: ami.pseudo })}
                </p>
                <div className="dialogue-boutons">
                  <button
                    type="button"
                    className="bouton dialogue-bouton secondaire"
                    disabled={occupe}
                    onClick={() =>
                      void onRetirer(ami).then((ok) => {
                        if (ok) setARetirer(null);
                      })
                    }
                  >
                    {TA.boutons.oui}
                  </button>
                  <button
                    type="button"
                    className="bouton dialogue-bouton principal"
                    onClick={() => setARetirer(null)}
                  >
                    {TA.boutons.non}
                  </button>
                </div>
              </div>
            ) : (
              <div className="ami-actions">
                <button
                  type="button"
                  className="bouton ami-bouton principal"
                  onClick={() => onVisiter(ami)}
                >
                  {TA.boutons.visiter}
                </button>
                <button
                  type="button"
                  className={cadeauDuJourFait ? 'bouton ami-bouton fait' : 'bouton ami-bouton'}
                  onClick={() => onOffrir(ami)}
                >
                  <IconeAmi id="cadeau" classe="ami-icone" />
                  {TA.boutons.offrir}
                </button>
                <button
                  type="button"
                  className="bouton ami-bouton discret"
                  onClick={() => setARetirer(ami.id)}
                >
                  {TA.boutons.retirer}
                </button>
              </div>
            )}
            <RangeeEmojis
              nom={remplir(TA.amis.emojis, { pseudo: ami.pseudo })}
              desactive={occupe}
              onEnvoyer={(e) => onEmoji(ami, e)}
            />
          </li>
        ))}
      </ul>
      {liste.demandesEnvoyees.map((d) => (
        <p key={d.id} className="copains-attente">
          {remplir(TA.amis.enAttente, { pseudo: d.pseudo })}
        </p>
      ))}
    </>
  );
}

function AjoutAmi({
  nbAmis,
  occupe,
  onAjouter,
}: {
  nbAmis: number;
  occupe: boolean;
  onAjouter: (pseudo: string) => Promise<boolean>;
}) {
  const id = useId();
  const [pseudo, setPseudo] = useState('');
  const envoyer = (e: FormEvent) => {
    e.preventDefault();
    const p = pseudo.trim();
    if (!p || occupe) return;
    void onAjouter(p).then((ok) => {
      if (ok) setPseudo('');
    });
  };
  return (
    <form className="copains-ajout" onSubmit={envoyer} noValidate>
      <label className="champ-label" htmlFor={id}>
        {TA.amis.champ}
        <span className="copains-compteur">{remplir(TA.amis.compteur, { n: nbAmis })}</span>
      </label>
      <div className="copains-ajout-ligne">
        <input
          id={id}
          name="pseudo-copain"
          className="champ-saisie"
          value={pseudo}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          maxLength={COMPTE.pseudo.max}
          onChange={(e) => setPseudo(e.target.value)}
        />
        <button
          type="submit"
          className="bouton dialogue-bouton principal copains-ajouter"
          disabled={occupe || pseudo.trim() === ''}
        >
          {TA.boutons.ajouter}
        </button>
      </div>
    </form>
  );
}

/* ---------- Onglet Boîte ---------- */

interface PanneauBoiteProps {
  liste: ListeAmis | null;
  cadeaux: readonly CadeauRecu[];
  emojis: Nouvelles['emojis'];
  occupe: boolean;
  onRepondre: (d: { id: string; pseudo: string }, oui: boolean) => void;
  onOuvrir: (c: CadeauRecu) => Promise<void>;
  /** « Vider » : les dessins déjà vus partent. */
  onVider: () => void;
}

function PanneauBoite({
  liste,
  cadeaux,
  emojis,
  occupe,
  onRepondre,
  onOuvrir,
  onVider,
}: PanneauBoiteProps) {
  const demandes = liste?.demandesRecues ?? [];
  if (demandes.length === 0 && cadeaux.length === 0 && emojis.length === 0) {
    return <p className="copains-vide">{liste ? TA.boite.vide : TA.carte.chargement}</p>;
  }
  const dejaVus = emojis.some((e) => e.lu);
  return (
    <>
      <ul className="copains-liste boite-liste">
        {demandes.map((d) => (
          <li key={`d-${d.id}`} className="courrier">
            <IconeAmi id="lettre" classe="courrier-icone" />
            <p className="courrier-texte">{remplir(TA.boite.demande, { pseudo: d.pseudo })}</p>
            <div className="courrier-boutons">
              <button
                type="button"
                className="bouton ami-bouton principal"
                disabled={occupe}
                onClick={() => onRepondre(d, true)}
              >
                {TA.boutons.oui}
              </button>
              <button
                type="button"
                className="bouton ami-bouton"
                disabled={occupe}
                onClick={() => onRepondre(d, false)}
              >
                {TA.boutons.non}
              </button>
            </div>
          </li>
        ))}
        {cadeaux.map((c) => (
          <li key={`c-${c.id}`} className="courrier courrier-cadeau">
            <IconeAmi id="cadeau" classe="courrier-icone" />
            <p className="courrier-texte">
              {c.cadeau.type === 'cochon'
                ? remplir(TA.boite.cadeau, { pseudo: c.dePseudo, nom: c.cadeau.cochon.nom })
                : remplir(TA.boite.cadeauChampignon, { pseudo: c.dePseudo })}
            </p>
            <div className="courrier-boutons">
              <button
                type="button"
                className="bouton ami-bouton principal"
                disabled={occupe}
                onClick={() => void onOuvrir(c)}
              >
                {TA.boutons.ouvrir}
              </button>
            </div>
          </li>
        ))}
        {emojis.map((e) => (
          <li
            key={`e-${e.id}`}
            className={
              e.lu ? 'courrier courrier-emoji' : 'courrier courrier-emoji courrier-nouveau'
            }
            aria-label={remplir(TA.boite.emojiAccessible, {
              pseudo: e.dePseudo,
              nom: TA.emojis[e.emoji],
            })}
          >
            <p className="courrier-texte" aria-hidden="true">
              {remplir(TA.boite.emoji, { pseudo: e.dePseudo })}
            </p>
            <IconeAmi id={e.emoji} classe="courrier-dessin" />
          </li>
        ))}
      </ul>
      {dejaVus && (
        <button
          type="button"
          className="bouton ami-bouton boite-vider"
          disabled={occupe}
          onClick={onVider}
        >
          {TA.boutons.vider}
        </button>
      )}
    </>
  );
}

/* ---------- Onglet Top ---------- */

function PanneauTop({ classement }: { classement: Classement | null }) {
  const [tri, setTri] = useState<'niveau' | 'carnet'>('niveau');
  if (!classement) return <p className="copains-vide">{TA.carte.chargement}</p>;
  const lignes = trierClassement(classement.lignes, tri);
  return (
    <>
      <div className="top-tris" role="group" aria-label={TA.classement.titre}>
        {(['niveau', 'carnet'] as const).map((t) => (
          <button
            key={t}
            type="button"
            className="bouton compte-onglet top-tri"
            aria-pressed={tri === t}
            onClick={() => setTri(t)}
          >
            {TA.tris[t]}
          </button>
        ))}
      </div>
      {lignes.length <= 1 && <p className="copains-vide">{TA.classement.seul}</p>}
      <ol className="top-liste" aria-label={TA.classement.titre}>
        {lignes.map((l, i) => (
          <li key={`${l.pseudo}-${i}`} className={l.moi ? 'top-ligne moi' : 'top-ligne'}>
            <span className="top-rang">{remplir(TA.classement.rang, { n: i + 1 })}</span>
            <span className="top-pseudo">
              {l.pseudo}
              {l.moi && <span className="top-moi">{TA.classement.moi}</span>}
            </span>
            <span className={tri === 'niveau' ? 'top-valeur fort' : 'top-valeur'}>
              {remplir(TA.classement.niveau, { n: l.niveau })}
            </span>
            <span className={tri === 'carnet' ? 'top-valeur fort' : 'top-valeur'}>
              {remplir(TA.classement.pages, { n: l.carnet })}
            </span>
          </li>
        ))}
      </ol>
    </>
  );
}
