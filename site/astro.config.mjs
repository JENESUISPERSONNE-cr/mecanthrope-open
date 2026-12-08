import { defineConfig } from "astro/config";

// SITE_URL permet de construire une préproduction sur un autre domaine.
export default defineConfig({
  site: process.env.SITE_URL || "https://mecanthrope.fr",
  trailingSlash: "always",
  build: { format: "directory" },
  // Les scripts du dépôt (../scripts) sont réutilisés par le site.
  vite: { server: { fs: { allow: [".."] } } },
});
