/**
 * Dessins des mini-défis, dans le style « jouet en feutrine » (skill style-foliii) : formes
 * dodues, contour brun chaud (jamais noir), ombre plus soutenue en bas, reflet clair en haut.
 * Tous décoratifs : le nom est porté par l'élément qui les contient.
 */
import { useId } from 'react';
import { MINI_DEFIS } from '@foliii/content';

const T = { stroke: '#6b4a2f', strokeWidth: 2.4, strokeLinejoin: 'round' as const };

/* Intérieur du biberon (en unités du viewBox) : le lait monte de BAS vers HAUT. */
const BAS = 186;
const HAUT = 66;
export const yNiveau = (niveau: number) => BAS - Math.min(1, Math.max(0, niveau)) * (BAS - HAUT);

interface PropsBiberon {
  /** 0 à 1. En démonstration, la CSS fait monter le lait de 0 jusqu'à ce niveau. */
  niveau: number;
  classe?: string | undefined;
}

/** Le biberon : verre bleu ciel, lait crème, trait du bon niveau avec un cœur sur le côté. */
export function DessinBiberon({ niveau, classe }: PropsBiberon) {
  const { trait, tolerance } = MINI_DEFIS.biberon;
  const yTrait = yNiveau(trait);
  const hBande = yNiveau(trait - tolerance) - yNiveau(trait + tolerance);
  const y = yNiveau(niveau);
  const id = `biberon-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <svg
      className={`dessin-biberon ${classe ?? ''}`}
      viewBox="0 0 120 200"
      aria-hidden="true"
      focusable="false"
      style={{ ['--decal' as string]: `${BAS - y + 6}px` }}
    >
      <defs>
        <clipPath id={`${id}-interieur`}>
          <rect x="26" y={HAUT - 6} width="68" height={BAS - HAUT + 10} rx="22" />
        </clipPath>
        <linearGradient id={`${id}-lait`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fffdf6" />
          <stop offset="1" stopColor="#f6e6c8" />
        </linearGradient>
      </defs>
      {/* Tétine et bague */}
      <path d="M50 30c0-12 4-20 10-20s10 8 10 20z" fill="#f6b38f" {...T} />
      <path d="M55 18q3-4 6-3" stroke="#ffe0cc" strokeWidth="3" strokeLinecap="round" fill="none" />
      <rect x="34" y="30" width="52" height="20" rx="8" fill="#7fb6f5" {...T} />
      <rect x="38" y="33" width="20" height="5" rx="2.5" fill="#cfe6ff" />
      {/* Verre */}
      <rect x="22" y="50" width="76" height="144" rx="26" fill="#e6f3ff" {...T} />
      <g clipPath={`url(#${id}-interieur)`}>
        <rect
          className="biberon-lait"
          x="20"
          y={y}
          width="80"
          height={BAS - y + 12}
          fill={`url(#${id}-lait)`}
        />
        <path
          className="biberon-surface"
          d={`M20 ${y}q10-4 20 0t20 0t20 0t20 0`}
          fill="none"
          stroke="#fffefa"
          strokeWidth="3"
        />
      </g>
      {/* Bande du bon niveau, trait pointillé et cœur repère (pas seulement une couleur) */}
      <rect
        x="26"
        y={yTrait - hBande / 2}
        width="68"
        height={hBande}
        fill="#8ab933"
        opacity="0.28"
      />
      <path
        d={`M22 ${yTrait}h76`}
        stroke="#4f7d1c"
        strokeWidth="3.5"
        strokeDasharray="8 5"
        strokeLinecap="round"
      />
      <path
        d={`M108 ${yTrait + 7}c-9-6-12-10-12-14a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 4-3 8-6 14z`}
        transform="translate(-4 0)"
        fill="#d94a78"
        {...T}
        strokeWidth="1.8"
      />
      {/* Graduations et reflet */}
      <path
        d="M30 90h8M30 120h8M30 150h8"
        stroke="#a9c9e8"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path d="M84 64v100" stroke="#ffffff" strokeWidth="5" strokeLinecap="round" opacity="0.8" />
    </svg>
  );
}

export function DessinCarotte({ classe }: { classe?: string | undefined }) {
  return (
    <svg className={classe} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <path d="M52 26c5-11 14-16 22-14-2 7-9 13-18 17z" fill="#6dbb3c" {...T} />
      <path d="M48 26c-6-11-15-13-22-11 2 7 9 13 18 15z" fill="#82cc4a" {...T} />
      <path d="M50 28c-2-9 0-16 3-20 3 5 3 13 0 20z" fill="#5aa632" {...T} />
      <path
        d="M30 38c9-9 30-11 39-2 8 8 4 21-6 30-10 8-24 18-33 20-4 1-7-2-6-6 2-11 0-33 6-42z"
        fill="#f08a2c"
        {...T}
      />
      <path d="M63 66c-10 8-24 18-33 20 9-7 20-16 27-27z" fill="#d96c16" />
      <path
        d="M40 52l8 2M36 66l8 2M50 40l6 2"
        stroke="#c45f12"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M36 42q7-6 15-6"
        stroke="#ffc48a"
        strokeWidth="4"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

export function DessinSalade({ classe }: { classe?: string | undefined }) {
  return (
    <svg className={classe} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <path
        d="M14 58c-4-16 6-30 20-32 6-12 26-14 34-4 14-2 24 12 20 26 6 10 0 26-14 28-6 10-34 12-44 4-12 0-20-12-16-22z"
        fill="#7cc243"
        {...T}
      />
      <path d="M24 60c0-14 12-24 26-24s26 10 26 24-12 22-26 22-26-8-26-22z" fill="#a8dc6a" {...T} />
      <path
        d="M50 40v38M50 56l-12-8M50 56l12-8M50 68l-10-6M50 68l10-6"
        stroke="#6aa83a"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path d="M22 80c14 8 42 8 56 0-4 6-14 10-28 10s-24-4-28-10z" fill="#5d9c30" />
      <path
        d="M30 34q8-8 18-8"
        stroke="#e4f7c4"
        strokeWidth="4"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

/** Petit panier de feutrine pour les bacs du tri. */
export function DessinPanier({ classe }: { classe?: string | undefined }) {
  return (
    <svg className={classe} viewBox="0 0 100 60" aria-hidden="true" focusable="false">
      <path d="M8 18h84l-8 34a8 8 0 0 1-8 6H24a8 8 0 0 1-8-6z" fill="#d19c60" {...T} />
      <path d="M10 18h80" stroke="#b07a40" strokeWidth="6" strokeLinecap="round" />
      <path
        d="M30 26v24M50 26v26M70 26v24"
        stroke="#b07a40"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M16 24q20-4 30-2"
        stroke="#f0cd9c"
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

/** Petite coche ronde (bon geste) ou petite spirale « oups » (raté), jamais de croix rouge. */
export function DessinRetour({ bon }: { bon: boolean }) {
  return bon ? (
    <svg viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <circle cx="20" cy="20" r="16" fill="#8ab933" {...T} />
      <path
        d="M12 21l6 6 11-13"
        fill="none"
        stroke="#fff"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ) : (
    <svg viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <circle cx="20" cy="20" r="16" fill="#f2c75c" {...T} />
      <path
        d="M20 20m-2 0a2 2 0 1 1 4 0a5 5 0 1 1-10 0a8 8 0 1 1 16 0"
        fill="none"
        stroke="#6b4a2f"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}
