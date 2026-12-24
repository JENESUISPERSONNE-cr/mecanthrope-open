// Couvertures : images originales générées au build depuis nos données (règle 7 de CLAUDE.md).
// Aucune photo, aucune image tierce. Un pictogramme générique, jamais le dessin d'un robot réel.
// La même image sert en ligne (SVG dans la page) et au partage (PNG, pages/og).
import { xmlEscape } from "./format.ts";

export const COVER_W = 1200;
export const COVER_H = 630;

export type Tone = "dark" | "paper" | "accent";
interface Palette { bg: string; grid: string; line: string; ink: string; muted: string; accent: string; ghost: string; onAccent: string }
// Trois teintes, une seule couleur d'accent : sombre (actualité, robots), papier (guides), pleine (outils, flashs).
const TONES: Record<Tone, Palette> = {
  dark: { bg: "#111111", grid: "#1f1f1f", line: "#3a3a3a", ink: "#f2f2f2", muted: "#a8a8a8", accent: "#f97316", ghost: "#3d3d3d", onAccent: "#111111" },
  paper: { bg: "#f4f4f4", grid: "#e7e7e7", line: "#c4c4c4", ink: "#111111", muted: "#4a4a4a", accent: "#c2410c", ghost: "#dedede", onAccent: "#ffffff" },
  accent: { bg: "#f97316", grid: "#ee6a0c", line: "#9a3c06", ink: "#111111", muted: "#3b1803", accent: "#ffffff", ghost: "#d4560a", onAccent: "#111111" },
};
const C = TONES.dark;
const SANS = "IBM Plex Sans, Helvetica, Arial, Liberation Sans, DejaVu Sans, sans-serif";
const MONO = "IBM Plex Mono, Menlo, Liberation Mono, DejaVu Sans Mono, monospace";

export type Motif =
  | "bipede" | "roues" | "buste" | "quadrupede"
  | "prix" | "usine" | "europe" | "loi" | "signal" | "code" | "bourse" | "achat" | "monde" | "fil" | "outil" | "registre";

export interface CoverSpec {
  kicker: string;
  title: string;
  /** Ligne du bas, en Mono : date, constructeur, source. */
  foot?: string;
  motif: Motif;
  /** Taille du robot en centimètres : trace le pictogramme à l'échelle d'une règle graduée. */
  heightCm?: number;
  /** Étiquettes courtes (statut, prix). */
  chips?: string[];
  /** Teinte de l'illustration dans la page. L'image de partage reste sombre. */
  tone?: Tone;
  /** Grand mot en filigrane de l'illustration (rubrique, catégorie). */
  mark?: string;
  /** Grande valeur de l'illustration (prix public relevé), déjà publiée sur la page. */
  big?: string;
}

/** Coupe un titre en lignes d'au plus `max` caractères, sans couper les mots. */
export function wrap(text: string, max: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.trim().split(/\s+/)) {
    if (line && (line + " " + word).length > max) {
      lines.push(line);
      line = word;
    } else line = line ? line + " " + word : word;
  }
  if (line) lines.push(line);
  return lines;
}

/** Corps de titre et lignes : on réduit le corps jusqu'à tenir en quatre lignes. */
export function fitTitle(title: string, width = 690): { size: number; lines: string[] } {
  for (const size of [84, 72, 62, 54, 48, 42]) {
    const lines = wrap(title, Math.floor(width / (size * 0.55)));
    if (lines.length <= 4 && lines.every((l) => l.length * size * 0.55 <= width + size)) return { size, lines };
  }
  const lines = wrap(title, Math.floor(width / (38 * 0.55)));
  return { size: 38, lines: lines.length > 5 ? [...lines.slice(0, 4), lines[4] + "…"] : lines };
}

const rect = (x: number, y: number, w: number, h: number, fill: string, extra = "") =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${extra}/>`;
const line = (x1: number, y1: number, x2: number, y2: number, stroke: string, w = 2, extra = "") =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${w}" ${extra}/>`;
const circle = (cx: number, cy: number, r: number, fill: string, extra = "") => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" ${extra}/>`;
const text = (x: number, y: number, s: string, size: number, fill: string, family = MONO, weight = 500, extra = "") =>
  `<text x="${x}" y="${y}" font-family="${family}" font-size="${size}" font-weight="${weight}" fill="${fill}" ${extra}>${xmlEscape(s)}</text>`;

type Figure = "bipede" | "roues" | "buste" | "quadrupede";
const isFigure = (m: Motif): m is Figure => m === "bipede" || m === "roues" || m === "buste" || m === "quadrupede";

// Pictogrammes : dessinés dans un repère de 100 de large sur 200 de haut, pieds en bas.
function figure(m: Figure, P: Palette): string {
  const STROKE = `fill="none" stroke="${P.ink}" stroke-width="5" stroke-linejoin="miter"`;
  const JOINT = (x: number, y: number) => circle(x, y, 4, P.accent);
  switch (m) {
    case "bipede":
      return [
        `<rect x="36" y="2" width="28" height="28" ${STROKE}/>`,
        line(50, 30, 50, 40, P.ink, 5),
        `<rect x="26" y="40" width="48" height="62" ${STROKE}/>`,
        `<path d="M26 46 L10 52 L10 108 M74 46 L90 52 L90 108" ${STROKE}/>`,
        `<path d="M38 102 L36 150 L36 196 M62 102 L64 150 L64 196" ${STROKE}/>`,
        `<path d="M28 196 L42 196 M58 196 L72 196" ${STROKE}/>`,
        JOINT(10, 80), JOINT(90, 80), JOINT(36, 150), JOINT(64, 150), circle(50, 16, 4, P.accent),
      ].join("");
    case "roues":
      return [
        `<rect x="36" y="2" width="28" height="28" ${STROKE}/>`,
        line(50, 30, 50, 40, P.ink, 5),
        `<rect x="26" y="40" width="48" height="62" ${STROKE}/>`,
        `<path d="M26 46 L10 52 L10 108 M74 46 L90 52 L90 108" ${STROKE}/>`,
        `<path d="M42 102 L42 160 M58 102 L58 160" ${STROKE}/>`,
        `<rect x="14" y="160" width="72" height="18" ${STROKE}/>`,
        `<circle cx="28" cy="187" r="10" ${STROKE}/><circle cx="72" cy="187" r="10" ${STROKE}/>`,
        JOINT(10, 80), JOINT(90, 80), circle(50, 16, 4, P.accent),
      ].join("");
    case "buste":
      return [
        `<rect x="36" y="42" width="28" height="28" ${STROKE}/>`,
        line(50, 70, 50, 80, P.ink, 5),
        `<rect x="26" y="80" width="48" height="62" ${STROKE}/>`,
        `<path d="M26 86 L10 92 L10 148 M74 86 L90 92 L90 148" ${STROKE}/>`,
        `<path d="M50 142 L50 180 M22 196 L78 196 L66 180 L34 180 Z" ${STROKE}/>`,
        JOINT(10, 120), JOINT(90, 120), circle(50, 56, 4, P.accent),
      ].join("");
    default:
      return [
        `<rect x="-20" y="96" width="120" height="40" ${STROKE}/>`,
        `<rect x="100" y="84" width="26" height="26" ${STROKE}/>`,
        `<path d="M-8 136 L-18 166 L-8 196 M20 136 L10 166 L20 196 M72 136 L62 166 L72 196 M96 136 L86 166 L96 196" ${STROKE}/>`,
        JOINT(-18, 166), JOINT(10, 166), JOINT(62, 166), JOINT(86, 166), circle(113, 97, 4, P.accent),
      ].join("");
  }
}

const validHeight = (spec: CoverSpec) => (spec.heightCm && spec.heightCm > 30 && spec.heightCm < 260 ? spec.heightCm : null);

/** Pictogramme de robot. Zone : x de 770 à 1180, y de 110 à 540. `label` écrit la taille à côté du trait. */
function figureSvg(spec: CoverSpec, m: Figure, P: Palette, label = true): string {
  // Règle graduée de 0 à 2 m ; le pictogramme est à l'échelle quand la taille est connue.
  const base = 540;
  const full = 420; // pixels pour 2 m
  const h = validHeight(spec);
  // Taille inconnue : pas de règle, le pictogramme ne dit rien d'une dimension.
  if (!h) {
    const scale = m === "quadrupede" ? 1.7 : 1.9;
    return `<g transform="translate(${m === "quadrupede" ? 880 : 875} ${base - 200 * scale}) scale(${scale})">${figure(m, P)}</g>` + line(810, base, 1120, base, P.line, 2);
  }
  const px = (h / 200) * full;
  const scale = px / 200;
  const x = m === "quadrupede" ? 930 - 50 * scale : 960 - 50 * scale;
  const ticks = [0, 50, 100, 150, 200]
    .map((cm) => {
      const y = base - (cm / 200) * full;
      return line(1090, y, 1120, y, P.line) + text(1130, y + 7, cm === 0 ? "0" : (cm / 100).toLocaleString("fr-FR") + " m", 20, P.muted, MONO, 400);
    })
    .join("");
  // L'étiquette de taille se place sous le trait, à gauche du pictogramme : elle ne monte jamais dans le surtitre.
  const mark = line(label ? 770 : 830, base - px, 1120, base - px, P.accent, 2, `stroke-dasharray="6 8"`) + (label ? text(770, base - px + 34, `${String(h).replace(".", ",")} cm`, 26, P.accent, MONO, 600) : "");
  return (
    line(1105, base - full, 1105, base, P.line) + ticks + line(810, base, 1120, base, P.ink, 2) + mark +
    `<g transform="translate(${x.toFixed(1)} ${(base - px).toFixed(1)}) scale(${scale.toFixed(3)})">${figure(m, P)}</g>`
  );
}

/** Pictogramme de rubrique, dans un carré de 340 de côté posé en (800, 130). */
function symbolSvg(m: Motif, P: Palette): string {
  const X = 800, Y = 130;
  const g = (inner: string) => `<g transform="translate(${X} ${Y})">${inner}</g>`;
  const S = `fill="none" stroke="${P.ink}" stroke-width="6"`;
  switch (m) {
    case "prix":
      return g(
        [60, 130, 200, 270].map((x, i) => rect(x, 300 - (i + 1) * 62, 48, (i + 1) * 62, i === 0 ? P.accent : P.ink)).join("") +
          line(30, 300, 340, 300, P.ink, 3) + text(40, 96, "€", 120, P.accent, SANS, 600),
      );
    case "usine":
      return g(
        `<path d="M20 320 L20 170 L110 110 L110 170 L200 110 L200 170 L290 110 L290 320 Z" ${S}/>` +
          rect(60, 220, 44, 44, P.accent) + rect(138, 220, 44, 44, P.ink) + rect(216, 220, 44, 44, P.ink) +
          rect(296, 40, 34, 280, P.ink) + line(0, 320, 340, 320, P.ink, 3),
      );
    case "europe":
      return g(
        Array.from({ length: 12 }, (_, i) => {
          const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
          return circle(170 + Math.cos(a) * 140, 180 + Math.sin(a) * 140, i === 0 ? 16 : 11, i === 0 ? P.accent : P.ink);
        }).join("") + text(170, 198, "UE", 64, P.ink, MONO, 600, `text-anchor="middle"`),
      );
    case "loi":
      return g(
        text(20, 250, "§", 300, P.accent, SANS, 600) +
          [70, 130, 190, 250, 310].map((y, i) => line(190, y, i % 2 ? 300 : 340, y, P.ink, 6)).join(""),
      );
    case "signal":
      return g(
        [60, 110, 160].map((r, i) => `<path d="M${170 - r} 230 A ${r} ${r} 0 0 1 ${170 + r} 230" fill="none" stroke="${i === 0 ? P.accent : P.ink}" stroke-width="6"/>`).join("") +
          circle(170, 230, 14, P.accent) + line(170, 244, 170, 320, P.ink, 6) + rect(110, 320, 120, 16, P.ink),
      );
    case "code":
      return g(
        `<path d="M110 90 L20 180 L110 270 M230 90 L320 180 L230 270" ${S}/>` + line(200, 60, 140, 300, P.accent, 8),
      );
    case "bourse":
      return g(
        [[40, 200, 90, 60], [110, 150, 110, 80], [180, 170, 70, 50], [250, 80, 130, 100]]
          .map(([x, y, h, body], i) => line(x + 16, y - 24, x + 16, y + h + 24, P.ink, 3) + rect(x, y + (h - body) / 2, 32, body, i === 3 ? P.accent : P.ink))
          .join("") + line(0, 330, 340, 330, P.ink, 3),
      );
    case "achat":
      return g(
        `<path d="M40 60 L200 60 L320 180 L200 300 L40 300 Z" ${S}/>` + circle(100, 180, 22, P.accent) + line(170, 140, 240, 140, P.ink, 6) + line(170, 180, 270, 180, P.ink, 6) + line(170, 220, 240, 220, P.ink, 6),
      );
    case "monde":
      return g(
        `<circle cx="170" cy="180" r="150" ${S}/><ellipse cx="170" cy="180" rx="64" ry="150" ${S}/>` +
          line(20, 180, 320, 180, P.ink, 6) + line(40, 105, 300, 105, P.ink, 3) + line(40, 255, 300, 255, P.ink, 3) + circle(234, 105, 14, P.accent),
      );
    case "fil":
      return g(
        `<path d="M0 200 L70 200 L100 110 L140 290 L180 60 L220 240 L250 200 L340 200" fill="none" stroke="${P.accent}" stroke-width="8" stroke-linejoin="miter"/>` +
          line(0, 330, 340, 330, P.line, 2) + circle(340, 200, 12, P.ink),
      );
    case "outil":
      return g(
        [90, 180, 270].map((y, i) => line(20, y, 320, y, P.line, 6) + line(20, y, [220, 120, 260][i], y, P.ink, 6) + rect([220, 120, 260][i] - 12, y - 28, 24, 56, i === 1 ? P.accent : P.ink)).join(""),
      );
    default:
      return g(
        [70, 140, 210, 280].map((y, i) => line(20, y, 320, y, P.line, 2) + rect(20, y - 44, 60, 28, i === 1 ? P.accent : P.ink) + line(100, y - 30, [300, 240, 280, 200][i], y - 30, P.ink, 6)).join(""),
      );
  }
}

const motifSvg = (spec: CoverSpec, P: Palette) => (isFigure(spec.motif) ? figureSvg(spec, spec.motif, P) : symbolSvg(spec.motif, P));
const gridSvg = (P: Palette) =>
  Array.from({ length: 19 }, (_, i) => line((i + 1) * 60, 0, (i + 1) * 60, COVER_H, P.grid, 1)).join("") +
  Array.from({ length: 10 }, (_, i) => line(0, (i + 1) * 60, COVER_W, (i + 1) * 60, P.grid, 1)).join("");

/**
 * Illustration dans la page : pas de petit texte, qui serait illisible sur une carte.
 * Un pictogramme agrandi, un mot en filigrane, et au plus deux grandes valeurs déjà publiées sur la page (taille, prix public).
 */
function artSvg(spec: CoverSpec): string {
  const P = TONES[spec.tone ?? "dark"];
  const h = isFigure(spec.motif) ? validHeight(spec) : null;
  const parts: string[] = [rect(0, 0, COVER_W, COVER_H, P.bg), gridSvg(P)];
  // Filigrane : le mot de la rubrique, en contour, derrière le pictogramme.
  const mark = (spec.mark ?? "").toUpperCase();
  if (mark && !h) {
    const size = Math.min(230, Math.floor(1000 / (mark.length * 0.62)));
    parts.push(`<text x="54" y="${COVER_H - 70}" font-family="${MONO}" font-size="${size}" font-weight="600" fill="none" stroke="${P.ghost}" stroke-width="3" letter-spacing="4">${xmlEscape(mark)}</text>`);
  }
  if (isFigure(spec.motif)) {
    // Le pictogramme occupe toute la hauteur : sol en bas de l'image, règle de 2 m jusqu'en haut.
    parts.push(`<g transform="translate(${h ? 890 : 860} 588) scale(1.3) translate(-965 -540)">${figureSvg(spec, spec.motif, P, false)}</g>`);
    if (h) parts.push(text(60, 190, `${String(h).replace(".", ",")} cm`, 132, P.accent, MONO, 600, `letter-spacing="-2"`));
  } else {
    parts.push(`<g transform="translate(${mark ? 880 : 600} 318) scale(1.45) translate(-970 -310)">${symbolSvg(spec.motif, P)}</g>`);
  }
  if (spec.big) {
    const w = Math.round(spec.big.length * 40 + 56);
    parts.push(rect(60, 430, w, 104, P.accent) + text(88, 504, spec.big, 66, P.onAccent, MONO, 600));
  }
  return parts.join("");
}

/**
 * SVG de la couverture. `standalone` ajoute l'espace de noms, pour un rendu PNG.
 * `bare` donne l'illustration de la page : le titre est déjà écrit à côté de l'image.
 */
export function coverSvg(spec: CoverSpec, standalone = false, bare = false): string {
  const open = `<svg ${standalone ? `xmlns="http://www.w3.org/2000/svg" width="${COVER_W}" height="${COVER_H}" ` : ""}viewBox="0 0 ${COVER_W} ${COVER_H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">`;
  if (bare) return open + artSvg(spec) + `</svg>`;
  const { size, lines } = fitTitle(spec.title);
  const lh = Math.round(size * 1.1);
  const chips = (spec.chips ?? []).slice(0, 3);
  // Le bloc titre se cale vers le bas, au-dessus des étiquettes et de la ligne de pied.
  const bottom = chips.length ? 470 : 530;
  const top = Math.max(190, bottom - (lines.length - 1) * lh);
  let cx = 60;
  const chipSvg = chips
    .map((label, i) => {
      const w = Math.round(label.length * 17.5 + 36);
      const out = i === 0
        ? rect(cx, 500, w, 50, "none", `stroke="${C.ink}" stroke-width="2"`) + text(cx + 18, 534, label, 28, C.ink)
        : rect(cx, 500, w, 50, C.accent) + text(cx + 18, 534, label, 28, C.bg, MONO, 600);
      cx += w + 14;
      return out;
    })
    .join("");
  return (
    open +
    rect(0, 0, COVER_W, COVER_H, C.bg) + gridSvg(C) + rect(0, 0, COVER_W, 8, C.accent) +
    text(60, 78, "MÉCANTHROPE", 24, C.ink, MONO, 600, `letter-spacing="3"`) +
    text(60, 132, spec.kicker.toUpperCase(), 26, C.accent, MONO, 500, `letter-spacing="2"`) +
    lines.map((l, i) => text(60, top + i * lh, l, size, C.ink, SANS, 600)).join("") +
    chipSvg +
    (spec.foot ? text(60, 598, spec.foot, 22, C.muted, MONO, 400) : "") +
    motifSvg(spec, C) +
    `</svg>`
  );
}

/** Motif d'un guide ou d'un article, d'après les mots de son identifiant. Sans correspondance : le registre. */
export function motifFromSlug(slug: string): Motif {
  const rules: [RegExp, Motif][] = [
    [/cotee|bourse|invest|action|financ|levee|^pea-|compte-titres/, "bourse"],
    [/reglement|loi|norme|conform|marquage/, "loi"],
    [/sdk|open-source|code|logiciel/, "code"],
    [/autonom|teleop|pilot/, "signal"],
    [/usine|deploie|production|serie|livraison/, "usine"],
    [/france|europe/, "europe"],
    [/pays|monde|chine/, "monde"],
    [/acheter|achat|commande/, "achat"],
    [/prix|cher|cout|tarif/, "prix"],
    [/quadrupede/, "quadrupede"],
  ];
  return rules.find(([re]) => re.test(slug))?.[1] ?? "registre";
}

const CATEGORY_MOTIF: Record<string, Motif> = {
  "humanoide-bipede": "bipede",
  "humanoide-a-roues": "roues",
  "demi-humanoide": "buste",
  quadrupede: "quadrupede",
};
export const motifFromCategory = (category: string | undefined): Motif => (category && CATEGORY_MOTIF[category]) || "bipede";
