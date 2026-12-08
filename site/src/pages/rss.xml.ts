import type { APIRoute } from "astro";
import { allArticles } from "../lib/content.ts";
import { rssResponse } from "../lib/feeds.ts";
import { SITE } from "../lib/site.ts";
export const GET: APIRoute = async ({ site }) => rssResponse(site as URL, await allArticles(), `${SITE.name} — actualités`, "/rss.xml");
