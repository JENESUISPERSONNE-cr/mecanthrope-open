// Porte de publication : ce qui a le droit d'apparaître sur le site public.
// Fonctions pures, sans lecture de la base : elles se testent seules (tests/publication.test.ts).
import { existsSync, readdirSync } from "node:fs";
import { basename, join } from "node:path";

/** SHOW_DRAFTS=1 affiche tout, pour le travail local. Jamais en production. */
export const showDrafts = (env: Record<string, string | undefined> = process.env): boolean => env.SHOW_DRAFTS === "1";

/**
 * Identifiants des fiches validées : un fichier content/fiches/<id>.md par robot publié.
 * Les fichiers qui commencent par « _ » sont ignorés, comme dans les collections du site.
 */
export function ficheIds(contentRoot: string): Set<string> {
  const dir = join(contentRoot, "fiches");
  if (!existsSync(dir)) return new Set();
  return new Set(
    readdirSync(dir, { withFileTypes: true })
      .filter((e) => e.isFile() && e.name.endsWith(".md") && !e.name.startsWith("_"))
      .map((e) => basename(e.name, ".md")),
  );
}

/**
 * Nombre de faits sourcés d'une page de fiche : ceux de la fiche de données et ceux du texte validé, sans doublon.
 * Un fait inconnu de la base ne compte pas. La page est proposée aux moteurs à partir de `min` faits.
 */
export function pageFactCount(cardFacts: Iterable<string>, textFacts: Iterable<string>, known: (id: string) => boolean): number {
  return new Set([...cardFacts, ...textFacts].filter(known)).size;
}

/** Un robot est public si sa fiche validée existe. Avec `all`, tout est affiché. */
export function publishedRobots<R extends { id: string }>(robots: R[], fiches: ReadonlySet<string>, all = false): R[] {
  return all ? robots : robots.filter((r) => fiches.has(r.id));
}

/** Une entreprise est publique si au moins un de ses robots est publié. Avec `all`, tout est affiché. */
export function publishedCompanies<C extends { id: string }>(companies: C[], publicRobots: { company_id: string }[], all = false): C[] {
  if (all) return companies;
  const withRobot = new Set(publicRobots.map((r) => r.company_id));
  return companies.filter((c) => withRobot.has(c.id));
}

/** Un tracker est publié si son fichier porte `published: true`. Absent ou faux : non publié. */
export const trackerPublished = (tracker: { published?: unknown } | undefined): boolean => tracker?.published === true;
/** La page d'un tracker est générée s'il est publié, ou si tout est affiché. */
export const trackerVisible = (tracker: { published?: unknown } | undefined, all = false): boolean => all || trackerPublished(tracker);

/**
 * NEWSLETTER_ENABLED=1 affiche le formulaire d'inscription. Sans lui, aucun formulaire :
 * l'inscription demande un service d'envoi configuré par l'humain, et un formulaire qui n'envoie rien tromperait le lecteur.
 */
export const newsletterEnabled = (env: Record<string, string | undefined> = process.env): boolean => env.NEWSLETTER_ENABLED === "1";
