/**
 * Icônes de l'interface, dessinées en SVG : nettes à toutes les tailles et parfaitement centrées
 * dans leur bouton (pas de glyphe de police décalé). Toutes décoratives : le nom est sur le bouton.
 */

import { TRAITS, type Icone } from '@foliii/navigateur';

interface Props {
  classe?: string;
}

const base = (classe?: string) => ({
  className: classe ? `icone ${classe}` : 'icone',
  viewBox: '0 0 24 24',
  'aria-hidden': true as const,
  focusable: false as const,
});

/** « + » épais aux bouts ronds. */
export function IconePlus({ classe }: Props) {
  return (
    <svg {...base(classe)}>
      <path
        d="M12 4.5v15M4.5 12h15"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Croix (fermer). */
export function IconeFermer({ classe }: Props) {
  return (
    <svg {...base(classe)}>
      <path
        d="M6.5 6.5l11 11M17.5 6.5l-11 11"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Recentrer : une mire (cercle, point central et quatre repères), comme « ma position ». */
export function IconeRecentrer({ classe }: Props) {
  return (
    <svg {...base(classe)}>
      <circle cx="12" cy="12" r="6.2" fill="none" stroke="currentColor" strokeWidth="2.4" />
      <circle cx="12" cy="12" r="2.6" fill="currentColor" />
      <path
        d="M12 2.2v3.4M12 18.4v3.4M2.2 12h3.4M18.4 12h3.4"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Trois barres : le menu, au même endroit et avec le même dessin que dans les autres jeux. */
export function IconeMenu({ classe }: Props) {
  return (
    <svg {...base(classe)}>
      <path
        d="M4 6.5h16M4 12h16M4 17.5h16"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Roue dentée (menu de la page des jeux). */
export function IconeReglages({ classe }: Props) {
  return (
    <svg {...base(classe)}>
      <path
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
        fillRule="evenodd"
        d="M9.19 4.94L9.81 2.04L14.19 2.04L14.81 4.94L15 5.02L17.49 3.41L20.59 6.51L18.98 9L19.06 9.19L21.96 9.81L21.96 14.19L19.06 14.81L18.98 15L20.59 17.49L17.49 20.59L15 18.98L14.81 19.06L14.19 21.96L9.81 21.96L9.19 19.06L9 18.98L6.51 20.59L3.41 17.49L5.02 15L4.94 14.81L2.04 14.19L2.04 9.81L4.94 9.19L5.02 9L3.41 6.51L6.51 3.41L9 5.02ZM12 8.6a3.4 3.4 0 1 0 0 6.8a3.4 3.4 0 1 0 0-6.8Z"
      />
    </svg>
  );
}

/** Les dessins de bouton communs à tous les jeux (packages/navigateur). */
export function IconeCommune({ nom, classe }: Props & { nom: Icone }) {
  return (
    <svg
      {...base(classe)}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      dangerouslySetInnerHTML={{ __html: TRAITS[nom] }}
    />
  );
}

/** Piquou, le cactus kawaii (avatar du bouton d'aide). */
export function IconePiquou({ classe }: Props) {
  return (
    <svg
      className={classe ? `icone ${classe}` : 'icone'}
      viewBox="0 0 48 48"
      aria-hidden="true"
      focusable="false"
    >
      {/* Pot */}
      <path d="M13 36h22l-2.4 9.2a2 2 0 0 1-1.9 1.5H17.3a2 2 0 0 1-1.9-1.5z" fill="#d9774a" />
      <rect x="11" y="33" width="26" height="5" rx="2.5" fill="#ee9564" />
      {/* Bras */}
      <path d="M12 26v-7a3.5 3.5 0 0 1 7 0v7z" fill="#3fa34d" />
      <path d="M29 22v-8a3.5 3.5 0 0 1 7 0v8z" fill="#3fa34d" />
      {/* Corps */}
      <rect x="15" y="8" width="18" height="27" rx="9" fill="#4cba5a" />
      <path d="M21 12v20M27 12v20" stroke="#3fa34d" strokeWidth="1.4" strokeLinecap="round" />
      {/* Fleur */}
      <g fill="#ff8fc0">
        <circle cx="24" cy="5.2" r="2.6" />
        <circle cx="20.6" cy="7.6" r="2.6" />
        <circle cx="27.4" cy="7.6" r="2.6" />
      </g>
      <circle cx="24" cy="7.3" r="1.7" fill="#ffd34d" />
      {/* Visage */}
      <circle cx="20.5" cy="20" r="1.8" fill="#3a2a1c" />
      <circle cx="27.5" cy="20" r="1.8" fill="#3a2a1c" />
      <circle cx="21" cy="19.4" r="0.6" fill="#fff" />
      <circle cx="28" cy="19.4" r="0.6" fill="#fff" />
      <ellipse cx="18.6" cy="23.4" rx="1.9" ry="1.2" fill="#ff9dbd" />
      <ellipse cx="29.4" cy="23.4" rx="1.9" ry="1.2" fill="#ff9dbd" />
      <path
        d="M22.6 23.2q1.4 1.4 2.8 0"
        fill="none"
        stroke="#3a2a1c"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Courrier (coin bas gauche, rendu COUR-A-point) : enveloppe crème dodue, rabat brun chaud et
 * cachet en cœur rose, comme les objets en feutrine du jeu.
 */
export function IconeCourrier({ classe }: Props) {
  return (
    <svg
      className={classe ? `icone ${classe}` : 'icone'}
      viewBox="0 0 48 48"
      aria-hidden="true"
      focusable="false"
    >
      {/* Ombre plus soutenue en bas, corps de l'enveloppe */}
      <rect x="5" y="12" width="38" height="27" rx="6.5" fill="#e8c9a8" />
      <rect x="5" y="11" width="38" height="25.5" rx="6.5" fill="#fff6e8" />
      <rect
        x="5"
        y="11"
        width="38"
        height="27"
        rx="6.5"
        fill="none"
        stroke="#7a5236"
        strokeWidth="2.2"
      />
      {/* Plis du bas */}
      <path
        d="M7.5 35.5l12-9.5M40.5 35.5l-12-9.5"
        fill="none"
        stroke="#e0b493"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      {/* Rabat */}
      <path
        d="M6.5 13.5L24 27.5l17.5-14"
        fill="none"
        stroke="#7a5236"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Reflet */}
      <path d="M10 15.5q3-2 6-2" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/** Flèche de retour (écrans plein écran : carnet). */
export function IconeRetour({ classe }: Props) {
  return (
    <svg {...base(classe)}>
      <path
        d="M14.5 5.5L8 12l6.5 6.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Cadenas doré (pages des mondes pas encore ouverts). Couleurs propres : posé sur une vignette. */
export function IconeCadenas({ classe }: Props) {
  return (
    <svg {...base(classe)}>
      <path
        d="M7.5 11V8.5a4.5 4.5 0 0 1 9 0V11"
        fill="none"
        stroke="#8a6a2e"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <rect
        x="4.5"
        y="10.5"
        width="15"
        height="11"
        rx="3"
        fill="#e8b84a"
        stroke="#8a6a2e"
        strokeWidth="1.8"
      />
      <circle cx="12" cy="15.4" r="1.7" fill="#6b4a2f" />
      <path d="M12 16.5v2.2" stroke="#6b4a2f" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

/**
 * J4 : petit nuage de la sauvegarde. Le signe dedans porte l'état (jamais la couleur seule) :
 * coche (sauvé), trois points (en attente), barre (hors ligne).
 */
export function IconeNuage({
  classe,
  etat,
}: Props & { etat: 'sauve' | 'enAttente' | 'horsLigne' | 'refuse' }) {
  const fond =
    etat === 'sauve'
      ? '#dcf0ff'
      : etat === 'enAttente'
        ? '#fff1c7'
        : etat === 'refuse'
          ? '#ffe0d6'
          : '#eadfcd';
  return (
    <svg {...base(classe)}>
      <path
        d="M7 19.5h10.5a4.5 4.5 0 0 0 .6-8.96A6 6 0 0 0 6.6 11.1 4.2 4.2 0 0 0 7 19.5z"
        fill={fond}
        stroke="#6b4a2f"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      {etat === 'sauve' && (
        <path
          d="M9.2 14.8l2.2 2.1 3.9-4.2"
          fill="none"
          stroke="#2f6a12"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {etat === 'enAttente' && (
        <g fill="#7a5a1a">
          <circle cx="9" cy="15.2" r="1.3" />
          <circle cx="12.2" cy="15.2" r="1.3" />
          <circle cx="15.4" cy="15.2" r="1.3" />
        </g>
      )}
      {etat === 'horsLigne' && (
        <path d="M8.5 17.8l7.5-6" stroke="#6b4a2f" strokeWidth="2.2" strokeLinecap="round" />
      )}
      {etat === 'refuse' && (
        <g fill="#8a3a1c">
          <rect x="11.1" y="11.2" width="2" height="4.6" rx="1" />
          <circle cx="12.1" cy="17.6" r="1.1" />
        </g>
      )}
    </svg>
  );
}

/** J4 : les trois humeurs de la carte Avis, dessinées (couleurs propres, viewBox 48). */
export function IconeHumeur({ classe, humeur }: Props & { humeur: 'adore' | 'bof' | 'bug' }) {
  const props = {
    className: classe ? `icone-humeur ${classe}` : 'icone-humeur',
    viewBox: '0 0 48 48',
    'aria-hidden': true as const,
    focusable: false as const,
  };
  const T = { stroke: '#6b4a2f', strokeWidth: 2, strokeLinejoin: 'round' as const };
  if (humeur === 'bug') {
    // Une petite coccinelle : « il y a un bug ».
    return (
      <svg {...props}>
        <path d="M17 13l-4-5M31 13l4-5" fill="none" {...T} strokeLinecap="round" />
        <circle cx="24" cy="15" r="7" fill="#4a3b2c" {...T} />
        <ellipse cx="24" cy="29" rx="15" ry="14" fill="#e0573f" {...T} />
        <path d="M24 16v27" {...T} />
        <circle cx="16.5" cy="26" r="3" fill="#4a3b2c" />
        <circle cx="31.5" cy="26" r="3" fill="#4a3b2c" />
        <circle cx="18" cy="35" r="2.4" fill="#4a3b2c" />
        <circle cx="30" cy="35" r="2.4" fill="#4a3b2c" />
        <path
          d="M13 22q2-4 6-5"
          fill="none"
          stroke="#ffb3a3"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <circle cx="21.5" cy="13.5" r="1.3" fill="#faf5ee" />
        <circle cx="26.5" cy="13.5" r="1.3" fill="#faf5ee" />
      </svg>
    );
  }
  const fond = humeur === 'adore' ? '#ffd36b' : '#f3e3bf';
  return (
    <svg {...props}>
      <circle cx="24" cy="25" r="18" fill={fond} {...T} />
      <path d="M12 18q3-6 9-7" fill="none" stroke="#fff6dc" strokeWidth="3" strokeLinecap="round" />
      {humeur === 'adore' ? (
        <>
          {/* Yeux en cœur et grand sourire. */}
          <path
            d="M17 21.5c-2.6-2-3.6-3.4-3.6-4.6a2 2 0 0 1 3.6-1.2 2 2 0 0 1 3.6 1.2c0 1.2-1 2.6-3.6 4.6z"
            fill="#e0573f"
          />
          <path
            d="M31 21.5c-2.6-2-3.6-3.4-3.6-4.6a2 2 0 0 1 3.6-1.2 2 2 0 0 1 3.6 1.2c0 1.2-1 2.6-3.6 4.6z"
            fill="#e0573f"
          />
          <path d="M15.5 28q8.5 9 17 0" fill="#9b3b2b" {...T} strokeLinecap="round" />
          <circle cx="13" cy="28" r="2.4" fill="#f29b9b" opacity="0.8" />
          <circle cx="35" cy="28" r="2.4" fill="#f29b9b" opacity="0.8" />
        </>
      ) : (
        <>
          {/* Yeux mi-clos et bouche droite. */}
          <path
            d="M14.5 20.5h6M27.5 20.5h6"
            fill="none"
            {...T}
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <circle cx="17.5" cy="23" r="2" fill="#4a3b2c" />
          <circle cx="30.5" cy="23" r="2" fill="#4a3b2c" />
          <path d="M18 32h12" fill="none" {...T} strokeWidth="2.6" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

/** J4 : une tablette (la ferme de cet appareil). Couleurs propres. */
export function IconeAppareil({ classe }: Props) {
  return (
    <svg {...base(classe)}>
      <rect
        x="5"
        y="2.8"
        width="14"
        height="18.4"
        rx="3"
        fill="#fdf0d5"
        stroke="#6b4a2f"
        strokeWidth="1.8"
      />
      <rect x="7.4" y="5.4" width="9.2" height="11.6" rx="1.4" fill="#9dc44d" />
      <circle cx="12" cy="19" r="1" fill="#6b4a2f" />
    </svg>
  );
}

/** Tourner : une flèche ronde d'un quart de tour (l'objet pivote). */
export function IconeTourner({ classe }: Props) {
  return (
    <svg {...base(classe)}>
      <path
        d="M18.5 12.5a6.5 6.5 0 1 1-2.1-4.8"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path d="M19.6 3.6l-.3 5.6-5.5-.6z" fill="currentColor" strokeLinejoin="round" />
    </svg>
  );
}

/** OK : une coche épaisse aux bouts ronds. */
export function IconeOk({ classe }: Props) {
  return (
    <svg {...base(classe)}>
      <path
        d="M5 12.5l4.5 4.5L19 7.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
