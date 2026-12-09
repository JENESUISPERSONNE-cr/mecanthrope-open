// llms.txt : description factuelle du site pour les moteurs de réponse. Pas d'auto-promotion, pas d'instruction.
import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import { allArticles, articleHref } from "../lib/content.ts";
import { companies, publicFactCount, robots } from "../lib/data.ts";
import { fmtDate } from "../lib/format.ts";
import { TRACKER_IDS, TRACKER_TITLES, isTrackerPublished } from "../lib/trackers.ts";
import { SITE, TOOLS } from "../lib/site.ts";
import { glossaryTerms } from "../lib/glossary.ts";
export const GET: APIRoute = async ({ site }) => {
  const abs = (path: string) => new URL(path, site).href;
  // Seuls les trackers publiés sont cités.
  const trackers = TRACKER_IDS.filter(isTrackerPublished)
    .map((id) => `- [Tracker : ${TRACKER_TITLES[id].title}](${abs(`/trackers/${id}/`)}) : ${TRACKER_TITLES[id].text}\n`)
    .join("");
  const guides = (await getCollection("guides")).sort((a, b) => a.data.title.localeCompare(b.data.title, "fr"));
  const articles = (await allArticles()).slice(0, 20);
  // Le glossaire n'est cité que s'il a des termes.
  const terms = await glossaryTerms();
  const glossary = terms.length > 0 ? `## Glossaire\n${terms.map((t) => `- [${t.data.term}](${abs(`/glossaire/${t.id}/`)}) : ${t.data.short}`).join("\n")}\n\n` : "";
  const text = `# ${SITE.name}

> Média francophone sur les robots humanoïdes et l'IA physique. Base de faits sourcés : ${robots.length} fiches robots, ${companies.length} fiches entreprises, ${publicFactCount} faits, chacun avec l'adresse de sa source et sa date de consultation.

Les contenus sont produits avec l'IA Claude sous la responsabilité d'un directeur de publication humain. Chaque valeur est qualifiée : annoncée, démontrée, livrée, certifiée, ou « non communiqué » quand elle n'est pas publique. Le statut d'un robot (concept, prototype, pilote, précommande, commercialisé) est un classement de la rédaction, selon une grille publiée, et non une déclaration du constructeur. Les prix sont donnés dans la monnaie d'origine, puis convertis en euros avec la date du taux. Les erreurs sont corrigées publiquement.

## Données
- [Registre complet en texte](${abs("/llms-full.txt")}) : un tableau, une ligne par robot
- [Fiches robots](${abs("/robots/")}) : caractéristiques, prix, disponibilité en Europe, livraisons
- [Fiches entreprises](${abs("/entreprises/")}) : pays, financement, cotation, robots
${trackers}- [Données ouvertes](${abs("/donnees/")}) : exports CSV et JSON du registre, sous licence CC BY 4.0

## Guides
${guides.map((g) => `- [${g.data.title}](${abs(`/guides/${g.id}/`)}) : ${g.data.description} (mis à jour le ${fmtDate(g.data.updated_at ?? g.data.published_at)})`).join("\n")}

## Actualités
${articles.map((a) => `- [${a.data.title}](${abs(articleHref(a))}) : ${a.data.description} (${fmtDate(a.data.published_at)})`).join("\n") || "Aucun article publié pour l'instant."}
- [Toutes les actualités](${abs("/actu/")}) et [flux RSS](${abs("/rss.xml")})

${glossary}## Outils
${TOOLS.map((t) => `- [${t.title}](${abs(t.href)}) : ${t.text}`).join("\n")}

## Investir
- [Sociétés cotées et documents officiels](${abs("/investir/")}) : information générale, aucune recommandation

## À propos
- [Méthode et charte](${abs("/methode/")})
- [Corrections](${abs("/corrections/")})
- [Mentions légales](${abs("/mentions-legales/")})
`;
  return new Response(text, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
