import { describe, expect, it } from "vitest";
import { htmlToText, robotsAllows } from "../scripts/fetch-sources.ts";

describe("robots.txt", () => {
  const robots = "User-agent: *\nDisallow: /api/\nDisallow: /news/*\nAllow: /api/public\n\nUser-agent: ClaudeBot\nDisallow: /";
  it("un groupe qui vise un robot d'Anthropic nous vise aussi", () => {
    expect(robotsAllows(robots, "/products/x2")).toBe(false);
  });
  it("applique la règle la plus précise du groupe *", () => {
    const general = "User-agent: *\nDisallow: /api/\nDisallow: /news/*\nAllow: /api/public";
    expect(robotsAllows(general, "/products/x2")).toBe(true);
    expect(robotsAllows(general, "/api/v1")).toBe(false);
    expect(robotsAllows(general, "/api/public/x")).toBe(true);
    expect(robotsAllows(general, "/news/2026/a")).toBe(false);
  });
  it("un fichier vide autorise tout", () => {
    expect(robotsAllows("", "/x")).toBe(true);
  });
});

describe("texte d'une page", () => {
  it("ignore les scripts et les gabarits masqués", () => {
    const html = "<p>Prix : sur demande</p><template>Texte masqué</template><script>var a='x'</script>";
    expect(htmlToText(html)).toBe("Prix : sur demande");
  });
});

import { robotsRefused, userAgentFor } from "../scripts/fetch-sources.ts";

describe("userAgentFor", () => {
  it("déclare l'en-tête demandé par la SEC sur sec.gov et ses sous-domaines", () => {
    expect(userAgentFor("www.sec.gov")).toContain("Mecanthrope ");
    expect(userAgentFor("data.sec.gov")).toBe(userAgentFor("sec.gov"));
  });
  it("garde l'en-tête du robot ailleurs", () => {
    expect(userAgentFor("example.org")).toContain("MecanthropeBot/1.0");
    expect(userAgentFor("notsec.gov.example.org")).toContain("MecanthropeBot/1.0");
  });
});

describe("robotsRefused", () => {
  const none = { has: () => false };
  it("lit les règles quand robots.txt répond 200", () => {
    expect(robotsRefused(200, none)).toBe(false);
  });
  it("considère qu'il n'y a pas de règle sur un 404 ou un 410", () => {
    expect(robotsRefused(404, none)).toBe(false);
    expect(robotsRefused(410, none)).toBe(false);
  });
  it("n'entre pas quand le site répond par un défi anti-bot", () => {
    expect(robotsRefused(202, none)).toBe(true);
    expect(robotsRefused(200, { has: (n: string) => n === "x-amzn-waf-action" })).toBe(true);
  });
  it("n'entre pas sur un refus ou une erreur", () => {
    for (const s of [401, 403, 429, 500, 503]) expect(robotsRefused(s, none)).toBe(true);
  });
});
