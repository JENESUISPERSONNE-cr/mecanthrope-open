// Valeurs issues de DECISIONS.md. Toute modification se fait d'abord là-bas.
export const SITE = {
  name: "Mécanthrope",
  tagline: "Les robots humanoïdes, vérifiés à la source",
  description:
    "Tous les robots humanoïdes, leurs prix, leurs livraisons et leur disponibilité en Europe, vérifiés à la source.",
  director: "Arnaud",
  publisher: "Cap Strat",
  publisherAddress: "173 rue de Courcelles, 75017 Paris",
  publisherSiren: "885 304 154",
  host: "OVH SAS",
  email: "capstrat.contact@gmail.com",
  locale: "fr-FR",
} as const;

export const SIGNATURE = `Rédaction ${SITE.name} — contenu produit avec l'IA Claude, sous la responsabilité de ${SITE.director}`;

// Navigation de l'en-tête : docs/09-direction-visuelle.md. La méthode et les corrections sont dans le pied de page.
export const NAV = [
  { href: "/actu/", label: "Actualité" },
  { href: "/robots/", label: "Robots" },
  { href: "/guides/", label: "Guides" },
  { href: "/investir/", label: "Investir" },
  { href: "/outils/", label: "Outils" },
  { href: "/trackers/", label: "Trackers" },
  { href: "/entreprises/", label: "Entreprises" },
] as const;

// Outils : une entrée par outil, reprise par la page /outils/, l'accueil, le sitemap et llms.txt.
export const TOOLS = [
  { slug: "comparateur", href: "/comparer/", title: "Comparateur de robots", text: "Deux robots côte à côte : taille, masse, prix, disponibilité en Europe.", motif: "registre" },
  { slug: "trouver-un-robot", href: "/outils/trouver-un-robot/", title: "Trouver un robot", text: "Filtrer les fiches par catégorie, statut, prix public et constructeur.", motif: "outil" },
  { slug: "convertisseur-de-prix", href: "/outils/convertisseur-de-prix/", title: "Convertisseur de prix", text: "Convertir un prix en euros avec le taux de référence de la BCE, daté.", motif: "prix" },
  { slug: "cout-horaire", href: "/outils/cout-horaire/", title: "Calculateur de coût horaire", text: "Ramener un prix d'achat à un coût par heure d'usage, sur vos hypothèses.", motif: "bourse" },
] as const;

// Couvertures des pages qui ne sont ni une fiche, ni un guide, ni un article.
export const PAGE_COVERS = {
  site: { kicker: "Robots humanoïdes", title: "Chaque robot, chaque prix, chaque livraison. Vérifiés à la source.", motif: "bipede" },
  actu: { kicker: "Actualité", title: "L'actualité des robots humanoïdes, à partir des sources primaires", motif: "fil" },
  robots: { kicker: "Le registre", title: "Robots humanoïdes : toutes les fiches", motif: "registre" },
  guides: { kicker: "Guides", title: "Comprendre, acheter, suivre le marché des robots humanoïdes", motif: "registre" },
  investir: { kicker: "Investir", title: "Robots humanoïdes : les sociétés, leurs places de cotation, leurs documents", motif: "bourse" },
  outils: { kicker: "Outils", title: "Comparer, filtrer, convertir, calculer", motif: "outil" },
  "trouver-un-robot": { kicker: "Outil", title: "Trouver un robot humanoïde", motif: "outil" },
  "convertisseur-de-prix": { kicker: "Outil", title: "Convertisseur de prix en euros", motif: "prix" },
  "cout-horaire": { kicker: "Outil", title: "Calculateur de coût horaire d'un robot", motif: "bourse" },
  trackers: { kicker: "Trackers", title: "Livraisons et financements, chiffre par chiffre", motif: "usine" },
  entreprises: { kicker: "Entreprises", title: "Les constructeurs de robots humanoïdes", motif: "monde" },
} as const;

export const HERO = {
  kicker: "Le registre francophone des robots humanoïdes",
  title: "Chaque robot, chaque prix, chaque livraison. Vérifiés à la source.",
  lede: "Nous distinguons ce qui est annoncé, démontré, livré et certifié. Tout chiffre renvoie à son document d'origine.",
} as const;

// Liens rémunérés de la rubrique Investir. Vide tant que le directeur de publication n'en a pas fourni (règle 9 de CLAUDE.md).
// Dès qu'il y en a un, la mention d'affiliation s'affiche en tête de la rubrique et chaque lien porte rel="sponsored".
/** Où un lien partenaire peut apparaître : pages sur le PEA, sur le compte-titres, ou rubrique Investir. */
export type AffiliatePlacement = "pea" | "compte-titres" | "investir";
export interface AffiliateLink {
  name: string;
  href: string;
  /** Une phrase factuelle : ce que l'intermédiaire propose. Aucune appréciation. */
  text: string;
  /** Autorisation telle que l'intermédiaire l'affiche (régulateur, numéro), relevée sur un registre officiel. */
  regulator?: string;
  placements: AffiliatePlacement[];
}
export const AFFILIATE_LINKS: AffiliateLink[] = [];
