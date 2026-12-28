import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type JSX,
  type Ref,
} from 'react';
import {
  ACHATS,
  NOUVEAUTE_FERME,
  TEXTES_AMIS,
  TEXTES_CULTURES,
  TEXTES_NOUVEAUTES,
  nouveauDe,
  type AchatId,
} from '@foliii/content';
import { Fenetre, Nouveautes, pageNouveautes } from '@foliii/navigateur';
import { lireCompte } from '@foliii/navigateur/compte';
import { Defis, type PartieDefi } from '@foliii/navigateur/defis';
import '@foliii/navigateur/defis.css';
import { NIVEAUX_GARDES_MAX, type Avatar, type CourseFerme } from '@foliii/protocol';
import { CourseDefi, type CoureurFerme } from '../minigames/course/CourseDefi';
import { IMAGES_ALLURES } from './allures';
import type { Api } from './api';
import type { Stockage } from './sauvegarde';
import './defisFerme.css';

/** Le temps de voir la ferme avant « Du nouveau ! » (après les autocollants). */
const ATTENTE_NOUVEAUTE_MS = 2500;
/** La ferme n'a ni menu ni pause dans cette fenêtre : seulement la croix et la flèche. */
const MOTS = {
  fermer: TEXTES_AMIS.boutons.fermer,
  retour: TEXTES_AMIS.boutons.retour,
  menu: '',
  reprendre: '',
  rejouer: '',
  carte: '',
  changer: '',
  musique: '',
  son: '',
};

/** Les trois images de « Du nouveau ! » : la plus belle allure de chaque objet. */
const NOUVEAUTES: readonly { id: AchatId; titre: string }[] = [
  { id: 'gardeManger5', titre: TEXTES_CULTURES.gardeManger.titre },
  { id: 'abreuvoir5', titre: ACHATS.find((a) => a.id === 'abreuvoir')!.nom },
  { id: 'mangeoire5', titre: ACHATS.find((a) => a.id === 'mangeoire')!.nom },
];

export interface OuvrirDefis {
  ouvrir: () => void;
}

interface Props {
  ref: Ref<OuvrirDefis>;
  api: Pick<Api, 'appelerDefis'>;
  joueurId: string;
  avatar: Avatar;
  stockage: Stockage;
  cochons: readonly CoureurFerme[];
  mouvementReduit: boolean;
  /** Rien d'ouvert, rien en cours : « Du nouveau ! » peut se montrer. */
  calme: boolean;
  /** Il découvre encore la ferme : pas de « Du nouveau ! ». */
  debutant: boolean;
  /** Le temps de jeu des parents est fini, et l'enfant le voit. */
  fini: () => boolean;
  /** Une fenêtre ou une course couvre la ferme. */
  onActif: (actif: boolean) => void;
  /** Combien de défis attendent le joueur. */
  onAttendent: (n: number) => void;
  /** « Essayer » de « Du nouveau ! » : ouvrir ce qui vient d'arriver. */
  onEssayer: () => void;
}

/**
 * Les défis entre amis à la ferme : la course de cochons d'Inde (docs/decisions/0020). Les fenêtres
 * sont celles de tous les jeux (`Defis`), habillées comme la ferme ; la course est en React. Toujours
 * montée pour un joueur connecté : elle compte ce qui l'attend.
 */
export function DefisFerme({
  ref,
  api,
  joueurId,
  avatar,
  stockage,
  cochons,
  mouvementReduit,
  calme,
  debutant,
  fini,
  onActif,
  onAttendent,
  onEssayer,
}: Props): JSX.Element {
  const place = useRef<HTMLDivElement>(null);
  const outils = useRef<{ fenetre: Fenetre; defis: Defis<'farm'> } | null>(null);
  const [partie, setPartie] = useState<PartieDefi<'farm'> | null>(null);
  const [but, setBut] = useState('');
  /** Chaque course repart de zéro, même contre le même ami sur la même piste. */
  const [numero, setNumero] = useState(0);
  /** Décidé en arrivant : qui rejoue le tutoriel connaît déjà la ferme. */
  const [decouvre] = useState(debutant);
  const [ouverte, setOuverte] = useState(false);
  const [coureur, setCoureur] = useState<string | null>(null);

  const props = useRef({ api, fini, onActif, onAttendent, onEssayer });
  useLayoutEffect(() => {
    props.current = { api, fini, onActif, onAttendent, onEssayer };
  });

  useEffect(() => {
    const dialog = document.createElement('dialog');
    place.current!.append(dialog);
    const fenetre: Fenetre = new Fenetre(dialog, {
      mots: MOTS,
      figer: setOuverte,
      tout: () => ferme(),
    });
    const ferme = () => {
      fenetre.fermer();
      setPartie(null);
    };
    const defis: Defis<'farm'> = new Defis(
      'farm',
      stockage,
      fetch,
      {
        fenetre: dialog,
        ouvrir: (html, boutons, quitter, croix = false) =>
          fenetre.ouvrir(html, boutons, quitter ?? ferme, { croix, retour: croix && !!quitter }),
        jouer(p) {
          if (props.current.fini()) {
            ferme();
            return;
          }
          setPartie(p);
          setBut(defis.but(p).texte);
          setNumero((n) => n + 1);
          fenetre.fermer();
        },
        niveau: () => 1 + Math.floor(Math.random() * NIVEAUX_GARDES_MAX),
        carte: ferme,
        attendent: (n) => props.current.onAttendent(n),
      },
      {
        joueurId,
        // Un autre onglet a changé de joueur : rien ne part au nom de celui-là.
        appel: async (methode, quoi, corps) =>
          lireCompte(stockage)?.joueurId === joueurId
            ? props.current.api.appelerDefis(methode, quoi, corps)
            : null,
      },
    );
    outils.current = { fenetre, defis };
    const arreter = defis.veiller();
    return () => {
      arreter();
      dialog.remove();
      outils.current = null;
      setOuverte(false);
      setPartie(null);
      props.current.onAttendent(0);
    };
  }, [joueurId, stockage]);

  const ouvrir = useCallback(() => {
    if (!props.current.fini()) outils.current?.defis.voir();
  }, []);
  useImperativeHandle(ref, () => ({ ouvrir }), [ouvrir]);

  const actif = ouverte || partie !== null;
  useLayoutEffect(() => {
    onActif(actif);
    return () => onActif(false);
  }, [actif, onActif]);

  // « Du nouveau ! », une seule fois, à qui connaît déjà la ferme.
  useEffect(() => {
    const nouveautes = new Nouveautes(stockage, 'farm', nouveauDe('farm'));
    if (decouvre) {
      nouveautes.noter();
      return;
    }
    if (!calme || !nouveautes.aMontrer(true)) return;
    const id = window.setInterval(() => {
      const o = outils.current;
      // Une autre fenêtre du site (un autocollant gagné) passe d'abord.
      if (!o || document.querySelector('dialog[open]')) return;
      window.clearInterval(id);
      nouveautes.noter();
      o.fenetre.ouvrir(
        pageNouveautes(
          TEXTES_NOUVEAUTES.titre,
          NOUVEAUTES.map(({ id, titre }) => ({
            image: `<img src="${IMAGES_ALLURES[id]}" alt="" />`,
            titre,
          })),
          NOUVEAUTE_FERME.texte,
        ),
        [
          {
            mot: TEXTES_NOUVEAUTES.essayer,
            icone: 'jouer',
            gros: true,
            fait: () => {
              o.fenetre.fermer();
              props.current.onEssayer();
            },
          },
        ],
        o.fenetre.fermer,
        { croix: true },
      );
    }, ATTENTE_NOUVEAUTE_MS);
    return () => window.clearInterval(id);
  }, [stockage, calme, decouvre]);

  const arrivee = useCallback(
    (course: CourseFerme) => {
      if (partie) outils.current?.defis.finir(partie, course);
    },
    [partie],
  );

  return (
    <>
      {partie && (
        <CourseDefi
          key={numero}
          niveau={partie.niveau}
          ami={partie.ami}
          contre={partie.contre?.trace ?? null}
          but={but}
          moi={avatar}
          cochons={cochons}
          dernier={coureur}
          onCoureur={setCoureur}
          onArrivee={arrivee}
          onQuitter={() => setPartie(null)}
          mouvementReduit={mouvementReduit}
        />
      )}
      <div ref={place} className="defis-ferme" />
    </>
  );
}
