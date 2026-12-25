import { useId } from 'react';
import { apparenceAvatar, type FormeTache } from './avatar';

/**
 * Dessins du Courrier (rendus COUR-A) : avatar en tête de cochon d'Inde en feutrine, enveloppe à
 * cachet de cire, trophée. Même style dodu que `Illustrations.tsx`, tous décoratifs (le nom est
 * porté par le bouton ou la ligne).
 */

const T = { stroke: '#6b4a2f', strokeWidth: 1.8, strokeLinejoin: 'round' as const };

/** La tache, découpée par la forme de la tête. */
function Tache({ forme, couleur, clip }: { forme: FormeTache; couleur: string; clip: string }) {
  const p = { fill: couleur, clipPath: `url(#${clip})` };
  switch (forme) {
    case 'aucune':
      return null;
    case 'liste':
      return <path d="M28 14c-2 8-5 12-5 22 0 8 4 12 9 12s9-4 9-12c0-10-3-14-5-22z" {...p} />;
    case 'oeilGauche':
      return <ellipse cx="20" cy="31" rx="11" ry="12" {...p} />;
    case 'oeilDroit':
      return <ellipse cx="44" cy="31" rx="11" ry="12" {...p} />;
    case 'calotte':
      return <ellipse cx="32" cy="14" rx="22" ry="11" {...p} />;
  }
}

/**
 * Tête de cochon d'Inde en feutrine (avatar d'un joueur) : pelage, tache et forme de la tache
 * tirés de `cle` (son id), toujours les mêmes pour le même joueur.
 */
export function AvatarCochon({ cle, classe }: { cle: string; classe?: string }) {
  const id = useId().replace(/:/g, '');
  const clip = `tete-${id}`;
  const { pelage, tache, forme } = apparenceAvatar(cle);
  return (
    <svg
      className={classe ? `avatar-cochon ${classe}` : 'avatar-cochon'}
      viewBox="0 0 64 64"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <clipPath id={clip}>
          <ellipse cx="32" cy="35" rx="25" ry="19" />
        </clipPath>
      </defs>
      {/* Oreilles en pétale. */}
      <ellipse
        cx="12"
        cy="24"
        rx="7"
        ry="4.6"
        transform="rotate(-35 12 24)"
        fill={pelage.ombre}
        {...T}
      />
      <ellipse
        cx="52"
        cy="24"
        rx="7"
        ry="4.6"
        transform="rotate(35 52 24)"
        fill={pelage.ombre}
        {...T}
      />
      <ellipse
        cx="12.5"
        cy="24.5"
        rx="4"
        ry="2.4"
        transform="rotate(-35 12.5 24.5)"
        fill="#f2a0a8"
      />
      <ellipse
        cx="51.5"
        cy="24.5"
        rx="4"
        ry="2.4"
        transform="rotate(35 51.5 24.5)"
        fill="#f2a0a8"
      />
      {/* Tête ronde, tache, ombre du bas. */}
      <ellipse cx="32" cy="35" rx="25" ry="19" fill={pelage.fond} />
      <Tache forme={forme} couleur={tache} clip={clip} />
      <path d="M8 41a25 19 0 0 0 48 0 25 19 0 0 1-48 0z" fill={pelage.ombre} opacity=".8" />
      <ellipse cx="32" cy="35" rx="25" ry="19" fill="none" {...T} />
      {/* Yeux brillants, joues, nez, bouche. */}
      <circle cx="22" cy="32" r="3.6" fill="#2e241b" stroke="#fffaf0" strokeWidth="1.2" />
      <circle cx="42" cy="32" r="3.6" fill="#2e241b" stroke="#fffaf0" strokeWidth="1.2" />
      <circle cx="23.2" cy="30.8" r="1.2" fill="#fffaf0" />
      <circle cx="43.2" cy="30.8" r="1.2" fill="#fffaf0" />
      <ellipse cx="16" cy="40" rx="3.4" ry="2.2" fill="#f2899a" opacity=".55" />
      <ellipse cx="48" cy="40" rx="3.4" ry="2.2" fill="#f2899a" opacity=".55" />
      <ellipse cx="32" cy="38.5" rx="3" ry="2.1" fill="#d9607a" />
      <path
        d="M32 40.5v2M28.5 43.5q3.5 2.4 7 0"
        fill="none"
        stroke="#6b4a2f"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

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
