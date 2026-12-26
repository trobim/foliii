import { useCallback, useEffect, useRef, useState } from 'react';
import { GENRES_NOTIFICATIONS, NOTIFICATIONS, type GenreNotification } from '@foliii/content';
import { langue } from '@foliii/langues';
import { abonner, desabonner, notificationsPossibles } from '@foliii/navigateur';
import { AbonnementSchema } from '@foliii/protocol';
import type { Api } from '../api';
import type { Stockage } from '../sauvegarde';

export type ApiNotifications = Pick<
  Api,
  'cleNotifications' | 'inscrireAppareil' | 'oublierAppareil'
>;

/** Ce que cet appareil retient : qui les reçoit, ses choix, et à qui on a déjà proposé. */
export const CLE_NOTIFICATIONS = 'foliii.notifications.v1';
interface Note {
  /** Le joueur prévenu ici ; null : éteint. */
  pour: string | null;
  choix: GenreNotification[];
  proposeA: string[];
}
/** `bloque` : refusé à l'appareil, ou question fermée ; `rate` : le serveur ou le réseau. */
type Allumage = 'allume' | 'bloque' | 'rate';
/** Se déconnecter n'attend pas plus longtemps un serveur qui ne répond pas. */
const DEPART_MS = 2000;

function lire(stockage: Stockage): Note {
  try {
    const lu = JSON.parse(stockage.getItem(CLE_NOTIFICATIONS) ?? '{}') as Partial<Note>;
    return {
      pour: typeof lu.pour === 'string' ? lu.pour : null,
      choix: Array.isArray(lu.choix)
        ? GENRES_NOTIFICATIONS.filter((g) => lu.choix!.includes(g))
        : [...NOTIFICATIONS.auDepart],
      proposeA: Array.isArray(lu.proposeA) ? lu.proposeA : [],
    };
  } catch {
    return { pour: null, choix: [...NOTIFICATIONS.auDepart], proposeA: [] };
  }
}

export type EtatNotifications = ReturnType<typeof useNotifications>;

/** Les notifications de cet appareil pour le joueur connecté. */
export function useNotifications(
  api: ApiNotifications,
  stockage: Stockage,
  joueurId: string | null,
) {
  const [possible] = useState(notificationsPossibles);
  const [note, setNote] = useState(() => lire(stockage));
  const [bloquees, setBloquees] = useState(() => possible && Notification.permission === 'denied');
  const [occupe, setOccupe] = useState(false);
  const [rate, setRate] = useState(false);

  const noter = useCallback(
    (change: Partial<Note>) => {
      const neuve = { ...lire(stockage), ...change };
      setNote(neuve);
      try {
        stockage.setItem(CLE_NOTIFICATIONS, JSON.stringify(neuve));
      } catch {
        // Stockage refusé : on redemandera à la prochaine visite.
      }
    },
    [stockage],
  );

  /** Éteint pendant qu'une inscription était en route : elle se défait en arrivant. */
  const eteint = useRef(false);

  /** Dit au serveur où écrire, avec quels choix. */
  const inscrire = useCallback(
    async (choix: GenreNotification[]): Promise<boolean> => {
      try {
        const cle = await api.cleNotifications();
        if (!cle.ok) return false;
        const abonnement = AbonnementSchema.parse(await abonner(cle.donnees.cle));
        const fuseau = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Zurich';
        const r = await api.inscrireAppareil({ abonnement, choix, langue: langue(), fuseau });
        if (!eteint.current) return r.ok;
        await desabonner();
        return false;
      } catch {
        return false;
      }
    },
    [api],
  );

  // À chaque ouverture : la langue, le fuseau ou l'adresse de l'appareil ont pu changer. Et un
  // appareil resté au joueur d'avant (session finie) se tait.
  useEffect(() => {
    if (!possible || joueurId === null) return;
    const { pour, choix } = lire(stockage);
    if (pour === null) return;
    if (pour === joueurId && Notification.permission === 'granted') void inscrire(choix);
    else
      void desabonner().then(
        () => noter({ pour: null }),
        () => undefined,
      );
  }, [possible, joueurId, stockage, inscrire, noter]);

  // Débloquées dans les réglages de l'appareil, puis retour ici.
  useEffect(() => {
    if (!possible) return;
    const relire = () => setBloquees(Notification.permission === 'denied');
    document.addEventListener('visibilitychange', relire);
    return () => document.removeEventListener('visibilitychange', relire);
  }, [possible]);

  /** À appeler directement dans le geste du joueur. */
  const allumer = async (): Promise<Allumage> => {
    if (joueurId === null) return 'rate';
    // Safari ne pose la question que dans le geste : avant tout le reste.
    const reponse = Notification.requestPermission();
    eteint.current = false;
    setOccupe(true);
    setRate(false);
    try {
      const permis = await reponse;
      setBloquees(permis === 'denied');
      if (permis !== 'granted') return 'bloque';
      const ok = await inscrire(note.choix);
      if (ok) noter({ pour: joueurId });
      else setRate(true);
      return ok ? 'allume' : 'rate';
    } finally {
      setOccupe(false);
    }
  };

  const eteindre = useCallback(async (): Promise<void> => {
    eteint.current = true;
    noter({ pour: null });
    try {
      // L'appareil se tait d'abord : sans réseau, le serveur l'apprendra à son prochain envoi.
      const adresse = await desabonner();
      if (adresse) await api.oublierAppareil(adresse);
    } catch {
      // Rien à éteindre.
    }
  }, [api, noter]);

  const choisir = async (choix: GenreNotification[]): Promise<void> => {
    const avant = note.choix;
    noter({ choix });
    setOccupe(true);
    setRate(false);
    const ok = await inscrire(choix);
    if (!ok) {
      noter({ choix: avant });
      setRate(true);
    }
    setOccupe(false);
  };

  const allumees = possible && joueurId !== null && note.pour === joueurId && !bloquees;
  return {
    possible,
    allumees,
    bloquees,
    occupe,
    rate,
    choix: note.choix,
    aProposer:
      possible && joueurId !== null && !bloquees && !allumees && !note.proposeA.includes(joueurId),
    dejaPropose: () => {
      if (joueurId !== null) noter({ proposeA: [...new Set([...note.proposeA, joueurId])] });
    },
    allumer,
    eteindre,
    choisir,
    /** Avant de se déconnecter : l'appareil peut servir à quelqu'un d'autre. */
    quitter: async (): Promise<void> => {
      // Même si rien n'est allumé : un « Oui » est peut-être encore en route.
      eteint.current = true;
      if (note.pour === null) return;
      await Promise.race([eteindre(), new Promise((fini) => setTimeout(fini, DEPART_MS))]);
    },
  };
}
