import type { JeuId } from '@foliii/content';
import iconeCannon from '../images/jeu-cannon-icone.webp';
import iconeFarm from '../images/jeu-farm-icone.webp';
import iconeGuard from '../images/jeu-guard-icone.webp';
import iconeMachine from '../images/jeu-machine-icone.webp';
import iconeMetal from '../images/jeu-metal-icone.webp';
import iconePop from '../images/jeu-pop-icone.webp';
import iconeSteam from '../images/jeu-steam-icone.webp';
import iconeTricycle from '../images/jeu-tricycle-icone.webp';

const ICONES: Readonly<Record<JeuId, string>> = {
  farm: iconeFarm,
  metal: iconeMetal,
  pop: iconePop,
  guard: iconeGuard,
  tricycle: iconeTricycle,
  machine: iconeMachine,
  steam: iconeSteam,
  cannon: iconeCannon,
};

/** La petite image ronde d'un jeu (champions, avis). Son nom est écrit ou dit à côté. */
export function IconeJeu({ jeu, classe, nom = '' }: { jeu: JeuId; classe: string; nom?: string }) {
  return <img className={classe} src={ICONES[jeu]} alt={nom} />;
}
