// Fiches robots publiées et indexables (au moins 8 faits), entreprises publiées, comparatifs, trackers publiés.
// `robots` et `companies` sont déjà les listes publiques (lib/data.ts).
import type { APIRoute } from "astro";
import { companies, comparePairs, compareHref, robots } from "../lib/data.ts";
import { sitemapResponse } from "../lib/feeds.ts";
import { TRACKER_IDS, isTrackerPublished, loadTracker } from "../lib/trackers.ts";
export const GET: APIRoute = ({ site }) => {
  const pairs = comparePairs();
  // Une page vide ou en noindex ne figure pas dans le sitemap.
  return sitemapResponse(site as URL, [
    { path: "/robots/" },
    ...robots.filter((r) => r.stats.indexable).map((r) => ({ path: `/robots/${r.id}/`, lastmod: r.updated_at })),
    { path: "/entreprises/" },
    ...companies.map((c) => ({ path: `/entreprises/${c.id}/`, lastmod: c.updated_at })),
    ...(pairs.length > 0 ? [{ path: "/comparer/" }] : []),
    ...pairs.map(([a, b]) => ({ path: compareHref(a, b), lastmod: a.updated_at > b.updated_at ? a.updated_at : b.updated_at })),
    { path: "/trackers/" },
    ...TRACKER_IDS.filter(isTrackerPublished).map((id) => ({ path: `/trackers/${id}/`, lastmod: loadTracker(id).updated_at })),
  ]);
};
