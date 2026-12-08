// Un flux par rubrique : /rss/actu.xml, /rss/analyse.xml, etc.
import type { APIRoute } from "astro";
import { TYPE_LABELS, allArticles, type Article } from "../../lib/content.ts";
import { rssResponse } from "../../lib/feeds.ts";
import { SITE } from "../../lib/site.ts";
export const getStaticPaths = () => Object.keys(TYPE_LABELS).map((type) => ({ params: { type } }));
export const GET: APIRoute = async ({ site, params }) => {
  const type = params.type as Article["data"]["type"];
  const articles = (await allArticles()).filter((a) => a.data.type === type);
  return rssResponse(site as URL, articles, `${SITE.name} — ${TYPE_LABELS[type]}`, `/rss/${type}.xml`);
};
