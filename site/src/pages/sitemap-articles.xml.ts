import type { APIRoute } from "astro";
import { allArticles, articleHref } from "../lib/content.ts";
import { sitemapResponse } from "../lib/feeds.ts";
export const GET: APIRoute = async ({ site }) =>
  sitemapResponse(site as URL, [
    { path: "/actu/" },
    ...(await allArticles()).map((a) => ({ path: articleHref(a), lastmod: a.data.updated_at ?? a.data.published_at })),
  ]);
