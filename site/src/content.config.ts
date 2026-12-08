import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

// En mode démonstration, les contenus éditoriaux viennent de site/fixtures (fictifs).
const root = process.env.MECANTHROPE_FIXTURES === "1" ? "./fixtures/content" : "../content";
const md = (dir: string, base = root) => glob({ pattern: "**/[^_]*.md", base: `${base}/${dir}` });

const image = z
  .object({ path: z.string(), alt: z.string(), credit: z.string(), license: z.string() })
  .partial()
  .optional();
const editorial = {
  title: z.string().min(1),
  description: z.string().min(1),
  published_at: z.coerce.date(),
  updated_at: z.coerce.date().nullish(),
  robots: z.array(z.string()).default([]),
  companies: z.array(z.string()).default([]),
  facts: z.array(z.string()).default([]),
  sensitive: z.boolean().default(false),
  sensitive_reasons: z.array(z.string()).default([]),
  affiliate: z.boolean().default(false),
  sponsored: z.boolean().default(false),
  image,
  ai_disclosure: z.literal(true),
};

export const collections = {
  articles: defineCollection({
    loader: md("articles"),
    schema: z.object({
      ...editorial,
      slug: z.string().optional(),
      type: z.enum(["flash", "actu", "analyse", "lecture-document", "science", "verification-demo", "tracker"]),
      signal: z.string().nullish(),
    }),
  }),
  guides: defineCollection({ loader: md("guides"), schema: z.object(editorial) }),
  glossaire: defineCollection({
    loader: md("glossaire"),
    schema: z.object({
      term: z.string().min(1),
      short: z.string().min(1),
      updated_at: z.coerce.date(),
      facts: z.array(z.string()).default([]),
    }),
  }),
  // Paragraphe d'analyse d'une fiche robot : content/fiches/<id du robot>.md
  fiches: defineCollection({
    loader: md("fiches"),
    schema: z.object({ robot: z.string(), updated_at: z.coerce.date(), facts: z.array(z.string()).default([]) }),
  }),
  // Pages fixes (mentions légales, confidentialité) : toujours les vraies, jamais les fictives.
  pages: defineCollection({
    loader: md("pages", "../content"),
    schema: z.object({ title: z.string(), description: z.string(), updated_at: z.coerce.date(), notice: z.string().optional() }),
  }),
};
