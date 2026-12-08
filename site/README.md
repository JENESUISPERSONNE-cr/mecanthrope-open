# Site

Site statique Astro. Il lit `../data` et `../content` au moment du build et réutilise les scripts de `../scripts` (complétude, conversion de devises, graphiques).

## Commandes (depuis la racine du dépôt)

| Commande | Effet |
|---|---|
| `npm run build` | Construit le site réel dans `site/dist/` et son index de recherche. |
| `npm run preview -w site` | Sert `site/dist/` en local (port 4321). |
| `npm run dev -w site` | Mode développement sur les données réelles. |
| `npm run build:demo -w site` | Construit le site avec les données **fictives** de `site/fixtures/`. |
| `npm run dev:demo -w site` | Mode développement sur les données fictives. |
| `npm run check -w site` | Contrôle des types et des gabarits. |

En mode démonstration, chaque page porte un bandeau, la balise `noindex`, et `robots.txt` interdit tout.

## Gabarits

| Adresse | Fichier | Source des données |
|---|---|---|
| `/` | `src/pages/index.astro` | base + articles |
| `/robots/`, `/robots/<id>/` | `src/pages/robots/` | `data/robots`, analyse dans `content/fiches/<id>.md` |
| `/entreprises/`, `/entreprises/<id>/` | `src/pages/entreprises/` | `data/companies` |
| `/actu/`, `/actu/AAAA/MM/<slug>/` | `src/pages/actu/` | `content/articles` |
| `/guides/`, `/guides/<slug>/` | `src/pages/guides/` | `content/guides` |
| `/trackers/`, `/trackers/livraisons/` | `src/pages/trackers/` | livraisons des fiches robots et entreprises |
| `/comparer/`, `/comparer/<a>-vs-<b>/` | `src/pages/comparer/` | paires de fiches de même catégorie, complètes à 70 % au moins |
| `/glossaire/`, `/glossaire/<slug>/` | `src/pages/glossaire/` | `content/glossaire` |
| `/recherche/` | `src/pages/recherche.astro` | index Pagefind (site construit uniquement) |
| `/methode/` | `src/pages/methode.astro` | partie publique de `docs/04-charte-editoriale.md` |
| `/corrections/` | `src/pages/corrections.astro` | `content/corrections.md` |
| `/mentions-legales/`, `/confidentialite/` | `src/pages/[page].astro` | `content/pages/` |
| `/newsletter/` et suites | `src/pages/newsletter/` | — |

## Référencement

- Données structurées : `WebSite` (accueil), `Product` (fiche robot, `offers` seulement s'il existe un prix public), `Organization`, `NewsArticle`, `Article` (guides), `Dataset` (tracker), `DefinedTerm`, `BreadcrumbList`. Auteur et éditeur sont toujours l'organisation.
- `noindex` : fiche robot de moins de 8 faits, recherche, pages de la newsletter après envoi, pages fixes encore à l'état de projet (champ `notice`).
- Sitemaps : `/sitemap-index.xml` vers `sitemap-actu.xml` (articles de moins de 48 h), `sitemap-articles.xml`, `sitemap-fiches.xml`, `sitemap-guides.xml`.
- Flux RSS complets : `/rss.xml` et un flux par rubrique `/rss/<type>.xml`.
- `robots.txt` autorise tous les robots, y compris ceux des IA (DECISIONS.md), sauf `/api/`. `llms.txt` décrit le site.

## Newsletter (Brevo, double confirmation)

Le formulaire envoie l'adresse en POST à `/api/newsletter`, traité par la fonction Cloudflare Pages `functions/api/newsletter.ts`. La fonction demande à Brevo d'envoyer l'email de confirmation ; le contact n'entre dans la liste qu'après le clic. Le formulaire fonctionne sans JavaScript. En local (`astro preview`), la fonction n'existe pas : le formulaire ne peut être essayé qu'une fois déployé.

Variables à déclarer chez l'hébergeur (la clé comme secret) :

| Variable | Valeur |
|---|---|
| `NEWSLETTER_API_KEY` | clé d'API Brevo |
| `NEWSLETTER_LIST_ID` | numéro de la liste de contacts |
| `NEWSLETTER_DOI_TEMPLATE_ID` | numéro du modèle d'email de double confirmation, qui doit contenir le lien `{{ params.DOIurl }}` |
| `SITE_URL` | adresse publique du site, sans barre finale |

Non vérifié : la réponse de Brevo quand l'adresse est déjà inscrite (la documentation ne le dit pas). Dans ce cas la fonction affiche la page d'erreur.

## Déploiement (à faire par l'humain, rien n'est déployé)

Cloudflare Pages : commande de build `npm run build`, dossier de sortie `site/dist`, dossier des fonctions `site/functions`. La configuration exacte reste à valider lors de la mise en préproduction.

## Version d'Astro

Astro 7.4.14, qui demande Node 22.23.4 ou plus récent. `npm audit` ne signale aucune vulnérabilité (contrôle du 08/12/2026).
