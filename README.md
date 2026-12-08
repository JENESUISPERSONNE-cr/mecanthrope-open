# Mécanthrope — données ouvertes et code du site

[Mécanthrope](https://mecanthrope.fr) est un média francophone sur les robots humanoïdes et l'IA physique. Ce dépôt contient sa base de faits sourcés, les contenus publiés et le code qui les contrôle et construit le site.

*English summary: open, sourced, French-language dataset on humanoid robots (specs, prices, availability, companies), with the validation scripts and the static site that publishes it. Code under MIT, data and content under CC BY 4.0.*

Le média est produit avec l'IA Claude, sous la responsabilité d'un directeur de publication humain. La méthode est décrite sur https://mecanthrope.fr/methode/.

## Ce que contient ce dépôt

| Chemin | Contenu |
|---|---|
| `data/facts/` | Faits atomiques (JSON Lines) : valeur, statut, adresse de la source, extrait, date de consultation |
| `data/robots/`, `data/companies/` | Fiches structurées ; chaque valeur renvoie à l'identifiant d'un fait |
| `data/trackers/` | Séries publiées : livraisons, financement |
| `data/schema/` | Schémas JSON qui font foi |
| `data/sources.yaml` | Sources suivies et règles de collecte (robots.txt) |
| `content/` | Fiches, articles et guides publiés sur le site |
| `scripts/`, `tests/` | Contrôles : schémas, annotations de faits, devises, graphiques |
| `site/` | Site statique (Astro) |

Ce dépôt est une copie publique, mise à jour depuis un dépôt de travail. Il ne contient que ce que le site publie : les brouillons, les signaux de veille et les faits non rattachés à un contenu publié n'y figurent pas.

## Utiliser

Node 22 ou plus récent.

```bash
npm ci
npm run check    # types, tests, schémas, annotations
npm run build    # construit le site dans site/dist/
```

Les mêmes données sont proposées en CSV et JSON sur https://mecanthrope.fr/donnees/.

## Lire un fait

```json
{"id": "f-20261208-g1wgt1", "subject_type": "robot", "subject_id": "unitree-g1", "attribute": "weight_kg", "value": 35, "unit": "kg", "status": "annonce", "source_url": "https://www.unitree.com/g1", "source_excerpt": "Weight with battery About 35kg", "retrieved_at": "2026-12-08T10:00:00+01:00"}
```

Le champ `status` distingue ce qui est annoncé, déclaré par le constructeur, démontré, livré, certifié ou estimé par un tiers. Une donnée absente n'est pas estimée.

## Signaler une erreur

Ouvrez un ticket sur ce dépôt ou écrivez à capstrat.contact@gmail.com, avec l'adresse de la page et la source qui contredit le fait. Les corrections sont datées et publiées sur https://mecanthrope.fr/corrections/.

## Licences

- Code (`scripts/`, `tests/`, `site/` et fichiers de configuration) : [MIT](LICENSE).
- Données et contenus : [CC BY 4.0](LICENSE-DATA.md), à condition de citer Mécanthrope.
