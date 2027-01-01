# Données de référence L5R 4e

Ce dossier contient les catalogues versionnés qui servent à alimenter PostgreSQL. Chaque fichier JSON est un tableau de fiches. Le nom du fichier correspond au modèle Prisma ou à la table de liaison indiquée dans le [catalogue du livre de base](l5r-4e-core/README.md).

## Où ranger les données

- `l5r-4e-core/` contient les données de référence issues du livre de base VO. Son [README](l5r-4e-core/README.md) indique les fichiers, les modèles et les pages déjà traitées.
- `l5r-4e-core/fr/` contient les versions françaises disponibles. Conserver les mêmes `id`, `slug`, références, enums et valeurs mécaniques que dans la VO. Traduire les noms, descriptions et libellés d’affichage selon le [glossaire L5R 4e](../../.agents/skills/l5r-translation/references/GLOSSARY.md). Le champ `Sourcebook.language` indique la langue de l’édition citée.
- Pour un supplément ou une autre édition du même ouvrage en 4e, utiliser un dossier dédié et une fiche `Sourcebook` propre à l’édition consultée. Le chargeur actuel est celui du livre de base. Il faut raccorder explicitement un nouveau jeu de données à la validation et à l’import.

## Identifiants, relations et sources

| Champ ou fichier                                        | Convention                                                                                                                                                                                                                                              |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                                                    | Identifiant stable de la fiche. Pour une nouvelle entrée, suivre la convention de sa collection et utiliser le préfixe du livre, comme `l5r-4e-core-spell-sense`.                                                                                       |
| `slug`                                                  | Clé fonctionnelle stable, comme `sense`. Utiliser des minuscules ASCII, des chiffres et des tirets. Vérifier les collisions avec les slugs existants du même modèle avant de choisir celui d’une nouvelle fiche.                                        |
| `sourcebookId` et pages                                 | Utiliser l’identifiant du livre réellement consulté. Reporter la page imprimée et la fin de l’entrée lorsqu’elle s’étend sur plusieurs pages. Le PDF VO du livre de base a un décalage de deux pages. Vérifier ce décalage pour chaque nouveau fichier. |
| `school-affiliations.json`                              | Lien entre une école et une affiliation. Distinguer une affiliation publiée d’une réutilisation historique avec `kind` et le contexte sourcé.                                                                                                           |
| `family-profiles.json` et `school-family-profiles.json` | Un profil relie une famille à une affiliation et à un contexte publié. Le lien avec une école doit employer le même identifiant d’affiliation que le profil.                                                                                            |
| `kata-schools.json`                                     | Une ligne par paire `kataId` et `schoolId` explicitement citée. Le moteur évalue à part les accès indirects liés au clan.                                                                                                                               |
| `startingSpells`                                        | Les attributions nommées utilisent `spellSlug`. Les choix utilisent les entrées discriminées prévues par le [schéma Zod](../../src/rules-engine/creation/catalog-schemas.ts), avec des clés stables pour les groupes d’éléments.                        |

Une relation JSON doit faire référence à une clé stable et être vérifiée par le chargeur. Les clés étrangères PostgreSQL couvrent les relations Prisma. Une école peut contenir un nom traduit et un slug de sort commun aux deux langues.

## Ajouter une source ou de nouvelles fiches

1. Identifier l’ouvrage, son édition, sa langue et ses pages. Utiliser une source autorisée de L5R 4e. Vérifier les noms, valeurs et exceptions sur la page originale si le texte vient de l’OCR. Signaler les données manquantes ou les incohérences avec la référence exacte.
2. Chercher la fiche dans les catalogues actuels avant d’en créer une. Vérifier si l’ouvrage apporte une nouvelle option, une variante ou une réimpression. Documenter le cas avant de décider s’il faut une nouvelle fiche ou une nouvelle référence. Une correction de nom ou une traduction conserve les identifiants.
3. Mapper les données vers les [modèles Prisma](../schema.prisma) déjà présents. Utiliser les colonnes pour les champs communs, les tables de liaison pour les références et le JSON typé pour les choix, prérequis, effets ou tarifs variables. Les enums et les discriminants doivent respecter la casse du schéma.
4. Comparer les règles à celles du livre de base avant d’étendre un contrat. Conserver en description les effets qui demandent un jugement. Pour les règles que le créateur doit vérifier et dont le résultat dépend du MJ, employer la validation manuelle prévue par le contrat. Consigner la référence et le motif dans le README du jeu de données.
5. Valider les fichiers avec Zod et vérifier les références, les plages de pages et les doublons. Ajouter un test unitaire pour toute mécanique ajoutée au moteur. Une extension qui tient dans les modèles actuels demande seulement de nouvelles données.

## Vérifier et importer

Depuis la racine du dépôt, ces commandes valident le schéma et le catalogue et exécutent les tests, sans écrire en base.

```sh
pnpm exec prisma validate --config prisma7.config.ts
pnpm exec prisma generate --config prisma7.config.ts
node --import tsx prisma/data/l5r-4e-core/catalog.ts
node --import tsx prisma/data/l5r-4e-core/fr/catalog.ts
node --import tsx --test src/rules-engine/creation/*.test.ts
pnpm lint
pnpm typecheck
```

Le [seed](../seed.ts) importe les quatorze fichiers de `l5r-4e-core/fr/`, y compris les sorts, les kiho, les tatouages, les katas, leurs liens avec les écoles, les avantages et les désavantages. Le [chargeur français](l5r-4e-core/fr/catalog.ts) exige les quatorze fichiers. Les slugs des attributions de sorts sont résolus dans le catalogue français.

Pour une base dont l’historique est géré par ces migrations, appliquer les migrations puis lancer le seed. Les deux commandes ciblent la base configurée par `DATABASE_URL`.

```sh
pnpm exec prisma migrate deploy --config prisma7.config.ts
pnpm exec prisma db seed --config prisma7.config.ts
```

L’import s’exécute dans une transaction. Il affiche pour chaque table le nombre de fiches du fichier et le nombre réellement inséré. Le seed charge aussi les compétences du livre de base et reprend les octrois et prérequis de compétences des écoles existantes dans la même transaction. Une relance préserve les fiches déjà présentes et les relations déjà reprises. Pour traduire des fiches VO déjà importées ou appliquer une correction à des données existantes, préparer une mise à jour ciblée.

## Kiho

Après la migration `9_zzz_kihos`, utiliser `pnpm db:seed` pour le catalogue complet ou `pnpm db:seed:kihos` pour compléter un catalogue français existant. Le second script vérifie les 44 entrées sans écraser une fiche divergente.

## Tatouages

Après la migration `9_zzzz_tattoos`, lancer `pnpm db:seed:tattoos` sur un catalogue français existant, ou `pnpm db:seed` sur une base neuve. La transaction compare les options Togashi à la version française d’origine (empreinte du JSON trié), vérifie les 20 fiches puis remplace uniquement la clé `tattoos`. Une divergence annule l’import. Comparer les textes locaux aux sources avant toute reprise.

Sur une base locale jetable migrée et peuplée, `TEST_TATTOOS=1 node --import tsx --test src/features/character-sheet/tattoos.integration.test.ts` crée des données de test. Définir explicitement `DATABASE_URL` vers cette base sur 127.0.0.1.
