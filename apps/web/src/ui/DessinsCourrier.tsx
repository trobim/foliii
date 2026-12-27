/**
 * Dessins du Courrier (rendus COUR-A) : avatar en tête de cochon d'Inde en feutrine, enveloppe à
 * cachet de cire, trophée. Même style dodu que `Illustrations.tsx`, tous décoratifs (le nom est
 * porté par le bouton ou la ligne).
 */

const T = { stroke: '#6b4a2f', strokeWidth: 1.8, strokeLinejoin: 'round' as const };

/** Cachet de cire festonné (rose pour un cadeau, rouge à cœur pour une demande d'ami). */
function Cachet({ genre }: { genre: 'cadeau' | 'demande' }) {
  const fond = genre === 'cadeau' ? '#f29bb5' : '#d35b45';
  const bord = genre === 'cadeau' ? '#d9738f' : '#a8423a';
  const bosses = Array.from({ length: 10 }, (_, i) => (i * Math.PI * 2) / 10);
  return (
    <g>
      {bosses.map((a) => (
        <circle
          key={a}
          cx={48 + Math.cos(a) * 11}
          cy={36 + Math.sin(a) * 11}
          r="4.2"
          fill={fond}
          stroke={bord}
          strokeWidth="1.4"
        />
      ))}
      <circle cx="48" cy="36" r="12" fill={fond} />
      <circle cx="48" cy="36" r="8" fill="none" stroke={bord} strokeWidth="1.6" />
      {genre === 'demande' ? (
        <path
          d="M48 41c-3.5-2.4-5.5-4.2-5.5-6.3a2.6 2.6 0 0 1 5.5-1.1 2.6 2.6 0 0 1 5.5 1.1c0 2.1-2 3.9-5.5 6.3z"
          fill="#ffd6dc"
        />
      ) : (
        <circle cx="48" cy="36" r="4" fill="#ffd6e2" />
      )}
    </g>
  );
}

/** Enveloppe crème au rabat dessiné et cachet de couleur. */
export function Enveloppe({ genre, classe }: { genre: 'cadeau' | 'demande'; classe?: string }) {
  return (
    <svg
      className={classe ? `enveloppe ${classe}` : 'enveloppe'}
      viewBox="0 0 96 68"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="4" y="6" width="88" height="56" rx="7" fill="#fffaf0" {...T} />
      <path d="M6 58l32-24M90 58L58 34" fill="none" stroke="#b9946c" strokeWidth="1.6" />
      <path
        d="M6 9l42 30 42-30"
        fill="none"
        stroke="#8a6a4c"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M8 58h80" stroke="#efe2cc" strokeWidth="3" strokeLinecap="round" />
      <Cachet genre={genre} />
    </svg>
  );
}

/** Bulle écrite et son crayon : « Ton avis », sur la page des jeux. */
export function BulleAvis({ classe }: { classe?: string }) {
  return (
    <svg
      className={classe ? `illustration ${classe}` : 'illustration'}
      viewBox="0 0 48 48"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M10 6h26a6 6 0 0 1 6 6v17a6 6 0 0 1-6 6H20l-9 8v-8h-1a6 6 0 0 1-6-6V12a6 6 0 0 1 6-6z"
        fill="#8fcbe6"
        {...T}
      />
      <path
        d="M12 15h20M12 22h11"
        fill="none"
        stroke="#fffdf6"
        strokeWidth="3.6"
        strokeLinecap="round"
      />
      <g transform="translate(23 40) rotate(-45)">
        <path d="M0 0l7-4.5v9z" fill="#ffe3b8" {...T} />
        <path d="M0 0l2.8-1.8v3.6z" fill="#4a3b2c" />
        <rect x="7" y="-4.5" width="15" height="9" fill="#f6c445" {...T} />
        <rect x="22" y="-4.5" width="6" height="9" rx="2.5" fill="#e8728f" {...T} />
      </g>
    </svg>
  );
}

/** Trophée doré à l'étoile (bouton et titre du classement). */
export function Trophee({ classe }: { classe?: string }) {
  return (
    <svg
      className={classe ? `illustration ${classe}` : 'illustration'}
      viewBox="0 0 48 48"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M13 11H6c0 8 3 13 9 14M35 11h7c0 8-3 13-9 14" fill="none" {...T} strokeWidth={2.6} />
      <path d="M12 7h24v8c0 9-5 15-12 15S12 24 12 15z" fill="#f6c445" {...T} />
      <path d="M14 21c2 5 6 8 10 8s8-3 10-8c-1 7-5 10-10 10s-9-3-10-10z" fill="#e0a526" />
      <rect x="21" y="29" width="6" height="6" fill="#e0a526" {...T} />
      <rect x="14" y="35" width="20" height="7" rx="3" fill="#b27a45" {...T} />
      <path
        d="M24 11l1.8 3.6 4 .6-2.9 2.8.7 4L24 20.1 20.4 22l.7-4-2.9-2.8 4-.6z"
        fill="#fff4cf"
        stroke="#c98a1e"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      <path d="M15 10v5" stroke="#fff4cf" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

/** Deux amis côte à côte : le bouton « Amis » de la page des jeux. */
export function DeuxAmis({ classe }: { classe?: string }) {
  return (
    <svg
      className={classe ? `illustration ${classe}` : 'illustration'}
      viewBox="0 0 48 48"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M22 40c0-8 5-12.5 11-12.5S44 32 44 40z" fill="#f2a65a" {...T} />
      <circle cx="33" cy="18.5" r="7" fill="#ffe0b8" {...T} />
      <path d="M4 42c0-9 5.5-14 12.5-14S29 33 29 42z" fill="#8cc152" {...T} />
      <circle cx="16.5" cy="17.5" r="8.5" fill="#fff1dc" {...T} />
    </svg>
  );
}
