// Images de partage (Open Graph, Google Discover) : la couverture du contenu, en PNG 1200 × 630.
import type { APIRoute, GetStaticPaths } from "astro";
import { getCollection } from "astro:content";
import sharp from "sharp";
import { allArticles } from "../../lib/content.ts";
import { articleCover, guideCover, ogPath, pageCover, robotCover } from "../../lib/cover-specs.ts";
import { coverSvg, type CoverSpec } from "../../lib/covers.ts";
import { robots } from "../../lib/data.ts";
import { PAGE_COVERS } from "../../lib/site.ts";

const strip = (path: string) => path.replace(/^\/og\//, "").replace(/\.png$/, "");

export const getStaticPaths: GetStaticPaths = async () => {
  const entries: [string, CoverSpec][] = [
    ...robots.map((r): [string, CoverSpec] => [ogPath.robot(r.id), robotCover(r)]),
    ...(await getCollection("guides")).map((g): [string, CoverSpec] => [ogPath.guide(g.id), guideCover(g)]),
    ...(await allArticles()).map((a): [string, CoverSpec] => [ogPath.article(a), articleCover(a)]),
    ...Object.entries(PAGE_COVERS).map(([slug, c]): [string, CoverSpec] => [slug === "site" ? ogPath.site : ogPath.page(slug), pageCover(c.kicker, c.title, c.motif)]),
  ];
  return entries.map(([path, spec]) => ({ params: { path: strip(path) }, props: { spec } }));
};

export const GET: APIRoute = async ({ props }) => {
  const png = await sharp(Buffer.from(coverSvg(props.spec as CoverSpec, true))).png({ compressionLevel: 9, palette: true }).toBuffer();
  return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png" } });
};
