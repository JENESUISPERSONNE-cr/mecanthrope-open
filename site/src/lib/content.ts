import { getCollection, type CollectionEntry } from "astro:content";
import { yearMonth } from "./format.ts";

export type Article = CollectionEntry<"articles">;

export const TYPE_LABELS: Record<Article["data"]["type"], string> = {
  flash: "Flash",
  actu: "Actualité",
  analyse: "Analyse",
  "lecture-document": "Lecture de document",
  science: "Science",
  "verification-demo": "Vérification de démo",
  tracker: "Mise à jour de tracker",
};

export const articleSlug = (a: Article): string => a.data.slug || (a.id.split("/").pop() as string);
export function articleHref(a: Article): string {
  const { year, month } = yearMonth(a.data.published_at);
  return `/actu/${year}/${month}/${articleSlug(a)}/`;
}
/** Articles publiés, du plus récent au plus ancien. */
export async function allArticles(): Promise<Article[]> {
  return (await getCollection("articles")).sort(
    (a, b) => b.data.published_at.getTime() - a.data.published_at.getTime(),
  );
}
