// Ce que montre la couverture de chaque contenu. Uniquement des valeurs déjà publiées sur la page.
import type { CollectionEntry } from "astro:content";
import { TYPE_LABELS, articleHref, type Article } from "./content.ts";
import { type CoverSpec, type Motif, type Tone, motifFromCategory, motifFromSlug } from "./covers.ts";
import { QUOTE, companyName, label, registryPrice, robotById, type Robot } from "./data.ts";
import { fmtDate, fmtDateShort } from "./format.ts";
import { PAGE_COVERS } from "./site.ts";

const plain = (s: string) => s.replace(/[  ]/g, " ");
const amount = (n: number, currency: string) => plain(`${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(n)} ${currency}`);

const CATEGORY_MARK: Partial<Record<Motif, string>> = { bipede: "Bipède", roues: "À roues", buste: "Buste", quadrupede: "Quadrupède" };

export function robotCover(robot: Robot): CoverSpec {
  const price = registryPrice(robot);
  const motif = motifFromCategory(robot.category);
  const height = robot.specs?.height_cm?.value;
  const checked = robot.last_checked_at ?? robot.updated_at;
  return {
    kicker: `Fiche robot · ${companyName(robot.company_id)}`,
    title: robot.name,
    motif,
    mark: CATEGORY_MARK[motif],
    // Grande valeur de l'illustration : le prix public chiffré, quand il est dans la base.
    big: price && price !== QUOTE ? amount(price.amount, price.currency) : undefined,
    heightCm: typeof height === "number" ? height : undefined,
    chips: [label("lifecycle", robot.lifecycle), ...(price === QUOTE ? [QUOTE] : price ? [amount(price.amount, price.currency)] : [])],
    foot: plain(`Vérifiée le ${fmtDateShort(checked)}`),
  };
}

export function guideCover(guide: CollectionEntry<"guides">): CoverSpec {
  return {
    kicker: "Guide",
    tone: "paper",
    mark: "Guide",
    title: guide.data.title,
    motif: motifFromSlug(guide.id),
    foot: plain(`Mis à jour le ${fmtDate(guide.data.updated_at ?? guide.data.published_at)}`),
  };
}

function companyMark(article: Article): string | undefined {
  if (article.data.companies.length !== 1) return undefined;
  const name = companyName(article.data.companies[0]).replace(/\s*\(.*\)$/, "").replace(/,? (Inc\.|SE|GmbH|Ltd\.?|LTD|Technologies|Robotics)$/i, "");
  return name.length >= 2 && name.length <= 9 ? name : undefined;
}

export function articleCover(article: Article): CoverSpec {
  // Le pictogramme est celui de la catégorie du premier robot cité qui a une fiche publiée.
  const robot = article.data.robots.map((id) => robotById.get(id)).find(Boolean);
  const motif: Motif = article.data.type === "flash" ? "fil" : robot ? motifFromCategory(robot.category) : motifFromSlug(article.id);
  return {
    kicker: TYPE_LABELS[article.data.type],
    tone: article.data.type === "flash" ? "accent" : "dark",
    // En filigrane : le nom de l'entreprise quand l'article n'en concerne qu'une et qu'il est court, sinon la rubrique.
    mark: companyMark(article) ?? (article.data.type === "flash" ? "Flash" : "Actu"),
    title: article.data.title,
    motif: motif === "registre" ? "fil" : motif,
    foot: plain(fmtDate(article.data.published_at)),
  };
}

export const pageCover = (kicker: string, title: string, motif: Motif, foot?: string, tone: Tone = "dark"): CoverSpec => ({ kicker, title, motif, foot, tone, mark: kicker });
/** Illustration d'un bandeau de tête : toujours sombre, comme le bandeau. */
export const headArt = (spec: CoverSpec): CoverSpec => ({ ...spec, tone: "dark" });

/** Adresse de l'image de partage (PNG) d'un contenu. */
export const ogPath = {
  site: "/og/site.png",
  robot: (id: string) => `/og/robots/${id}.png`,
  guide: (id: string) => `/og/guides/${id}.png`,
  article: (a: Article) => `/og${articleHref(a).replace(/\/$/, "")}.png`,
  page: (slug: string) => `/og/pages/${slug}.png`,
};

/** Illustration du bandeau de tête d'une page de rubrique. */
export const pageArt = (slug: keyof typeof PAGE_COVERS): CoverSpec => pageCover(PAGE_COVERS[slug].kicker, PAGE_COVERS[slug].title, PAGE_COVERS[slug].motif);
