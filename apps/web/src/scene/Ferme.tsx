import type { Heros } from '@foliii/content';
import { Prairie } from './Prairie';

/**
 * Ancienne scène de la Phase 0, gardée pour l'App actuelle : elle délègue à la Prairie.
 * L'interface la remplacera par `<Prairie>` branchée sur l'état de la ferme.
 */
export function Ferme({ heros }: { heros: readonly Heros[] }) {
  return (
    <Prairie
      cochons={heros.map((h) => ({ heros: h, humeur: 'content' }))}
      sale={false}
      selectionId={null}
      onSelection={() => {}}
    />
  );
}
