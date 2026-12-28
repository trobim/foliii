import type { EmojiAmiId } from '@foliii/content';

/**
 * Petites illustrations rondes et colorées, dans le style « jouet en feutrine » des rendus :
 * formes dodues, contour brun chaud, ombre plus soutenue en bas et reflet clair en haut.
 * Elles remplacent les émojis système dans les boutons et les jauges (même dessin sur tous les
 * téléphones). Toutes décoratives : le nom est porté par le bouton ou la jauge.
 */

/** Contour commun : brun chaud, jamais noir pur. */
const T = { stroke: '#6b4a2f', strokeWidth: 1.8, strokeLinejoin: 'round' as const };

function Foin() {
  return (
    <>
      <rect x="4" y="10" width="40" height="29" rx="9" fill="#f2c75c" {...T} />
      <path d="M6 31c10 3.5 26 3.5 36 0v.5a8 8 0 0 1-8 6.5H14a8 8 0 0 1-8-6.5z" fill="#d9a53a" />
      <path d="M14.5 10.8v27.4M33.5 10.8v27.4" stroke="#b9822c" strokeWidth="3.4" />
      <path
        d="M19 18q5-2.5 10 0M18.5 24.5q5.5-2.5 11 0M19 31q5-2 10 0"
        fill="none"
        stroke="#c99434"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path d="M8.5 15q2-2.5 4-3" stroke="#fff3c4" strokeWidth="2.4" strokeLinecap="round" />
    </>
  );
}

function Carotte() {
  return (
    <>
      <path d="M24 13c3-5 7-7 10-6-1 3-4 6-8 8z" fill="#6dbb3c" {...T} />
      <path d="M22 13c-3-5-7-6-10-5 1 3 4 6 8 7z" fill="#82cc4a" {...T} />
      <path
        d="M14 18c4-4 13-5 17-1 4 4 2 10-3 14-5 4-11 8-15 9-2 .5-3-1-2.5-3 1-5 0-15 3.5-19z"
        fill="#f08a2c"
        {...T}
      />
      <path d="M28 31c-5 4-11 8-15 9 4-3 9-7 12-12z" fill="#d96c16" />
      <path
        d="M19 24l4 1M17 30l4 1M23 19l3 1"
        stroke="#c45f12"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path d="M17 20q3-3 7-3" stroke="#ffc48a" strokeWidth="2.4" strokeLinecap="round" />
    </>
  );
}

function Granules() {
  return (
    <>
      <g {...T} fill="#a98a4a">
        <ellipse cx="17" cy="20" rx="3.4" ry="2.6" />
        <ellipse cx="24" cy="17.5" rx="3.4" ry="2.6" fill="#b89a55" />
        <ellipse cx="31" cy="20" rx="3.4" ry="2.6" />
        <ellipse cx="21" cy="22" rx="3.4" ry="2.6" fill="#9b7d3e" />
        <ellipse cx="28" cy="22.5" rx="3.4" ry="2.6" fill="#b89a55" />
      </g>
      <path d="M6 23h36c0 9-7 15-18 15S6 32 6 23z" fill="#6fb3e8" {...T} />
      <path d="M9 30c4 5 9 7 15 7s11-2 15-7c-2 5-7 8-15 8S11 35 9 30z" fill="#4f95cf" />
      <path d="M11 26h9" stroke="#d6ecfb" strokeWidth="2.4" strokeLinecap="round" />
    </>
  );
}

function Champignon() {
  return (
    <>
      <path d="M19 27h10l1.5 10a3 3 0 0 1-3 3.5h-7a3 3 0 0 1-3-3.5z" fill="#fbe9cf" {...T} />
      <path
        d="M6.5 26C7 15 15 8 24 8s17 7 17.5 18c0 2-1.5 3-3.5 3h-28C8 29 6.5 28 6.5 26z"
        fill="#e5503f"
        {...T}
      />
      <path d="M8 25c10 2 22 2 32 0v1c0 1.4-1 2-2.5 2h-27C9 28 8 27 8 25z" fill="#c63d2e" />
      <g fill="#fffaf0">
        <circle cx="24" cy="14" r="3.2" />
        <circle cx="15" cy="19.5" r="2.6" />
        <circle cx="33" cy="19.5" r="2.6" />
        <circle cx="24" cy="23" r="1.8" />
      </g>
      <path d="M13 14q4-4 8-5" stroke="#ff9b8a" strokeWidth="2.4" strokeLinecap="round" />
    </>
  );
}

function Goutte() {
  return (
    <>
      <path d="M24 6c6 9 13 16 13 24a13 13 0 0 1-26 0c0-8 7-15 13-24z" fill="#5bb7f0" {...T} />
      <path d="M12.5 33a12 12 0 0 0 23 0c-2 5-6 8-11.5 8s-9.5-3-11.5-8z" fill="#3c97d6" />
      <path d="M18 27q0-5 4-10" stroke="#e1f4ff" strokeWidth="3" strokeLinecap="round" />
    </>
  );
}

function Coeur() {
  return (
    <>
      <path
        d="M24 40C14 33 7 27 7 19a8.5 8.5 0 0 1 17-3 8.5 8.5 0 0 1 17 3c0 8-7 14-17 21z"
        fill="#f2607a"
        {...T}
      />
      <path d="M9 24c3 6 8 10 15 15 7-5 12-9 15-15-3 7-8 11-15 16-7-5-12-9-15-16z" fill="#d6435f" />
      <path d="M12 17q2-4 6-4" stroke="#ffd0da" strokeWidth="3" strokeLinecap="round" />
    </>
  );
}

function Marteau() {
  return (
    <>
      <rect
        x="21.5"
        y="16"
        width="6"
        height="26"
        rx="3"
        fill="#d19c60"
        transform="rotate(-35 24 29)"
        {...T}
      />
      <rect
        x="10"
        y="8"
        width="24"
        height="11"
        rx="4"
        fill="#9aa6b2"
        transform="rotate(-35 22 13.5)"
        {...T}
      />
      <path d="M14 13q4-3 8-5" stroke="#dfe6ec" strokeWidth="2.4" strokeLinecap="round" />
    </>
  );
}

function Carnet() {
  return (
    <>
      <rect x="11" y="7" width="27" height="34" rx="5" fill="#8ab933" {...T} />
      <rect x="16" y="11" width="18" height="26" rx="3" fill="#fdf0d5" />
      <path d="M20 17h10M20 22h10M20 27h7" stroke="#c9b08a" strokeWidth="2" strokeLinecap="round" />
      <g fill="#fffaf0" {...T} strokeWidth={1.4}>
        <circle cx="11" cy="14" r="2.2" />
        <circle cx="11" cy="21" r="2.2" />
        <circle cx="11" cy="28" r="2.2" />
        <circle cx="11" cy="35" r="2.2" />
      </g>
    </>
  );
}

/** Jardin des copains : une bande d'herbe, sa clôture et deux têtes de cochon d'Inde. */
function JardinCopains() {
  const tete = (x: number, poil: string) => (
    <g transform={`translate(${x} 27)`}>
      <circle cx="-6" cy="-6" r="3" fill="#f2a9a0" {...T} />
      <circle cx="6" cy="-6" r="3" fill="#f2a9a0" {...T} />
      <ellipse cx="0" cy="0" rx="8.5" ry="7.5" fill={poil} {...T} />
      <circle cx="-3.2" cy="-1" r="1.3" fill="#4a3b2c" />
      <circle cx="3.2" cy="-1" r="1.3" fill="#4a3b2c" />
      <ellipse cx="0" cy="2.4" rx="1.5" ry="1.1" fill="#e5737f" />
    </g>
  );
  return (
    <>
      <path d="M9 9v15M19 9v15M29 9v15M39 9v15" stroke="#d19c60" strokeWidth="4" />
      <path d="M6 14h36" stroke="#d19c60" strokeWidth="4" strokeLinecap="round" />
      <rect x="4" y="25" width="40" height="17" rx="7" fill="#9dc44d" {...T} />
      {tete(15, '#e27a24')}
      {tete(33, '#faf5ee')}
    </>
  );
}

function Balai() {
  return (
    <>
      <rect
        x="22"
        y="4"
        width="4.5"
        height="24"
        rx="2.2"
        fill="#d19c60"
        transform="rotate(20 24 16)"
        {...T}
      />
      <path d="M14 27h18l4 12a2 2 0 0 1-2 2.5H12a2 2 0 0 1-2-2.5z" fill="#f2c75c" {...T} />
      <path d="M15 33l-1 7M20 33v7M25 33v7M30 33l1 7" stroke="#d9a53a" strokeWidth="1.6" />
      <rect x="13" y="25" width="20" height="5" rx="2.5" fill="#e5503f" {...T} />
    </>
  );
}

function Cabane() {
  return (
    <>
      <rect x="11" y="21" width="26" height="19" rx="3" fill="#d19c60" {...T} />
      <rect x="20" y="28" width="8" height="12" rx="2" fill="#a8743f" {...T} strokeWidth={1.4} />
      <path
        d="M5 23L24 8l19 15a2.5 2.5 0 0 1-3 4L24 14 8 27a2.5 2.5 0 0 1-3-4z"
        fill="#d35b45"
        {...T}
      />
      <path d="M13 20l9-7" stroke="#f29a86" strokeWidth="2.4" strokeLinecap="round" />
    </>
  );
}

/**
 * Terrain qui s'agrandit (achats `cabane`, `cabaneEtage`, `cabaneManoir`, « Agrandir le
 * terrain ») : un carré d'herbe en damier, la petite cabane au milieu, des flèches vers les bords.
 * `n` = 1, 2, 3 : un carré plus grand et une couronne d'herbe neuve de plus à chaque fois.
 */
function Terrain({ n }: { n: 1 | 2 | 3 }) {
  const bord = [12, 8, 4][n - 1]!;
  const cote = 48 - 2 * bord;
  const fleches = ['M24 3l-4 4h8zM24 45l-4-4h8zM3 24l4-4v8zM45 24l-4-4v8z'];
  return (
    <>
      <rect x="2.5" y="2.5" width="43" height="43" rx="10" fill="#cfe7a2" opacity="0.55" />
      <rect x={bord} y={bord} width={cote} height={cote} rx="7" fill="#9dc44d" {...T} />
      <path
        d={`M${bord + cote / 2} ${bord + 1}v${cote - 2}M${bord + 1} ${bord + cote / 2}h${cote - 2}`}
        stroke="#8ab933"
        strokeWidth="2.2"
      />
      {n >= 2 && (
        <rect
          x={bord + 4}
          y={bord + 4}
          width={cote - 8}
          height={cote - 8}
          rx="5"
          fill="none"
          stroke="#b5d873"
          strokeWidth="1.6"
          strokeDasharray="3 3"
        />
      )}
      <rect x="19" y="21" width="10" height="9" rx="2" fill="#d19c60" {...T} strokeWidth={1.4} />
      <rect x="17.5" y="18" width="13" height="4" rx="2" fill="#a8743f" {...T} strokeWidth={1.4} />
      <circle cx="24" cy="27" r="1.6" fill="#8a5a3c" />
      <path d={fleches[0]} fill="#f6c445" {...T} strokeWidth={1.2} />
    </>
  );
}

const Terrain1 = () => <Terrain n={1} />;
const Terrain2 = () => <Terrain n={2} />;
const Terrain3 = () => <Terrain n={3} />;

/** Une pièce de la maison vue de haut : murs en bois feutré, sol coloré de la sorte. */
function Piece2x2({ sol, children }: { sol: string; children: React.ReactNode }) {
  return (
    <>
      <rect x="4" y="7" width="40" height="36" rx="8" fill="#d19c60" {...T} />
      <rect
        x="9"
        y="12"
        width="30"
        height="26"
        rx="5"
        fill={sol}
        stroke="#a8743f"
        strokeWidth="1.4"
      />
      <path d="M8 10.5q4-2.5 9-2" stroke="#f0cf9e" strokeWidth="2.2" strokeLinecap="round" />
      {children}
    </>
  );
}

/** Chambre (module `dormir`) : sol lilas, deux lits de paille ronds. */
function ModuleDormir() {
  return (
    <Piece2x2 sol="#c9b3e6">
      <ellipse cx="18" cy="25" rx="6.5" ry="8" fill="#e8c77a" {...T} strokeWidth={1.4} />
      <ellipse cx="31" cy="25" rx="6.5" ry="8" fill="#e8c77a" {...T} strokeWidth={1.4} />
      <path d="M15 21q3-2 6 0M28 21q3-2 6 0" stroke="#c99434" strokeWidth="1.4" fill="none" />
    </Piece2x2>
  );
}

/** Cuisine (module `manger`) : sol jaune beurre, foin, gamelle terracotta, biberon bleu. */
function ModuleManger() {
  return (
    <Piece2x2 sol="#f6e3a1">
      <rect x="12" y="15" width="12" height="8" rx="3" fill="#9dc44d" {...T} strokeWidth={1.3} />
      <ellipse cx="29" cy="30" rx="6" ry="4" fill="#d9734a" {...T} strokeWidth={1.4} />
      <rect x="31" y="14" width="5" height="10" rx="2.5" fill="#7fb6f5" {...T} strokeWidth={1.3} />
      <circle cx="17" cy="31" r="3" fill="#e8c77a" {...T} strokeWidth={1.2} />
    </Piece2x2>
  );
}

/** Salle de jeu (module `jouer`) : sol menthe, balles colorées, petite bûche. */
function ModuleJouer() {
  return (
    <Piece2x2 sol="#a8e0c8">
      <circle cx="17" cy="19" r="4" fill="#f08a7a" {...T} strokeWidth={1.3} />
      <circle cx="31" cy="21" r="3.5" fill="#f6c445" {...T} strokeWidth={1.3} />
      <rect x="15" y="28" width="18" height="6" rx="3" fill="#9a6a3c" {...T} strokeWidth={1.3} />
      <circle cx="33" cy="31" r="2.2" fill="#c48a52" />
    </Piece2x2>
  );
}

/** Tunnel : un tube de feutrine lilas, ouvert au bout, coutures crème. */
function ModuleTunnel() {
  return (
    <>
      <path d="M8 16h26a10 10 0 0 1 0 20H8a10 10 0 0 1 0-20z" fill="#c3a8e0" {...T} />
      <ellipse cx="34" cy="26" rx="7" ry="10" fill="#a88bc9" {...T} />
      <ellipse cx="34" cy="26" rx="4" ry="6.5" fill="#6e5490" />
      <path d="M14 17v18M21 17v18" stroke="#faf0d8" strokeWidth="1.6" strokeDasharray="2.5 2" />
      <path d="M8 19.5h14" stroke="#e3d4f4" strokeWidth="2.2" strokeLinecap="round" />
    </>
  );
}

/** Ranger un module : un carton ouvert, et une pièce qui revient. */
function Carton() {
  return (
    <>
      <path d="M8 20h32l-3 20a3 3 0 0 1-3 2.5H14a3 3 0 0 1-3-2.5z" fill="#d6a46a" {...T} />
      <path d="M8 20l-3-7 15 2 4 5zM40 20l3-7-15 2-4 5z" fill="#e8bf86" {...T} />
      <path d="M14 27h20" stroke="#b78550" strokeWidth="2" strokeLinecap="round" />
      <circle cx="33" cy="11" r="6" fill="#f6c445" {...T} strokeWidth={1.4} />
      <path d="M33 8v6" stroke="#c99434" strokeWidth="1.8" strokeLinecap="round" />
    </>
  );
}

function Etincelle() {
  return (
    <>
      <path
        d="M24 5c1.5 9 4 11.5 13 13-9 1.5-11.5 4-13 13-1.5-9-4-11.5-13-13 9-1.5 11.5-4 13-13z"
        fill="#ffd34d"
        {...T}
      />
      <path
        d="M37 30c.7 4 2 5.3 6 6-4 .7-5.3 2-6 6-.7-4-2-5.3-6-6 4-.7 5.3-2 6-6z"
        fill="#ffe58a"
        {...T}
      />
    </>
  );
}

function Toucher() {
  return (
    <>
      <circle cx="20" cy="14" r="9" fill="none" stroke="#7fb6f5" strokeWidth="2.4" opacity="0.8" />
      <path
        d="M17 14a3 3 0 0 1 6 0v10l1-.5a3 3 0 0 1 3 0l5 2.5a4 4 0 0 1 2.2 4.4L33 37a6 6 0 0 1-6 5h-6a6 6 0 0 1-5-2.7l-5-7.5a2.6 2.6 0 0 1 4-3.3l2 2z"
        fill="#ffd9b8"
        {...T}
      />
      <path d="M19 17v6" stroke="#fff3e6" strokeWidth="2" strokeLinecap="round" />
    </>
  );
}

function Tourner() {
  return (
    <>
      <path
        d="M38 22A14 14 0 0 0 12 16"
        fill="none"
        stroke="#6b4a2f"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <path
        d="M38 22A14 14 0 0 0 12 16"
        fill="none"
        stroke="#8ab933"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M10 26a14 14 0 0 0 26 6"
        fill="none"
        stroke="#6b4a2f"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <path
        d="M10 26a14 14 0 0 0 26 6"
        fill="none"
        stroke="#8ab933"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path d="M7 10l3 9 8-4z" fill="#8ab933" {...T} />
      <path d="M41 38l-3-9-8 4z" fill="#8ab933" {...T} />
    </>
  );
}

function Pincer() {
  return (
    <>
      <path d="M14 34L32 16" stroke="#6b4a2f" strokeWidth="7" strokeLinecap="round" />
      <path d="M14 34L32 16" stroke="#7fb6f5" strokeWidth="4" strokeLinecap="round" />
      <path d="M8 40l2-11 9 9z" fill="#7fb6f5" {...T} />
      <path d="M40 8l-2 11-9-9z" fill="#7fb6f5" {...T} />
      <circle cx="23" cy="25" r="4.5" fill="#ffd9b8" {...T} />
    </>
  );
}

/** Deux cœurs serrés : l'action « Bébés » (différente du câlin, un seul cœur). */
function DeuxCoeurs() {
  return (
    <>
      <path
        d="M17 36C10 31 5 27 5 21a6 6 0 0 1 12-2 6 6 0 0 1 12 2c0 6-5 10-12 15z"
        fill="#ffb3c4"
        {...T}
      />
      <path
        d="M30 42c-8-5.5-13-10-13-16.5a6.8 6.8 0 0 1 13-2.6 6.8 6.8 0 0 1 13 2.6C43 32 38 36.5 30 42z"
        fill="#f2607a"
        {...T}
      />
      <path d="M21 25q1.5-3 4.5-3" stroke="#ffd0da" strokeWidth="2.6" strokeLinecap="round" />
      <path
        d="M33 9l1.2 3 3 1.2-3 1.2-1.2 3-1.2-3-3-1.2 3-1.2z"
        fill="#ffd34d"
        {...T}
        strokeWidth={1.2}
      />
    </>
  );
}

function Crayon() {
  return (
    <g transform="rotate(45 24 24)">
      <rect x="18" y="4" width="12" height="30" rx="3" fill="#ffc94d" {...T} />
      <rect x="18" y="4" width="12" height="7" rx="3" fill="#f2879a" {...T} />
      <path d="M18 34h12l-6 10z" fill="#f3d9a4" {...T} />
      <path d="M22.2 41h3.6L24 44z" fill="#4a3b2c" />
      <path d="M22 13v18" stroke="#fff1c7" strokeWidth="2.4" strokeLinecap="round" />
    </g>
  );
}

function De() {
  return (
    <>
      <rect x="8" y="8" width="32" height="32" rx="9" fill="#fffaf0" {...T} />
      <path d="M11 33q0 4 6 4h14q6 0 6-4" stroke="#e6d6bd" strokeWidth="3" fill="none" />
      <g fill="#d35b45">
        <circle cx="17" cy="17" r="3" />
        <circle cx="31" cy="17" r="3" />
        <circle cx="24" cy="24" r="3" />
        <circle cx="17" cy="31" r="3" />
        <circle cx="31" cy="31" r="3" />
      </g>
    </>
  );
}

function Avion() {
  return (
    <g transform="rotate(-30 24 24)">
      <path d="M21 22L8 28l1 4 13-3z" fill="#7fb6f5" {...T} />
      <path d="M27 22l13 6-1 4-13-3z" fill="#7fb6f5" {...T} />
      <rect x="19" y="5" width="10" height="38" rx="5" fill="#fffaf0" {...T} />
      <path d="M20 40l-5 4h18l-5-4z" fill="#d35b45" {...T} />
      <circle cx="24" cy="12" r="2.4" fill="#7fb6f5" />
      <path d="M22 18v16" stroke="#e6d6bd" strokeWidth="2" strokeLinecap="round" />
    </g>
  );
}

/** Pièce d'or dodue (pastille de pièces, prix). */
function Piece() {
  return (
    <>
      <circle cx="24" cy="25" r="17" fill="#d99a1e" {...T} />
      <circle cx="24" cy="23" r="16" fill="#f6c445" {...T} />
      <circle cx="24" cy="23" r="10.5" fill="none" stroke="#e0a526" strokeWidth="2.4" />
      <path
        d="M24 17.5l1.9 3.8 4.1.6-3 2.9.7 4.1-3.7-1.9-3.7 1.9.7-4.1-3-2.9 4.1-.6z"
        fill="#e0a526"
      />
      <path
        d="M14 15q3-4 8-5"
        stroke="#fff3c4"
        strokeWidth="2.6"
        strokeLinecap="round"
        fill="none"
      />
    </>
  );
}

/** Cadenas rond (achat verrouillé par le niveau). */
function Cadenas() {
  return (
    <>
      <path
        d="M16 22v-5a8 8 0 0 1 16 0v5"
        fill="none"
        stroke="#8a6a48"
        strokeWidth="4.4"
        strokeLinecap="round"
      />
      <path
        d="M16 22v-5a8 8 0 0 1 16 0v5"
        fill="none"
        stroke="#b89a76"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <rect x="10" y="21" width="28" height="21" rx="7" fill="#f2b33d" {...T} />
      <path d="M12 36q12 4 24 0v1a5 5 0 0 1-5 5H17a5 5 0 0 1-5-5z" fill="#d9952a" />
      <circle cx="24" cy="30" r="3.2" fill="#6b4a2f" />
      <path d="M24 31v5" stroke="#6b4a2f" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M14 25.5h7" stroke="#ffe29a" strokeWidth="2.4" strokeLinecap="round" />
    </>
  );
}

/** Cœur avec un petit cadenas : ce cochon d'Inde reste à la ferme. */
function CoeurCadenas() {
  return (
    <>
      <path
        d="M24 40C14 33 6 27 6 18.5 6 13 10 9 15 9c4 0 7 2.5 9 6 2-3.5 5-6 9-6 5 0 9 4 9 9.5C42 27 34 33 24 40z"
        fill="#f07a8a"
        {...T}
      />
      <path
        d="M10 17q1-5 6-5.5"
        stroke="#ffd1d8"
        strokeWidth="2.6"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M30 31v-3a4 4 0 0 1 8 0v3"
        fill="none"
        stroke="#8a6a48"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <rect x="27" y="30" width="14" height="11" rx="3.5" fill="#f2b33d" {...T} />
      <circle cx="34" cy="35.5" r="1.7" fill="#6b4a2f" />
    </>
  );
}

/** Étoile dodue (commande remplie, XP). */
function EtoileDodue() {
  return (
    <>
      <path
        d="M24 6.5l5.2 10.6 11.6 1.7-8.4 8.2 2 11.6L24 33.1l-10.4 5.5 2-11.6-8.4-8.2 11.6-1.7z"
        fill="#f6c445"
        {...T}
      />
      <path d="M13 31l2.6-4-8.4-8.2 4 .6 7 6.6z" fill="#e0a526" />
      <path d="M19.5 18.5l3-6" stroke="#fff3c4" strokeWidth="2.4" strokeLinecap="round" />
    </>
  );
}

/* ---------- J5 : les dessins qu'on s'envoie entre copains (jamais d'émoji système) ---------- */

/** Pouce levé en feutrine orange (bravo). */
function Bravo() {
  return (
    <>
      <path d="M17 21h-6a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3h6z" fill="#7fb6f5" {...T} />
      <path
        d="M17 21l6-11c1.5-2.5 5.5-2 5.5 1.5V18h8.5a4 4 0 0 1 3.9 4.8l-2.6 12A5 5 0 0 1 33.4 39H17z"
        fill="#f6b25c"
        {...T}
      />
      <path d="M18 34h18.5l-.6 2.6A3 3 0 0 1 33 39H18z" fill="#e08f2f" />
      <path d="M22 19q2-4 4-7" stroke="#ffe1b3" strokeWidth="2.4" strokeLinecap="round" />
      <path
        d="M6 9l2 3M42 8l-2 3M24 3v3"
        stroke="#e8b84a"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </>
  );
}

/** Visage rond jaune qui rit aux larmes. */
function Rire() {
  return (
    <>
      <circle cx="24" cy="24" r="17" fill="#f9d45c" {...T} />
      <path d="M9 30a16 16 0 0 0 30 0 17 17 0 0 1-30 0z" fill="#e8b23a" />
      <path
        d="M14.5 20q3-4 6 0M27.5 20q3-4 6 0"
        fill="none"
        stroke="#6b4a2f"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path d="M14 26h20a10 10 0 0 1-20 0z" fill="#a8423a" {...T} />
      <path d="M19 32.5a6 4 0 0 1 10 0 9 9 0 0 1-10 0z" fill="#f2899a" />
      <path d="M10 22q-3 3-2 6 3 0 3.5-3z" fill="#7fc8f5" {...T} strokeWidth={1.2} />
      <path d="M38 22q3 3 2 6-3 0-3.5-3z" fill="#7fc8f5" {...T} strokeWidth={1.2} />
      <path d="M15 13q3-3 7-3.5" stroke="#fff3c4" strokeWidth="2.4" strokeLinecap="round" />
    </>
  );
}

/** Visage étonné, bouche en « o » et petites étincelles (waouh). */
function Waouh() {
  return (
    <>
      <circle cx="24" cy="26" r="16" fill="#ffc4d2" {...T} />
      <path d="M9.5 31a15 15 0 0 0 29 0 16 16 0 0 1-29 0z" fill="#f29bb5" />
      <circle cx="18" cy="23" r="3.4" fill="#fffaf0" {...T} strokeWidth={1.4} />
      <circle cx="30" cy="23" r="3.4" fill="#fffaf0" {...T} strokeWidth={1.4} />
      <circle cx="18.4" cy="23.4" r="1.6" fill="#4a3b2c" />
      <circle cx="30.4" cy="23.4" r="1.6" fill="#4a3b2c" />
      <ellipse cx="24" cy="32" rx="3.4" ry="4.2" fill="#a8423a" {...T} strokeWidth={1.4} />
      <path
        d="M40 5l1.4 3.6L45 10l-3.6 1.4L40 15l-1.4-3.6L35 10l3.6-1.4zM7 6l1 2.4 2.4 1-2.4 1L7 13l-1-2.6L3.6 9.4 6 8.4z"
        fill="#f6c445"
        {...T}
        strokeWidth={1.2}
      />
      <path d="M14 17q3-3 7-3.5" stroke="#fff0f4" strokeWidth="2.4" strokeLinecap="round" />
    </>
  );
}

/** Tête de cochon d'Inde en feutrine (orange et crème, oreilles roses). */
function TeteCochon() {
  return (
    <>
      <ellipse cx="12.5" cy="15" rx="5" ry="4.2" fill="#f2a0a8" {...T} />
      <ellipse cx="35.5" cy="15" rx="5" ry="4.2" fill="#f2a0a8" {...T} />
      <ellipse cx="24" cy="26" rx="17" ry="14.5" fill="#e27a24" {...T} />
      <path d="M24 12c-5 0-8 5-8 11 0 7 3.5 12 8 12s8-5 8-12c0-6-3-11-8-11z" fill="#fdf0d5" />
      <path d="M9 31a17 14 0 0 0 30 0 17 14.5 0 0 1-30 0z" fill="#c25e14" />
      <circle cx="16" cy="24" r="2.4" fill="#4a3b2c" />
      <circle cx="32" cy="24" r="2.4" fill="#4a3b2c" />
      <circle cx="16.8" cy="23.2" r=".8" fill="#fffaf0" />
      <circle cx="32.8" cy="23.2" r=".8" fill="#fffaf0" />
      <ellipse cx="24" cy="29" rx="2.6" ry="1.8" fill="#d9607a" />
      <path
        d="M24 31v1.5M21 33q3 2 6 0"
        fill="none"
        stroke="#6b4a2f"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path d="M13 17q4-4 8-4.5" stroke="#ffc48a" strokeWidth="2.4" strokeLinecap="round" />
    </>
  );
}

/** Paquet cadeau rose au ruban vert (cadeau reçu d'un copain). */
function PaquetCadeau() {
  return (
    <>
      <rect x="8" y="20" width="32" height="21" rx="5" fill="#f29bb5" {...T} />
      <rect x="6" y="14" width="36" height="9" rx="4" fill="#f7b8c9" {...T} />
      <path d="M21 14h6v27h-6z" fill="#8ab933" {...T} />
      <path
        d="M24 14c-4-7-12-7-11-2 1 3 7 2 11 2zM24 14c4-7 12-7 11-2-1 3-7 2-11 2z"
        fill="#8ab933"
        {...T}
      />
      <path d="M9 36c8 2 22 2 30 0v1a4 4 0 0 1-4 4H13a4 4 0 0 1-4-4z" fill="#d9738f" />
      <path d="M10 18h8" stroke="#ffe4ec" strokeWidth="2.4" strokeLinecap="round" />
    </>
  );
}

/** J7 : bulle de paroles crème aux trois petits points (« Parler » au Mont Givre). */
function Bulle() {
  return (
    <>
      <path
        d="M24 8c10.5 0 18 6.3 18 14s-7.5 14-18 14c-2 0-3.8-.2-5.5-.7L11 40l1.6-7.6C8.5 29.8 6 26.1 6 22 6 14.3 13.5 8 24 8z"
        fill="#faf5ee"
        {...T}
      />
      <path
        d="M9 27c4 5 9 8 15 8 9 0 15-4 17-10-1 7-8 11-17 11-5.5 0-10.5-2.6-15-9z"
        fill="#e6d9c7"
      />
      <g fill="#8a6a4c">
        <circle cx="16.5" cy="22" r="2.6" />
        <circle cx="24" cy="22" r="2.6" />
        <circle cx="31.5" cy="22" r="2.6" />
      </g>
      <path d="M13 15q4-3.5 9-4" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" />
    </>
  );
}

/** J7 : sablier en bois au sable doré (« Attendre » au Mont Givre). */
function Sablier() {
  return (
    <>
      <path
        d="M15 10h18c0 8-6 10-6 14s6 6 6 14H15c0-8 6-10 6-14s-6-6-6-14z"
        fill="#e7f3fb"
        {...T}
      />
      <path d="M18.5 14h11c-1 4-5.5 6-5.5 9 0-3-4.5-5-5.5-9z" fill="#f2c75c" />
      <path d="M17.5 37.5c1-4 4.5-6 6.5-6s5.5 2 6.5 6z" fill="#e0a93c" />
      <path d="M24 24v6" stroke="#e0a93c" strokeWidth="1.6" strokeLinecap="round" />
      <rect x="11" y="6" width="26" height="5" rx="2.5" fill="#d19c60" {...T} />
      <rect x="11" y="37" width="26" height="5" rx="2.5" fill="#d19c60" {...T} />
      <path d="M17 14q1 3 3 4.5" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
    </>
  );
}

/** Monde Volcan : petite flamme dodue (confiance des Braise, portail, chaleur du feu). */
function Flamme() {
  return (
    <>
      <path
        d="M25 4c2 7 11 11 13 21 2 11-5 19-14 19S8 37 10 26c1-6 5-8 6-13 3 1 4 4 4 6 3-3 6-9 5-15z"
        fill="#f0703a"
        {...T}
      />
      <path
        d="M25 19c1 5 7 7 7 14 0 5-3 9-8 9s-8-4-8-8c0-5 4-6 5-10 1 1 2 2 2 3 1-2 2-5 2-8z"
        fill="#ffc24d"
      />
      <path d="M24 31c1 3 3 4 3 7s-1 4-3 4-3-2-3-4 2-4 3-7z" fill="#fff3c4" />
    </>
  );
}

/** Monde Jungle : une feuille dodue et sa nervure (jauge de confiance, voyage, fête). */
function Feuille() {
  return (
    <>
      <path d="M8 42c3-5 7-9 12-13" fill="none" {...T} strokeWidth={5} />
      <path
        d="M41 6c2 14-1 25-10 30-7 4-15 2-18-4-3-7 1-14 8-18 6-4 13-4 20-8z"
        fill="#7cc25a"
        {...T}
      />
      <path
        d="M34 14c-5 7-11 12-18 18M27 20l1 7M22 25l-6-1"
        fill="none"
        stroke="#d9f2bf"
        strokeWidth={2.6}
        strokeLinecap="round"
      />
    </>
  );
}

/** Monde Jungle : la fleur géante du grand arbre. */
function FleurGeante() {
  return (
    <>
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse
          key={a}
          cx={24}
          cy={13}
          rx={8}
          ry={9.5}
          fill="#f59bbb"
          transform={`rotate(${a} 24 25)`}
          {...T}
        />
      ))}
      <circle cx={24} cy={25} r={6} fill="#ffd257" {...T} />
    </>
  );
}

/** Monde Volcan : trois souffles qui s'enroulent (bouton Souffler). */
function Souffle() {
  const traits = [
    'M5 19h22c7 0 9-10 2-11-4-.5-6 4-3 6',
    'M5 27h31c8 0 9 11 1 12-5 .5-7-5-3-7',
    'M5 35h16c6 0 6 8 1 8-3 0-4-3-2-4.5',
  ];
  return (
    <>
      {(
        [
          ['#6b4a2f', 6.4],
          ['#a9d8ee', 3.2],
        ] as const
      ).map(([c, l]) =>
        traits.map((d) => (
          <path
            key={`${c}${d}`}
            d={d}
            fill="none"
            stroke={c}
            strokeWidth={l}
            strokeLinecap="round"
          />
        )),
      )}
    </>
  );
}

/** J7 : flocon dodu bleu glacé, branches en boudins de feutrine (porte de glace, adoptions). */
function Flocon() {
  const angles = [0, 60, 120];
  const bouts = [0, 60, 120, 180, 240, 300];
  return (
    <>
      {angles.map((a) => (
        <rect
          key={a}
          x="20.5"
          y="5"
          width="7"
          height="38"
          rx="3.5"
          fill="#9fd3f2"
          {...T}
          transform={`rotate(${a} 24 24)`}
        />
      ))}
      {angles.map((a) => (
        <rect
          key={`c${a}`}
          x="21.6"
          y="7"
          width="4.8"
          height="34"
          rx="2.4"
          fill="#9fd3f2"
          transform={`rotate(${a} 24 24)`}
        />
      ))}
      {bouts.map((a) => (
        <circle
          key={`b${a}`}
          cx="24"
          cy="7.5"
          r="3.6"
          fill="#e7f5fd"
          {...T}
          strokeWidth={1.5}
          transform={`rotate(${a} 24 24)`}
        />
      ))}
      <circle cx="24" cy="24" r="6.5" fill="#e7f5fd" {...T} />
      <path d="M21 22q1.5-2 4-2" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
    </>
  );
}

/** Boîte aux lettres (carte « Crée un compte », titre de la carte Copains). */
function Lettre() {
  return (
    <>
      <rect x="6" y="12" width="36" height="25" rx="6" fill="#fffaf0" {...T} />
      <path d="M7.5 14.5L24 27l16.5-12.5" fill="none" {...T} strokeLinecap="round" />
      <path
        d="M8 34l11-9M40 34l-11-9"
        fill="none"
        stroke="#d9c4a4"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M24 36c-5-3.5-8-6-8-9a3.6 3.6 0 0 1 8-1.6 3.6 3.6 0 0 1 8 1.6c0 3-3 5.5-8 9z"
        fill="#f2607a"
        {...T}
        strokeWidth={1.4}
      />
    </>
  );
}

/** Les 6 dessins des copains (EMOJIS_AMIS), et deux icônes de la boîte aux lettres. */
const DESSINS_AMIS = {
  coeur: Coeur,
  bravo: Bravo,
  rire: Rire,
  waouh: Waouh,
  cochon: TeteCochon,
  champignon: Champignon,
  cadeau: PaquetCadeau,
  lettre: Lettre,
} as const satisfies Record<EmojiAmiId | 'cadeau' | 'lettre', () => React.JSX.Element>;

/** Un dessin des copains (décoratif : le nom est porté par le bouton). */
export function IconeAmi({ id, classe }: { id: keyof typeof DESSINS_AMIS; classe?: string }) {
  const Dessin = DESSINS_AMIS[id];
  return (
    <svg
      className={classe ? `illustration ${classe}` : 'illustration'}
      viewBox="0 0 48 48"
      aria-hidden="true"
      focusable="false"
    >
      <Dessin />
    </svg>
  );
}

/** Vrai si ce dessin des copains existe (test : les 6 émojis du contenu sont dessinés). */
export const aUnDessinAmi = (id: string): boolean => id in DESSINS_AMIS;

/* Potager et verger (15 décembre 2026) : légumes, fruits et panier, même style dodu. */

function Salade() {
  return (
    <>
      <path
        d="M8 27c-2-7 3-13 9-12 2-5 12-6 15-1 6-1 10 5 8 11 2 6-4 12-16 12S6 33 8 27z"
        fill="#8fcf4e"
        {...T}
      />
      <path d="M12 30c4 5 20 5 24 0-2 6-8 8-12 8s-10-2-12-8z" fill="#6aae33" />
      <path
        d="M24 16c-4 4-5 10-3 16M24 16c4 4 5 10 3 16"
        fill="none"
        stroke="#4f8f22"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <ellipse cx="24" cy="25" rx="5" ry="6" fill="#d8f2a8" {...T} />
      <path d="M13 21q3-3 7-3" stroke="#d9f5b0" strokeWidth="2.4" strokeLinecap="round" />
    </>
  );
}

function Pissenlit() {
  return (
    <>
      <path d="M24 30v12" stroke="#5f9a2a" strokeWidth="3" strokeLinecap="round" />
      <path
        d="M23 40c-6 0-12-3-14-8 5 0 10 3 14 8zM25 40c6 0 12-3 14-8-5 0-10 3-14 8z"
        fill="#7cbf3f"
        {...T}
      />
      <g fill="#ffd23f" {...T}>
        <circle cx="24" cy="11" r="5" />
        <circle cx="32.5" cy="16" r="5" />
        <circle cx="32.5" cy="25" r="5" />
        <circle cx="24" cy="29" r="5" />
        <circle cx="15.5" cy="25" r="5" />
        <circle cx="15.5" cy="16" r="5" />
      </g>
      <circle cx="24" cy="20" r="6.5" fill="#f5a623" {...T} />
      <path d="M20.5 17.5q2-2 4.5-2" stroke="#ffe7a3" strokeWidth="2.2" strokeLinecap="round" />
    </>
  );
}

function Pomme() {
  return (
    <>
      <path
        d="M24 14c1-4 3-6 6-7"
        stroke="#7a5230"
        strokeWidth="2.6"
        strokeLinecap="round"
        fill="none"
      />
      <path d="M26 12c3-4 8-4 10-2-3 3-6 4-10 2z" fill="#7cbf3f" {...T} />
      <path
        d="M24 15c-4-3-14-3-16 6-2 9 4 19 10 20 3 .5 4-1 6-1s3 1.5 6 1c6-1 12-11 10-20-2-9-12-9-16-6z"
        fill="#e2473a"
        {...T}
      />
      <path d="M10 28c2 7 6 12 9 12.5 2 .3 3-1 5-1-6-2-11-6-14-11.5z" fill="#c2342a" />
      <path d="M13 20q3-4 8-3.5" stroke="#ffb2a6" strokeWidth="2.6" strokeLinecap="round" />
    </>
  );
}

function Poire() {
  return (
    <>
      <path
        d="M24 12c0-3 1-5 3-7"
        stroke="#7a5230"
        strokeWidth="2.6"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M24 11c-5 0-7 5-7 9 0 3-6 6-6 13 0 6 6 9 13 9s13-3 13-9c0-7-6-10-6-13 0-4-2-9-7-9z"
        fill="#f3d23c"
        {...T}
      />
      <path d="M12 35c2 5 7 7 12 7s10-2 12-7c-4 3-8 4-12 4s-8-1-12-4z" fill="#d9b324" />
      <ellipse cx="30" cy="31" rx="3.5" ry="2.5" fill="#f4a36b" opacity="0.7" />
      <path d="M19 19q1-4 4.5-5" stroke="#fff3b0" strokeWidth="2.4" strokeLinecap="round" />
    </>
  );
}

function Cerise() {
  return (
    <>
      <path
        d="M17 30c2-10 6-17 12-22M31 31c-1-9-1-16-2-23"
        stroke="#5f9a2a"
        strokeWidth="2.4"
        strokeLinecap="round"
        fill="none"
      />
      <path d="M29 8c4-2 8-1 10 1-4 2-7 2-10-1z" fill="#7cbf3f" {...T} />
      <circle cx="15" cy="34" r="8" fill="#d8323f" {...T} />
      <circle cx="32" cy="35" r="8" fill="#c72535" {...T} />
      <path
        d="M10.5 31q1.5-3 4.5-3.5M27.5 32q1.5-3 4.5-3.5"
        stroke="#ff9ea6"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </>
  );
}

function Panier() {
  return (
    <>
      <path
        d="M13 22c0-9 5-14 11-14s11 5 11 14"
        fill="none"
        stroke="#a8743f"
        strokeWidth="3.4"
        strokeLinecap="round"
      />
      <circle cx="18" cy="19" r="5" fill="#e2473a" {...T} />
      <path d="M25 20c1-6 5-9 8-9-1 4-4 8-8 9z" fill="#f08a2c" {...T} />
      <path d="M6 21h36l-4 18a4 4 0 0 1-4 3H14a4 4 0 0 1-4-3z" fill="#d19c60" {...T} />
      <path d="M8 28h32M9.5 34h29" stroke="#a8743f" strokeWidth="1.6" />
      <path d="M16 21l2 21M24 21v21M32 21l-2 21" stroke="#b8834c" strokeWidth="1.4" />
      <path d="M9 23.5h12" stroke="#f3d2a4" strokeWidth="2.2" strokeLinecap="round" />
    </>
  );
}

/** Petit pot en terre cuite, terre brune et une pousse (pots du potager, achats pot3 à pot6). */
function PetitPot() {
  return (
    <>
      <path d="M24 22c0-5 2-9 6-11-1 5-3 8-6 11z" fill="#8ab933" {...T} />
      <path d="M24 22c-1-4-4-7-8-7 1 4 4 6 8 7z" fill="#9dc44d" {...T} />
      <path d="M11 26h26l-3.5 15a3 3 0 0 1-3 2.3H17.5a3 3 0 0 1-3-2.3z" fill="#d9774b" {...T} />
      <rect x="8" y="20" width="32" height="7" rx="3.5" fill="#e8956a" {...T} />
      <ellipse cx="24" cy="21.5" rx="12" ry="2" fill="#8a5a3c" />
      <path d="M15 31q1.5 5 2.5 9" stroke="#f0b48e" strokeWidth="2.2" strokeLinecap="round" />
    </>
  );
}

/** Garde-manger : buffet en bois miel, deux portes et un casier ouvert (granulés, carotte). */
function GardeManger() {
  return (
    <>
      <rect x="7" y="9" width="34" height="32" rx="4" fill="#d19c60" {...T} />
      <rect x="5" y="6" width="38" height="6" rx="3" fill="#e2b47a" {...T} />
      <rect x="11" y="15" width="26" height="9" rx="2" fill="#7a5233" {...T} />
      <path d="M15 22l4-4 2 1-4 4z" fill="#f08a2c" />
      <circle cx="26" cy="21" r="1.6" fill="#b98a4d" />
      <circle cx="29.5" cy="21.5" r="1.6" fill="#b98a4d" />
      <circle cx="32.5" cy="20.5" r="1.6" fill="#b98a4d" />
      <rect x="11" y="27" width="12" height="11" rx="2" fill="#e2b47a" {...T} />
      <rect x="25" y="27" width="12" height="11" rx="2" fill="#e2b47a" {...T} />
      <circle cx="21" cy="32.5" r="1.3" fill="#6b4a2f" />
      <circle cx="27" cy="32.5" r="1.3" fill="#6b4a2f" />
      <path d="M9 41v3M39 41v3" stroke="#6b4a2f" strokeWidth="3" strokeLinecap="round" />
    </>
  );
}

/* ---------- Tutoriel : icônes du guide et des cartes « Nouveau ! » ---------- */

function NidBebe() {
  return (
    <>
      <ellipse cx="24" cy="32" rx="19" ry="9" fill="#c9954f" {...T} />
      <path d="M8 30q16 8 32 0" fill="none" stroke="#a5763a" strokeWidth="1.8" />
      <path d="M14 22c0-5 5-9 11-9s11 4 11 9c0 4-4 6-11 6s-11-2-11-6z" fill="#fff6ea" {...T} />
      <path d="M25 13c3 0 7 2 9 6-4 1-8 0-10-3z" fill="#e8a25a" />
      <circle cx="31" cy="20" r="1.4" fill="#3a2a1c" />
      <ellipse cx="34" cy="23" rx="1.6" ry="1" fill="#ff9dbd" />
      <path d="M18 14.5q-1-3 1.5-4 1.5 2 .5 4.5" fill="#f2b8a0" {...T} />
      <path
        d="M12 34q4 2 8 1M28 36q5 0 8-2"
        stroke="#8a5f2a"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </>
  );
}

function Visage() {
  return (
    <>
      <circle cx="24" cy="26" r="15" fill="#f6c9a0" {...T} />
      <path
        d="M9.5 23c1-9 8-14 15-14s13 4 14.5 12c-5-4-10-5-15-3-5 2-10 3-14.5 5z"
        fill="#8a5a32"
        {...T}
      />
      <circle cx="18.5" cy="27" r="1.8" fill="#3a2a1c" />
      <circle cx="29.5" cy="27" r="1.8" fill="#3a2a1c" />
      <ellipse cx="15.5" cy="32" rx="2.4" ry="1.5" fill="#ff9dbd" />
      <ellipse cx="32.5" cy="32" rx="2.4" ry="1.5" fill="#ff9dbd" />
      <path
        d="M20.5 33q3.5 3 7 0"
        fill="none"
        stroke="#3a2a1c"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </>
  );
}

function Arche() {
  return (
    <>
      <path d="M8 42V20a16 13 0 0 1 32 0v22h-7V21a9 7 0 0 0-18 0v21z" fill="#fff6ea" {...T} />
      <path d="M8 22h7M33 22h7" stroke="#e5503f" strokeWidth="4" />
      <path
        d="M11 12.5a16 13 0 0 1 26 0"
        fill="none"
        stroke="#e5503f"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <rect x="5" y="40" width="13" height="4" rx="2" fill="#6dbb3c" {...T} />
      <rect x="30" y="40" width="13" height="4" rx="2" fill="#6dbb3c" {...T} />
      <path d="M38 44V26" stroke="#6b4a2f" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M38 26h8v7h-8z" fill="#fffaf0" {...T} />
      <path d="M38 26h4v3.5h-4zM42 29.5h4V33h-4z" fill="#4a3b2c" />
    </>
  );
}

function BoiteLettres() {
  return (
    <>
      <path d="M22 26v16" stroke="#8a5f2a" strokeWidth="4" strokeLinecap="round" />
      <path d="M8 18a8 8 0 0 1 16 0v11H8z" fill="#b8c3cf" {...T} />
      <path d="M16 10h18a8 8 0 0 1 8 8v11H24V18a8 8 0 0 0-8-8z" fill="#d6dee6" {...T} />
      <path d="M36 9v12" stroke="#6b4a2f" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M36 9h7v5h-7z" fill="#e5503f" {...T} />
      <rect x="4" y="21" width="17" height="12" rx="2" fill="#fffaf0" {...T} />
      <path d="M12.5 30.5l-3-3a1.8 1.8 0 0 1 3-2 1.8 1.8 0 0 1 3 2z" fill="#e5503f" />
    </>
  );
}

function BotteOeil() {
  return (
    <>
      <rect x="5" y="11" width="38" height="28" rx="9" fill="#f2c75c" {...T} />
      <path d="M14.5 11.8v26.4M33.5 11.8v26.4" stroke="#b9822c" strokeWidth="3.4" />
      <ellipse cx="24" cy="25" rx="8" ry="5" fill="#4a3b2c" />
      <circle cx="24" cy="25" r="3.6" fill="#fffaf0" />
      <circle cx="24.6" cy="25" r="1.8" fill="#3a2a1c" />
      <circle cx="25.4" cy="24.2" r="0.7" fill="#fff" />
    </>
  );
}

function Pancarte() {
  return (
    <>
      <path d="M24 22v20" stroke="#8a5f2a" strokeWidth="4" strokeLinecap="round" />
      <rect x="7" y="8" width="34" height="18" rx="5" fill="#d19c60" {...T} />
      <path d="M12 14h24M12 20h16" stroke="#fff3c4" strokeWidth="2.6" strokeLinecap="round" />
      <path
        d="M10 42q14-5 28 0"
        fill="none"
        stroke="#6dbb3c"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </>
  );
}

/**
 * Le gant blanc du tutoriel (« Touche ici »), index tendu vers le haut. Grand dessin à part
 * (viewBox 64) : l'interface le tourne et l'anime.
 */
export function DessinGant({ classe }: { classe?: string }) {
  return (
    <svg
      className={classe ? `illustration ${classe}` : 'illustration'}
      viewBox="0 0 64 64"
      aria-hidden="true"
      focusable="false"
    >
      <g stroke="#6b4a2f" strokeWidth="2.4" strokeLinejoin="round" fill="#ffffff">
        {/* Index tendu */}
        <path d="M24 34V9.5a5 5 0 0 1 10 0V30" />
        {/* Main et doigts repliés */}
        <path d="M18.5 33.5c-3-2.5-7.5-1.5-8 2-.4 2.6 1.6 4.6 3.6 6.8l6.4 7.2c2.6 3 5 4.5 9.5 4.5h7c7 0 11.5-4.5 11.5-11.5V31a4.5 4.5 0 0 0-8.5-2 4.5 4.5 0 0 0-8.6-1.4A4.6 4.6 0 0 0 34 27" />
        <path d="M43.5 29v6M34.5 28v6" fill="none" strokeLinecap="round" />
        {/* Poignet */}
        <rect x="21" y="52" width="24" height="9" rx="4" fill="#f4efe6" />
      </g>
      <path d="M27 11v14" stroke="#e9e1d4" strokeWidth="3" strokeLinecap="round" />
      <path d="M24 58h18" stroke="#ddd2c1" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/** Appui long → « Bouger » : quatre flèches dodues autour d'un rond (l'objet part où on veut). */
function Fleches() {
  const fleche = 'M24 3l7 8h-4.5v7h-5v-7H17z';
  return (
    <>
      {[0, 90, 180, 270].map((a) => (
        <path key={a} d={fleche} transform={`rotate(${a} 24 24)`} fill="#d19c60" {...T} />
      ))}
      <circle cx="24" cy="24" r="6.5" fill="#f6dcae" {...T} />
    </>
  );
}

/** Appui long → « Ranger » : un carton fermé, rabats en haut (dans la réserve, sans pièce). */
function CartonRange() {
  return (
    <>
      <path d="M7 18h34v20a3 3 0 0 1-3 3H10a3 3 0 0 1-3-3z" fill="#d6a46a" {...T} />
      <path d="M7 18l4-8h26l4 8z" fill="#e8bf86" {...T} />
      <path d="M24 10v8" stroke="#b78550" strokeWidth="1.8" strokeLinecap="round" />
      <rect
        x="19"
        y="18"
        width="10"
        height="8"
        rx="1"
        fill="#f3dcae"
        stroke="#b78550"
        strokeWidth="1.4"
      />
      <path d="M12 33h10" stroke="#b78550" strokeWidth="2" strokeLinecap="round" />
    </>
  );
}

/** Petit buisson du décor (réserve) : trois pompons de feutre vert. */
function Buisson() {
  return (
    <>
      <ellipse cx="24" cy="41" rx="15" ry="3" fill="#6b4a2f" opacity="0.18" />
      <circle cx="15" cy="30" r="9" fill="#73a345" {...T} />
      <circle cx="33" cy="30" r="9" fill="#73a345" {...T} />
      <circle cx="24" cy="22" r="11" fill="#8cba58" {...T} />
      <path
        d="M18 17q3-3 7-3"
        stroke="#b9dc8a"
        strokeWidth="2.4"
        strokeLinecap="round"
        fill="none"
      />
    </>
  );
}

/** Dessin de chaque émoji du contenu (les émojis restent la source : textes inchangés). */
const DESSINS: Record<string, () => React.JSX.Element> = {
  '🐹': TeteCochon,
  '🌾': Foin,
  '🥕': Carotte,
  '🥣': Granules,
  '🍄': Champignon,
  '💧': Goutte,
  '💞': DeuxCoeurs,
  '💕': Coeur,
  '❤️': Coeur,
  '🤗': Coeur,
  '🔨': Marteau,
  '📒': Carnet,
  '📖': Carnet,
  '✏️': Crayon,
  '🎲': De,
  '✈️': Avion,
  'jardin-copains': JardinCopains,
  '🧹': Balai,
  '🏠': Cabane,
  /* Maison en modules : terrains qui s'agrandissent, modules, ranger (voir ICONES_MAISON). */
  'terrain-1': Terrain1,
  'terrain-2': Terrain2,
  'terrain-3': Terrain3,
  'module-dormir': ModuleDormir,
  'module-manger': ModuleManger,
  'module-jouer': ModuleJouer,
  'module-tunnel': ModuleTunnel,
  'module-ranger': Carton,
  /* Appui long sur un objet (voir ICONES_OBJET). */
  'objet-bouger': Fleches,
  'objet-ranger': CartonRange,
  'objet-buisson': Buisson,
  '✨': Etincelle,
  '👆': Toucher,
  '🔄': Tourner,
  '🤏': Pincer,
  /* J3 : marché (clés internes de l'interface, voir ICONES_MARCHE). */
  '🪙': Piece,
  '🔒': Cadenas,
  '💝': CoeurCadenas,
  '⭐': EtoileDodue,
  /* Potager et verger (LEGUMES, FRUITS de @foliii/content ; panier : clé de l'interface). */
  '🥬': Salade,
  '🌼': Pissenlit,
  '🍎': Pomme,
  '🍐': Poire,
  '🍒': Cerise,
  '🧺': Panier,
  '🪴': PetitPot,
  'garde-manger': GardeManger,
  /* J7 : le Mont Givre (clés internes de l'interface, voir ICONES_NEIGE). */
  '💬': Bulle,
  '⏳': Sablier,
  '❄️': Flocon,
  '🔥': Flamme,
  '💨': Souffle,
  '🍃': Feuille,
  '🌸': FleurGeante,
  '🎁': PaquetCadeau,
  /* Tutoriel (clés internes de l'interface, voir ICONES_TUTO). */
  '🪺': NidBebe,
  '🙂': Visage,
  '🏁': Arche,
  '📫': BoiteLettres,
  '👀': BotteOeil,
  '🪧': Pancarte,
};

/** Icônes des cultures propres à l'interface (clés des dessins ci-dessus). */
export const ICONES_CULTURES = {
  panier: '🧺',
  /** Petit pot (menu des graines d'un pot, achats pot3 à pot6). */
  pot: '🪴',
  /** Le garde-manger (carte, agrandissements). */
  gardeManger: 'garde-manger',
} as const;

/**
 * Icônes du marché (J3) : clés des dessins ci-dessus. Jamais affichées comme émojis système, seulement
 * comme illustrations (les textes, eux, viennent de @foliii/content).
 */
export const ICONES_MARCHE = {
  piece: '🪙',
  cadenas: '🔒',
  garder: '💝',
  etoile: '⭐',
  coeur: '❤️',
  cabane: '🏠',
  /** « Agrandir le terrain », « Terrain encore plus grand », « Terrain géant ». */
  terrain1: 'terrain-1',
  terrain2: 'terrain-2',
  terrain3: 'terrain-3',
  jardinCopains: 'jardin-copains',
  nettoyer: '🧹',
  /** J6 : le confort d'une construction (cœur). */
  confort: '❤️',
  /** Quêtes du jour : le champignon exotique du bonus des 3. */
  champignon: '🍄',
  /** Améliorations de la mangeoire : les bébés. */
  bebe: '🐹',
} as const;

/** Appui long sur un objet : les boutons de l'anneau et le buisson de la réserve. */
export const ICONES_OBJET = {
  bouger: 'objet-bouger',
  vendre: '🪙',
  ranger: 'objet-ranger',
  buisson: 'objet-buisson',
} as const;

/**
 * Icônes de la maison en modules (clés des dessins ci-dessus) : une par sorte (couleurs du sol de
 * chaque sorte, MODULES_MAISON[].visuel), et le carton de « Ranger ».
 */
export const ICONES_MAISON = {
  dormir: 'module-dormir',
  manger: 'module-manger',
  jouer: 'module-jouer',
  tunnel: 'module-tunnel',
  ranger: 'module-ranger',
} as const;

/**
 * Icônes du Mont Givre (J7) : clés des dessins ci-dessus, jamais affichées comme émojis système.
 * Rentrer montre la cabane de la ferme.
 */
export const ICONES_NEIGE = {
  parler: '💬',
  offrir: '🎁',
  attendre: '⏳',
  partir: '❄️',
  rentrer: '🏠',
  flocon: '❄️',
} as const;

/**
 * Icônes du tutoriel (tuiles du guide, cartes « Nouveau ! ») : clés des dessins ci-dessus.
 */
export const ICONES_TUTO = {
  nid: '🪺',
  villageois: '🙂',
  course: '🏁',
  boite: '📫',
  cacheCache: '👀',
  terrain: '🪧',
  carotte: '🥕',
  eau: '💧',
  marteau: '🔨',
  flocon: '❄️',
  coeur: '❤️',
  cabane: '🏠',
  doigt: '👆',
  salade: '🥬',
  pomme: '🍎',
  avion: '✈️',
} as const;

/** Vrai si l'émoji a son illustration. */
export function aUneIllustration(emoji: string): boolean {
  return emoji in DESSINS;
}

interface Props {
  emoji: string;
  classe?: string;
}

/**
 * L'illustration d'un émoji du contenu, ou l'émoji lui-même s'il n'a pas encore de dessin.
 */
export function Illustration({ emoji, classe }: Props) {
  const Dessin = DESSINS[emoji];
  const nom = classe ? `illustration ${classe}` : 'illustration';
  if (!Dessin) {
    return (
      <span className={`${nom} illustration-emoji`} aria-hidden="true">
        {emoji}
      </span>
    );
  }
  return (
    <svg className={nom} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <Dessin />
    </svg>
  );
}
