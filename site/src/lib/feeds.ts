// Flux RSS et sitemaps, écrits à la main : pas de dépendance, sortie maîtrisée.
import { marked } from "marked";
import { TYPE_LABELS, articleHref, type Article } from "./content.ts";
import { xmlEscape } from "./format.ts";
import { SIGNATURE, SITE } from "./site.ts";

const xml = (body: string) =>
  new Response(`<?xml version="1.0" encoding="UTF-8"?>\n${body}\n`, { headers: { "Content-Type": "application/xml; charset=utf-8" } });

/** Flux RSS 2.0 avec le texte complet de chaque article. */
export function rssResponse(site: URL, articles: Article[], title: string, selfPath: string): Response {
  const abs = (path: string) => new URL(path, site).href;
  const items = articles.slice(0, 50).map((a) => {
    // Le texte repris hors du site garde la mention de production par IA et le lien vers la charte et la méthode.
    const html = `${marked.parse(a.body ?? "", { async: false, gfm: true })}\n<p>${xmlEscape(SIGNATURE)}. <a href="${abs("/methode/")}">Notre charte et notre méthode</a>.</p>`;
    return [
      "    <item>",
      `      <title>${xmlEscape(a.data.title)}</title>`,
      `      <link>${abs(articleHref(a))}</link>`,
      `      <guid isPermaLink="true">${abs(articleHref(a))}</guid>`,
      `      <pubDate>${a.data.published_at.toUTCString()}</pubDate>`,
      `      <category>${xmlEscape(TYPE_LABELS[a.data.type])}</category>`,
      `      <description>${xmlEscape(a.data.description)}</description>`,
      `      <content:encoded><![CDATA[${html.replaceAll("]]>", "]]]]><![CDATA[>")}]]></content:encoded>`,
      "    </item>",
    ].join("\n");
  });
  return xml(
    [
      '<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:atom="http://www.w3.org/2005/Atom">',
      "  <channel>",
      `    <title>${xmlEscape(title)}</title>`,
      `    <link>${abs("/")}</link>`,
      `    <description>${xmlEscape(SITE.description)}</description>`,
      "    <language>fr-FR</language>",
      `    <atom:link href="${abs(selfPath)}" rel="self" type="application/rss+xml" />`,
      ...items,
      "  </channel>",
      "</rss>",
    ].join("\n"),
  );
}

export interface SitemapUrl {
  path: string;
  lastmod?: Date | string | null;
}
export function sitemapResponse(site: URL, urls: SitemapUrl[]): Response {
  const rows = urls.map((u) => {
    const d = u.lastmod ? new Date(u.lastmod) : null;
    const lastmod = d && !Number.isNaN(d.getTime()) ? `<lastmod>${d.toISOString()}</lastmod>` : "";
    return `  <url><loc>${xmlEscape(new URL(u.path, site).href)}</loc>${lastmod}</url>`;
  });
  return xml(['<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', ...rows, "</urlset>"].join("\n"));
}
/** Sitemap d'actualités : articles publiés depuis moins de 48 heures. */
export function newsSitemapResponse(site: URL, articles: Article[], now = new Date()): Response {
  const recent = articles.filter((a) => now.getTime() - a.data.published_at.getTime() < 48 * 3600 * 1000);
  const rows = recent.map((a) =>
    [
      `  <url><loc>${xmlEscape(new URL(articleHref(a), site).href)}</loc>`,
      `    <news:news><news:publication><news:name>${xmlEscape(SITE.name)}</news:name><news:language>fr</news:language></news:publication>`,
      `    <news:publication_date>${a.data.published_at.toISOString()}</news:publication_date><news:title>${xmlEscape(a.data.title)}</news:title></news:news></url>`,
    ].join("\n"),
  );
  return xml(
    ['<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">', ...rows, "</urlset>"].join("\n"),
  );
}
export function sitemapIndexResponse(site: URL, paths: string[]): Response {
  return xml(
    ['<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', ...paths.map((p) => `  <sitemap><loc>${new URL(p, site).href}</loc></sitemap>`), "</sitemapindex>"].join("\n"),
  );
}
export const SITEMAPS = ["/sitemap-actu.xml", "/sitemap-articles.xml", "/sitemap-fiches.xml", "/sitemap-guides.xml"];
