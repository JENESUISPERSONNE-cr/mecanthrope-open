// Glossaire : accès commun aux termes publiés, et lien d'un libellé du site vers sa définition quand elle existe.
import { getCollection, type CollectionEntry } from "astro:content";
export type Term = CollectionEntry<"glossaire">;
const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
let cache: Promise<Term[]> | undefined;
/** Termes publiés, par ordre alphabétique. */
export const glossaryTerms = (): Promise<Term[]> =>
  (cache ??= getCollection("glossaire").then((terms) => terms.sort((a, b) => a.data.term.localeCompare(b.data.term, "fr"))));
/** Adresse de la définition d'un libellé (« commercialisé », « non communiqué »…), ou rien si le glossaire ne le définit pas. */
export async function glossaryHref(text: string | undefined): Promise<string | undefined> {
  if (!text) return undefined;
  const key = norm(text);
  const hit = (await glossaryTerms()).find((t) => norm(t.data.term) === key || norm(t.id) === key);
  return hit ? `/glossaire/${hit.id}/` : undefined;
}
