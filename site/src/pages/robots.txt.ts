import type { APIRoute } from "astro";
import { DEMO, SHOW_ALL } from "../lib/data.ts";
// Décision du 07/12/2026 (DECISIONS.md) : les robots d'indexation des IA sont autorisés.
// La règle générale ci-dessous les couvre ; aucun robot n'est exclu nommément.
const AI_AGENTS = ["GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-SearchBot", "Claude-User", "PerplexityBot", "Perplexity-User", "Google-Extended", "Applebot-Extended", "MistralAI-User", "CCBot"];
export const GET: APIRoute = ({ site }) => {
  const lines = SHOW_ALL
    ? [DEMO ? "# Mode démonstration : données fictives, aucune indexation." : "# Mode brouillon : contenus non validés, aucune indexation.", "User-agent: *", "Disallow: /"]
    : [
        "User-agent: *", "Allow: /", "Disallow: /api/", "",
        "# Moteurs de réponse et assistants : même règle, écrite en clair (DECISIONS.md, 07/12/2026).",
        ...AI_AGENTS.map((a) => `User-agent: ${a}`), "Allow: /", "Disallow: /api/", "",
        `# Description du site pour les moteurs de réponse : ${new URL("/llms.txt", site).href}`,
        `Sitemap: ${new URL("/sitemap-index.xml", site).href}`,
      ];
  return new Response(lines.join("\n") + "\n", { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
