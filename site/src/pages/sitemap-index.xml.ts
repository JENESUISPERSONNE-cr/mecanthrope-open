import type { APIRoute } from "astro";
import { SITEMAPS, sitemapIndexResponse } from "../lib/feeds.ts";
export const GET: APIRoute = ({ site }) => sitemapIndexResponse(site as URL, SITEMAPS);
