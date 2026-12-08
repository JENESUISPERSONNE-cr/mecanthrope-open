import type { APIRoute } from "astro";
import { allArticles } from "../lib/content.ts";
import { newsSitemapResponse } from "../lib/feeds.ts";
export const GET: APIRoute = async ({ site }) => newsSitemapResponse(site as URL, await allArticles());
