# Legend of the Five Rings RPG, 4th Edition Core Rulebook

English reference data extracted from [the local Core Rulebook](../../../sources/sourcebooks/L5r4-core.pdf). Page fields use printed page numbers. In this PDF, the corresponding image is two pages later.

See the [catalog data guide](../README.md) for conventions when adding sources and for the French seed.

| JSON file                     | Prisma model          | Rows |
| ----------------------------- | --------------------- | ---: |
| `sourcebooks.json`            | `Sourcebook`          |    1 |
| `affiliations.json`           | `Affiliation`         |   27 |
| `families.json`               | `Family`              |   63 |
| `family-profiles.json`        | `FamilyProfile`       |   70 |
| `schools.json`                | `School`              |  100 |
| `school-affiliations.json`    | `SchoolAffiliation`   |  105 |
| `school-family-profiles.json` | `SchoolFamilyProfile` |   79 |
| `techniques.json`             | `Technique`           |  270 |
| `spells.json`                 | `Spell`               |  216 |
| `kihos.json`                  | `Kiho`                |   44 |
| `tattoos.json`                | `Tattoo`              |   20 |
| `katas.json`                  | `Kata`                |   17 |
| `kata-schools.json`           | `KataSchool`          |   33 |
| `character-traits.json`       | `CharacterTrait`      |  131 |

The 100 school records comprise 59 basic schools, 9 advanced schools, and 32 alternate paths, including 5 Rank 1 ronin paths. The [20 Togashi tattoos](tattoos.md) have a separate catalog (13 on p. 115, seven on p. 116). The school retains the exposure and activation rules and grants two choices at each of ranks 1, 3 and 5 (pp. 114–115). Those techniques represent the grants themselves.

Mantis is always active. Ocean gives immediate recovery and replaces the ordinary active tattoo. The book does not specify whether Phoenix interrupts another tattoo. The sheet treats its automatic healing as instantaneous without interruption. Players track both limits in game time. Centipede has no printed distance unit, and its exhaustion applies whenever the effect ends.

## Sources and interpretation

- Clan descriptions and mottos draw on pp. 56–70. The Great Clan profiles and schools are on pp. 105–132. Spider, Minor Clan, Imperial, Brotherhood, and ronin entries are on pp. 211–235. Advanced schools and alternate paths are on pp. 247–257.
- School links describe the book's grouping, named family traditions, and explicitly documented historical associations. A link alone does not determine eligibility. The Imperial grouping includes appointed offices described on pp. 256–257.
- The Kitsune bonus is **Awareness** in the Mantis profile on p. 120 and **Willpower** in the Fox profile on p. 219, although p. 217 describes the latter as a repeat. Each profile preserves the value printed in its own entry. The former Dragon Agasha and Crane Yasuki profiles leave the historical bonus unset. The old and reconstituted Chuda profiles and schools follow their respective entries.
- The Centipede and Wasp use the Moshi and Tsuruchi rules per p. 217. Approximate dates and timeline-dependent options are recorded in context. The Sons of the Pride variant is recorded under the Lion's Pride (p. 249).
- The Brotherhood sects have profiles for catalog selection. Their Trait bonuses come from the schools on pp. 231–233. The ronin options without a school are described in the Ronin affiliation (pp. 233–234).
- Empress Guard can replace either of two ranks. The Champion paths can replace a rank after appointment (p. 256). These paths leave the single rank field unset and retain the conditions in `prerequisites`.
- Starting skills, equipment, and spells are captured in school fields. Named starting spells use the spell slug. Isawa and Chuda choices are element groups. The loader still accepts the original name-based grants.
- Spells use the ordinary spell section on pp. 164–197 and the maho entries on pp. 268–274. The three universal spells each list the four non-Void rings. The spell headings and descriptions include OCR-derived text. Refer to the printed page for descriptive effects and casting exceptions.
- Kata schools on pp. 259–260 are the schools named by the entry. When evaluating access through another bushi school, provide its relevant clan and the clans of the listed schools for the campaign. The book does not specify how to resolve historical or multiple affiliations.
- Advantages and disadvantages come from pp. 145–162. The published subtype of Great Potential is variable. Price rules cover fixed prices, discrete tiers, ranges, rates per rank, Status Rank and verified clan or school adjustments. Entries with special rules that still need adjudication are marked for manual review.
- The descriptions come from OCR with manual corrections. Conditional rules that need interpretation are preserved in English text. The JSON is reference data for display and import.

## Validation

`catalog.ts` exports the Zod-validated JSON as `coreCatalog`. Its collections are checked against Prisma's generated `CreateManyInput` types and use generated enums. The loader also checks IDs, slugs, bibliographic references, spell grants, and school links. IDs are stable within this catalogue. Starting Honor uses a decimal string compatible with Prisma.

```sh
pnpm exec prisma generate --config prisma7.config.ts
node --import tsx prisma/data/l5r-4e-core/catalog.ts
node --import tsx --test src/rules-engine/creation/catalog-rules.test.ts
pnpm typecheck
```

## Catalogue des compétences

[skills.json](skills.json) regroupe les compétences, spécialisations et capacités de maîtrise. Les noms originaux et les slugs sont communs aux deux catalogues d’écoles. Les noms et les résumés français sont des propositions établies à partir de la VO. Les références indiquent les pages imprimées de la VO, principalement les pp. 133–145.

- Chaque membre d’une macro-compétence nommé par le chapitre ou par une école a son propre rang. Les variantes ouvertes, par exemple une connaissance liée à un clan ou une spécialisation de Dressage par animal, demandent un sujet précis et une source ou une validation du MJ avant d’ajouter une option au catalogue. Une liste de spécialisations vide avec le mode `LISTED` indique « aucune ». Le mode `UNSPECIFIED` indique une liste laissée au domaine ou à la source.
- Les catégories, l’appartenance à une macro-compétence et les qualifications pour certains effets sont enregistrées séparément. Ninjutsu (p. 142) appartient aux armes et compte comme compétence dégradante dans les filtres de catégorie. L’usage d’une compétence comme une autre, par exemple Jiujutsu en attaque (p. 140) et Calligraphie pour un effet qui cible Artisan (p. 135), est conservé dans son contexte. L’attribut de certaines compétences est laissé à préciser, comme pour les membres d’Artisanat (p. 143).
- Le catalogue normalise `Lore: Theology` (p. 137) en `Theology` (pp. 113, 123) et `Craft: Tattooing` (Togashi, p. 114) en `Artisan: Tattooing` (p. 135). La théologie garde sa catégorie noble, son groupe Connaissance et ses spécialisations Fortunes (p. 125) et Shintao (p. 231). La migration transfère les relations et conserve les anciennes fiches comme références historiques hors des choix.
- La spécialisation Clan du Lion appartient à Connaissance : histoire (p. 118). Le choix Maho/Kolat de l’école Usagi (p. 221) conserve les deux références et demande une validation de la période. Le critère de The Lion’s Pride retient Art de la guerre au rang 5 et quatre compétences d’armes distinctes au rang 3 (p. 248).
- Le moteur applique les bonus de Réputation de Courtisan et d’Étiquette (pp. 135–136). Les capacités contextuelles restent consultables. La maîtrise générale du rang 10 et les règles générales de spécialisation sont définies une seule fois (p. 133).

[Le chargeur](skill-catalog.ts) convertit les anciens octrois et prérequis EN/FR vers les références du catalogue et valide les choix ouverts avec Zod. [Le seed](../../seed.ts) reprend les écoles déjà en base dans une transaction. Il vérifie leurs données héritées avant d’écrire, et conserve les données normalisées lors des relances. Les champs historiques restent disponibles pour la traçabilité. Les lectures du builder passent par les relations et les critères validés dans [le module de lecture](../../../src/lib/skill-catalog.ts).

## Kiho

[Original entries](kihos.md) and [French translations](fr/kihos.md) follow printed pp. 262–267. Atemi is independent of type. The Great Silence uses its Mystical entry on p. 262 despite the Martial example on p. 261.

The six Brotherhood schools use `additionalOptions.kiho` (pp. 231–233). The Seven Thunders bonus is applied to school rank for the initial element, reconciling pp. 232 and 261. Deferred grants use current rings and the granting school rank. The optional sidebar on p. 266 takes precedence over p. 261 for other monks. Their ×1.5 price is rounded up by project convention. Friend of the Brotherhood (p. 149) affects price only.
