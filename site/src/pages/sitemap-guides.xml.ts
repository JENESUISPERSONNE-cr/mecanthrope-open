// Guides, glossaire et pages de référence.
import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import { sitemapResponse } from "../lib/feeds.ts";
import { TOOLS } from "../lib/site.ts";
export const GET: APIRoute = async ({ site }) =>
  sitemapResponse(site as URL, [
    { path: "/" },
    { path: "/guides/" },
    ...(await getCollection("guides")).map((g) => ({ path: `/guides/${g.id}/`, lastmod: g.data.updated_at ?? g.data.published_at })),
    { path: "/glossaire/" },
    ...(await getCollection("glossaire")).map((t) => ({ path: `/glossaire/${t.id}/`, lastmod: t.data.updated_at })),
    { path: "/investir/" },
    { path: "/outils/" },
    ...TOOLS.filter((t) => t.href.startsWith("/outils/")).map((t) => ({ path: t.href })),
    { path: "/donnees/" },
    { path: "/methode/" },
    { path: "/corrections/" },
    { path: "/newsletter/" },
    // Les pages fixes encore à l'état de projet (champ notice) sont en noindex et restent hors sitemap.
    ...(await getCollection("pages")).filter((p) => !p.data.notice).map((p) => ({ path: `/${p.id}/`, lastmod: p.data.updated_at })),
  ]);
