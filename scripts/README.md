# Scripts

Écrits en TypeScript, lancés directement par Node (22.18 ou plus récent), sans étape de compilation.
Installation : `npm ci`. Tout lancer : `npm run check`.

| Commande | Script | Rôle |
|---|---|---|
| `npm run validate` | `validate.ts` | Valide `data/facts`, `data/robots`, `data/companies` contre `data/schema/`, puis les références : identifiants uniques, fiche = nom de fichier, tout `fact` cité existe, `company_id` et `robots` pointent vers une fiche. |
| `npm run check:annotations` | `check-annotations.ts` | Toute annotation `[^f:ID]` et toute entrée `facts` du frontmatter pointe vers un fait existant et non remplacé. Dans `drafts/`, les deux listes doivent coïncider. |
| `npm run check:numbers` | `check-numbers.ts` | Dans `drafts/`, toute phrase, puce ou ligne de tableau contenant un nombre porte une annotation de fait. |
| `npm run completeness` | `completeness.ts` | Complétude des fiches robots, nombre de faits, indexable ou non, complète ou non. `-- --write` inscrit `completeness` dans les fiches. |
| `npm run rates:fetch` | `currency.ts fetch` | Télécharge les taux de référence de la BCE et les enregistre dans `data/rates/AAAA-MM-JJ.json`. `-- --date AAAA-MM-JJ` pour un jour des 90 derniers. |
| `npm run convert -- 16000 USD` | `currency.ts convert` | Convertit en euros avec le dernier taux enregistré à la date demandée (`--date`) ou avant. Rend le taux, sa date et sa source. |
| `npm run chart -- spec.json sortie.svg` | `charts.ts` | Génère un graphique SVG (barres ou courbe) depuis un fichier de données. La source est obligatoire. |
| `npm run export:public -- <dossier>` | `export-public.ts` | Écrit dans `<dossier>` la copie publique du dépôt (`mecanthrope-open`) : code, contenus publiés, robots qui ont une fiche validée, faits cités, sans notes ni commentaires internes. Gabarits de licence et de README dans `export-public/`. Outil du dépôt de travail : il ne sort pas dans la copie. Lancé à chaque fusion sur `main` par `.github/workflows/copie-publique.yml`. |
| `npm test` | `tests/` | Tests des scripts. |

Tous les scripts de contrôle acceptent `--root <dossier>` et sortent avec le code 1 s'il y a un écart.

## Conventions à connaître

- **Fichiers ignorés par les contrôles éditoriaux** : `drafts/_*.md` (listes de travail) et `content/corrections.md`.
- **Chiffres sans annotation** : les titres, le frontmatter, la section « Sources », les adresses web et les noms de modèles (G1, H1-2, et tout nom ou alias d'une fiche) ne sont pas contrôlés. Les nombres en toutes lettres ne sont pas détectés. Une phrase à deux nombres passe avec une seule annotation : le contrôle fin reste celui du vérificateur.
- **Complétude** : 26 champs suivis (12 caractéristiques, 5 champs Europe, 9 autres). Une fiche est indexable à partir de 8 faits distincts. Elle est « complète » avec 8 faits dont : `lifecycle_fact`, une dimension physique (taille, masse ou charge utile), une information de prix, une information de disponibilité (`sold_in_eu`, distributeur, livraison, ou prix public ou de précommande).
- **Absence de prix public** : le schéma de fiche ne permet pas de l'écrire. Convention : un fait dont `attribute` vaut `price_disclosed` et `value` vaut `false`, sourcé comme les autres.
- **Taux de change** : seuls les taux enregistrés dans `data/rates/` sont utilisés. La conversion échoue plutôt que d'utiliser un taux postérieur à la date demandée. Aucun taux n'est écrit dans le code.
- **Graphiques** : une seule série, axe partant de zéro, valeurs négatives refusées. `theme: "light"` fige le mode clair pour les images de partage ; par défaut le SVG suit le mode du lecteur.
