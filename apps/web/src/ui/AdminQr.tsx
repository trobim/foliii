import { useMemo } from 'react';
import { encode } from 'uqr';

/** Bord blanc autour des carrés, en carrés : sans lui, un téléphone ne lit pas le code. */
const BORD = 4;

/** Un code à scanner. Un seul tracé, sans style en ligne : la règle de sécurité du site l'interdit. */
export function CodeQr({ texte, nom }: { texte: string; nom: string }) {
  const { cote, trace } = useMemo(() => {
    const { data, size } = encode(texte, { ecc: 'M', border: 0 });
    const carres = data.flatMap((ligne, y) =>
      ligne.flatMap((plein, x) => (plein ? `M${x + BORD} ${y + BORD}h1v1h-1z` : [])),
    );
    return { cote: size + 2 * BORD, trace: carres.join('') };
  }, [texte]);
  return (
    <svg
      className="admin-qr"
      viewBox={`0 0 ${cote} ${cote}`}
      role="img"
      aria-label={nom}
      shapeRendering="crispEdges"
    >
      <path d={trace} fill="currentColor" />
    </svg>
  );
}
