import { describe, expect, it } from "vitest";
import { ficheIds, publishedCompanies, publishedRobots, showDrafts, trackerPublished, trackerVisible } from "../site/src/lib/publication.ts";
import { makeRoot } from "./helpers.ts";

// Données fictives : aucun de ces robots n'existe.
const robots = [
  { id: "robot-a", company_id: "societe-a" },
  { id: "robot-b", company_id: "societe-a" },
  { id: "robot-c", company_id: "societe-b" },
];
const companies = [{ id: "societe-a" }, { id: "societe-b" }, { id: "societe-c" }];

describe("porte de publication : robots", () => {
  it("ne garde que les robots dont la fiche validée existe", () => {
    expect(publishedRobots(robots, new Set(["robot-a"])).map((r) => r.id)).toEqual(["robot-a"]);
  });

  it("ne publie rien quand aucune fiche n'existe", () => {
    expect(publishedRobots(robots, new Set())).toEqual([]);
  });

  it("ignore une fiche sans robot correspondant dans la base", () => {
    expect(publishedRobots(robots, new Set(["robot-inconnu"]))).toEqual([]);
  });

  it("affiche tout quand les brouillons sont demandés", () => {
    expect(publishedRobots(robots, new Set(), true)).toHaveLength(3);
  });
});

describe("porte de publication : entreprises", () => {
  it("ne garde que les entreprises qui ont au moins un robot publié", () => {
    const pub = publishedRobots(robots, new Set(["robot-b"]));
    expect(publishedCompanies(companies, pub).map((c) => c.id)).toEqual(["societe-a"]);
  });

  it("ne publie aucune entreprise sans robot publié", () => {
    expect(publishedCompanies(companies, [])).toEqual([]);
  });

  it("affiche tout quand les brouillons sont demandés", () => {
    expect(publishedCompanies(companies, [], true)).toHaveLength(3);
  });
});

describe("fiches validées lues sur le disque", () => {
  it("lit les identifiants de content/fiches, sans les fichiers en « _ » ni les autres extensions", () => {
    const root = makeRoot({
      "content/fiches/robot-a.md": "---\nrobot: robot-a\n---\n",
      "content/fiches/_modele.md": "",
      "content/fiches/notes.txt": "",
      "content/fiches/sous-dossier/robot-z.md": "",
    });
    expect([...ficheIds(`${root}/content`)]).toEqual(["robot-a"]);
  });

  it("renvoie un ensemble vide si le dossier n'existe pas", () => {
    expect(ficheIds(makeRoot({}) + "/content").size).toBe(0);
  });
});

describe("SHOW_DRAFTS", () => {
  it("n'est actif que pour la valeur 1", () => {
    expect(showDrafts({ SHOW_DRAFTS: "1" })).toBe(true);
    expect(showDrafts({ SHOW_DRAFTS: "0" })).toBe(false);
    expect(showDrafts({ SHOW_DRAFTS: "true" })).toBe(false);
    expect(showDrafts({})).toBe(false);
  });
});

describe("trackers", () => {
  it("n'est publié qu'avec published: true", () => {
    expect(trackerPublished({ published: true })).toBe(true);
    expect(trackerPublished({ published: false })).toBe(false);
    expect(trackerPublished({})).toBe(false);
    expect(trackerPublished({ published: "true" })).toBe(false);
    expect(trackerPublished(undefined)).toBe(false);
  });

  it("un tracker non publié n'est visible qu'en mode brouillon", () => {
    expect(trackerVisible({}, false)).toBe(false);
    expect(trackerVisible({}, true)).toBe(true);
    expect(trackerVisible({ published: true }, false)).toBe(true);
  });
});

import { pageFactCount } from "../site/src/lib/publication.ts";

describe("pageFactCount", () => {
  const known = (id: string) => id !== "inconnu";
  it("compte les faits de la fiche et du texte sans doublon", () => {
    expect(pageFactCount(["a", "b"], ["b", "c"], known)).toBe(3);
  });
  it("ignore un fait inconnu de la base", () => {
    expect(pageFactCount(["a"], ["inconnu"], known)).toBe(1);
  });
});
