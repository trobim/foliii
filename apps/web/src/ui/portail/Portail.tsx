import { useEffect, useMemo, useReducer, useState } from 'react';
import { compteEnPause, lireFermes } from '@foliii/navigateur/acces';
import { creerFerme } from '@foliii/game-core';
import { essaiSansCompte, lireDernierJoueur } from '../compte';
import { ecrireFermeForcee, lireFerme, type Stockage } from '../sauvegarde';
import { apres } from '../depart';
import { creerSynchro } from '../useSynchro';
import { BienvenueGroupe } from './Amis';
import { CreeParParent } from './CreeParParent';
import { noterBienvenue, noterCreation, lireCreation } from './bienvenue';
import { ChoixJeu } from './ChoixJeu';
import { Connexion } from './Connexion';
import { Installer, InvitationPourUnAutre } from './Installer';
import { appareilAEquiper, type Appareil } from './installer';
import type { CreerCompteReponse } from '@foliii/protocol';
import { codeInvite, oublierInvitation } from './invitation';

const maintenant = () => Date.now();

/**
 * Page des jeux Foliii (demande de Fabio, 25 décembre 2026) : on entre dans son compte (ou on le
 * crée), puis on choisit son jeu. Elle ne fait tourner aucune ferme : elle note le compte sur
 * l'appareil avec les mêmes règles que le jeu (synchro.ts), et la ferme se rattache à son
 * ouverture.
 */
export function Portail({ stockage }: { stockage: Stockage }) {
  const [, rafraichir] = useReducer((n: number) => n + 1, 0);
  const [api, synchro] = useMemo(
    () =>
      creerSynchro(
        stockage,
        () => lireFerme(stockage) ?? creerFerme(maintenant()),
        (ferme) => ecrireFermeForcee(stockage, ferme),
        rafraichir,
      ),
    [stockage],
  );
  const [essai] = useState(() => essaiSansCompte(stockage));
  // Retour du navigateur depuis un jeu : la page revient telle quelle, le compte a pu changer.
  useEffect(() => {
    window.addEventListener('pageshow', rafraichir);
    return () => window.removeEventListener('pageshow', rafraichir);
  }, []);
  const [invitation, setInvitation] = useState(() => codeInvite(location.hash));
  /** Un invité vient de créer son compte sur cet appareil. */
  const [aEquiper, setAEquiper] = useState<Appareil | null>(null);
  /** Arrivé avec le lien d'un groupe : ses amis l'attendent. */
  const [groupe, setGroupe] = useState<CreerCompteReponse['groupe']>();
  /** Un joueur connecté a ouvert le lien, et sait maintenant comment s'en servir. */
  const [prevenu, setPrevenu] = useState(false);
  /** Le compte vient d'être créé : est-ce un parent ? Recharger la page repose la question. */
  const [questionParent, setQuestionParent] = useState(lireCreation);
  const [codeParents, setCodeParents] = useState<string | null>(null);
  const { joueur } = synchro;
  const demanderParent = joueur !== null && !joueur.admin && questionParent === joueur.id;

  if (joueur === null && !essai) {
    return (
      <Connexion
        api={api}
        fermeLocale={() => synchro.fermePourNouveauCompte()}
        sessionFinie={lireDernierJoueur(stockage) !== null}
        invitation={invitation}
        onSansInvitation={() => {
          oublierInvitation();
          setInvitation(null);
        }}
        onCree={(r) => {
          if (invitation !== null) {
            oublierInvitation();
            setInvitation(null);
            setAEquiper(appareilAEquiper());
          }
          setGroupe(r.groupe);
          noterBienvenue('creation');
          noterCreation(r.joueur.id);
          setQuestionParent(r.joueur.id);
          synchro.compteCree(r.session, r.joueur, r.ferme, r.revision);
        }}
        onEntre={(r) => {
          noterBienvenue('entree');
          synchro.noterEntree(r.session, r.joueur);
        }}
      />
    );
  }
  return (
    <>
      <ChoixJeu
        joueur={joueur}
        api={api}
        stockage={stockage}
        onProfil={(profil, avant) => synchro.noterProfil(profil, avant)}
        proposer={(invitation === null || prevenu) && !groupe && !demanderParent}
        codeParents={joueur !== null && codeParents === joueur.id}
        onDeconnecter={() => {
          // Noté par la page des jeux : vaut aussi depuis le menu, déjà ouvert quand la pause arrive.
          if (joueur && compteEnPause(lireFermes(stockage, joueur.id))) {
            void synchro.sortirEnPause();
            return;
          }
          // La ferme reste dans le compte, l'appareil repart à neuf. Une action qui attend encore
          // (ferme quittée sans réseau) part d'abord ; sinon elle reste en copie de secours.
          void apres(synchro.finir(), () => {
            // Session expirée pendant l'envoi : déjà déconnecté, et la ferme attend le retour du
            // joueur sur l'appareil. La vider perdrait ce qui n'est pas parti.
            if (synchro.joueur !== null) void synchro.sortir({ viderAppareil: true });
          });
        }}
      />
      {demanderParent && (
        <CreeParParent
          api={api}
          joueur={joueur}
          onFini={(code) => {
            if (code) setCodeParents(joueur.id);
            noterCreation(null);
            setQuestionParent(null);
          }}
        />
      )}
      {invitation !== null && joueur && !prevenu && (
        <InvitationPourUnAutre pseudo={joueur.pseudo} onFermer={() => setPrevenu(true)} />
      )}
      {groupe && joueur && !demanderParent && (
        <BienvenueGroupe groupe={groupe} onFermer={() => setGroupe(undefined)} />
      )}
      {aEquiper && joueur && !groupe && !demanderParent && (
        <Installer appareil={aEquiper} pseudo={joueur.pseudo} onFermer={() => setAEquiper(null)} />
      )}
    </>
  );
}
