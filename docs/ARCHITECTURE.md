# Architecture — L5R Character Builder

> Périmètre : Legend of the Five Rings, quatrième édition (AEG)  
> Statut : proposition d'architecture normative, à valider par le mainteneur  
> Document produit de référence : `docs/PRODUCT-DESIGN.md`

## 1. Objet du document

Ce document définit l'organisation technique du projet, les responsabilités de ses modules et les règles à respecter lors de toute implémentation ou modification.

L'objectif est de construire une application maintenable par un développeur seul, suffisamment modulaire pour évoluer, mais sans introduire de complexité avant qu'elle ne soit nécessaire.

Les documents de référence ont des responsabilités distinctes :

- `AGENTS.md` : instructions de travail applicables aux agents.
- `docs/PRODUCT-DESIGN.md` : fonctionnalités, comportements attendus et périmètre produit.
- `docs/ARCHITECTURE.md` : organisation du code et décisions techniques.
- `docs/GAME-RULES.md` : règles métier vérifiées, exceptions, sources et exemples.
- `docs/ROADMAP.md` : ordre de réalisation, s'il existe.
- `prisma/schema.prisma` : modèle de persistance effectif (ou schéma réparti si déjà configuré).

En cas de contradiction ou de décision métier manquante, signaler le problème au mainteneur plutôt que d'inventer une règle. Le code existant doit être inspecté avant toute modification ; ce document ne justifie pas à lui seul une réorganisation générale du repository.

Les termes **doit** et **ne doit pas** expriment des contraintes. Les exemples d'arborescence et les outils indiqués comme facultatifs sont des recommandations, non des obligations de créer des fichiers ou d'installer des dépendances.

## 2. Principes d'architecture

Le projet adopte un **monolithe modulaire organisé par fonctionnalités** (feature-based architecture), dans une seule application Next.js et avec une base PostgreSQL.

Principes fondamentaux :

1. **Séparation des responsabilités** : chaque fichier et module possède un rôle identifiable.
2. **Colocation** : placer le code au plus près de la fonctionnalité qui en est responsable.
3. **Source de vérité unique** : ne pas dupliquer les règles, les données persistées ou les statistiques calculées.
4. **Composition** : les pages assemblent des composants et orchestrent le chargement initial ; les composants délèguent les calculs métier.
5. **Logique métier indépendante** : les règles de L5R sont partagées entre navigateur et serveur, sans dépendance d'exécution à l'infrastructure.
6. **Complexité progressive** : une abstraction n'est ajoutée que lorsqu'elle répond à un besoin réel.

Ne pas mettre en place une Clean Architecture, une architecture hexagonale stricte, des microservices, des interfaces pour chaque classe ou un système d'injection de dépendances par principe. La séparation des responsabilités ne nécessite pas de multiplier les couches.

## 3. Stack technique

| Responsabilité                            | Technologie                                                                                   |
| ----------------------------------------- | --------------------------------------------------------------------------------------------- |
| Application web                           | Next.js 16, App Router                                                                        |
| UI                                        | React, TypeScript strict                                                                      |
| Composants et styles                      | shadcn/ui, Tailwind CSS, Lucide                                                               |
| Persistance                               | PostgreSQL, Prisma 7                                                                          |
| Authentification et sessions              | Better Auth                                                                                   |
| Validation des entrées et structures JSON | Zod                                                                                           |
| État de création                          | React Hook Form sur une page, Zustand si plusieurs écrans indépendants partagent le brouillon |
| Cache des données distantes côté client   | TanStack Query, lorsque nécessaire                                                            |
| Formulaires classiques                    | React Hook Form, lorsque pertinent                                                            |
| Tests unitaires et d'intégration          | Vitest, proposé                                                                               |
| Tests de parcours                         | Playwright, proposé                                                                           |
| Gestionnaire de paquets                   | pnpm                                                                                          |

Respecter les versions installées, les conventions existantes et le fichier de verrouillage. Les bibliothèques facultatives ne doivent pas être installées avant d'être utiles. Ne pas remplacer un mécanisme natif de React ou de Next.js par une dépendance sans bénéfice identifié.

Utiliser Prisma avec le générateur moderne `prisma-client` et le chemin de sortie configuré par le projet. Ne pas modifier le générateur ou la configuration Prisma simplement pour correspondre à un exemple de ce document.

## 4. Organisation du repository

Arborescence cible indicative :

```text
.
├── AGENTS.md
├── README.md
├── docs/
│   ├── PRODUCT-DESIGN.md
│   ├── ARCHITECTURE.md
│   ├── GAME-RULES.md
│   └── ROADMAP.md
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   ├── seed.ts
│   └── data/
├── prisma.config.ts
├── public/
├── src/
│   ├── app/
│   │   ├── (public)/
│   │   ├── (auth)/
│   │   ├── (dashboard)/
│   │   ├── api/
│   │   ├── layout.tsx
│   │   └── globals.css
│   ├── components/
│   │   ├── ui/
│   │   ├── layout/
│   │   ├── navigation/
│   │   ├── forms/
│   │   ├── feedback/
│   │   └── shared/
│   ├── features/
│   │   ├── auth/
│   │   ├── catalog/
│   │   ├── character/
│   │   ├── character-builder/
│   │   ├── character-sheet/
│   │   └── progression/       # ultérieurement
│   ├── rules-engine/
│   │   ├── creation/
│   │   ├── requirements/
│   │   ├── effects/
│   │   ├── experience/
│   │   ├── statistics/
│   │   ├── progression/       # ultérieurement
│   │   └── types.ts
│   ├── lib/
│   │   ├── prisma.ts
│   │   ├── auth.ts
│   │   ├── auth-client.ts
│   │   └── utils.ts
│   ├── hooks/
│   ├── config/
│   ├── types/
│   └── generated/
│       └── prisma/
└── tests/
    ├── integration/
    └── e2e/
```

Ne créer que les dossiers et fichiers réellement nécessaires. Les modules futurs ne doivent pas être implémentés par anticipation.

| Dossier         | Responsabilité                                            |
| --------------- | --------------------------------------------------------- |
| `app/`          | Routage, entrées HTTP, layouts et composition             |
| `components/`   | Composants graphiques transversaux                        |
| `features/`     | Fonctionnalités et orchestration propres à un domaine     |
| `rules-engine/` | Règles de L5R et calculs purs                             |
| `lib/`          | Infrastructure technique et intégrations                  |
| `hooks/`        | Hooks génériques sans logique propre à une fonctionnalité |
| `config/`       | Configuration globale ; pas de règles de jeu implicites   |
| `types/`        | Types réellement transversaux                             |
| `generated/`    | Code généré, jamais modifié manuellement                  |
| `prisma/`       | Schéma, migrations et données de référence initiales      |
| `public/`       | Ressources statiques autorisées à la diffusion            |

## 5. Organisation par fonctionnalités

Une fonctionnalité regroupe ses composants, ses hooks, son état, ses accès aux données et ses types spécifiques.

Responsabilités des principales fonctionnalités :

- `auth` : parcours de connexion, inscription et gestion du compte.
- `catalog` : récupération, validation, transformation et distribution du référentiel.
- `character` : lecture, création, sauvegarde, duplication, suppression et autorisations des personnages.
- `character-builder` : expérience interactive de création, navigation, choix et état du brouillon.
- `character-sheet` : présentation de la fiche et, ultérieurement, impression ou export.
- `progression` : parcours de progression après création, lorsqu'il sera demandé.

Le moteur de règles reste à part. Il ne faut pas le dupliquer dans chaque fonctionnalité.

Exemple pour le character builder :

```text
features/character-builder/
├── components/
│   ├── character-builder.tsx
│   ├── navigation/
│   │   └── builder-navigation.tsx
│   ├── steps/
│   │   ├── affiliation-step.tsx
│   │   ├── family-step.tsx
│   │   ├── school-step.tsx
│   │   ├── attributes-step.tsx
│   │   └── skills-step.tsx
│   ├── selectors/
│   │   ├── family-selector.tsx
│   │   └── school-selector.tsx
│   └── summary/
│       ├── character-summary.tsx
│       └── experience-summary.tsx
├── hooks/
│   ├── use-available-schools.ts
│   └── use-character-validation.ts
├── store/
│   ├── builder-store.ts
│   └── builder-selectors.ts
├── schemas.ts
└── types.ts
```

Un fichier `types.ts`, `schemas.ts`, `queries.ts` ou `actions.ts` suffit tant que son contenu reste cohérent. Le transformer en dossier seulement lorsqu'il devient nécessaire de distinguer plusieurs responsabilités.

Un module peut appeler un autre module via une fonction ou un type explicitement destiné à cet usage. Les détails internes, particulièrement les stores et l'infrastructure d'une fonctionnalité, ne doivent pas devenir des dépendances arbitraires de tout le projet.

## 6. Pages, layouts et composants

### 6.1. Pages Next.js

Les fichiers `page.tsx` doivent rester courts et déclaratifs. Ils peuvent :

- lire et valider les paramètres de route ;
- vérifier le contexte d'accès et effectuer les redirections ;
- appeler les fonctions serveur de lecture nécessaires ;
- assembler les composants de la page.

Ils ne doivent pas contenir de requête Prisma écrite directement, de formulaire complexe, de calcul métier, de mutation ou de gestion détaillée de l'état du builder.

Exemple illustratif :

```tsx
import { CharacterBuilder } from "@/features/character-builder/components/character-builder";
import { getCreationCatalog } from "@/features/catalog/queries";

export default async function Page() {
  const catalog = await getCreationCatalog();

  return <CharacterBuilder catalog={catalog} />;
}
```

Les layouts gèrent les éléments communs de navigation et de présentation ; les contrôles d'accès effectués à ce niveau ne remplacent jamais les vérifications aux points d'accès aux données et de mutation.

### 6.2. Classement des composants

| Catégorie                                                             | Emplacement                      |
| --------------------------------------------------------------------- | -------------------------------- |
| Primitives UI génériques                                              | `components/ui/`                 |
| Composants transversaux de layout, navigation, formulaire ou feedback | `components/<catégorie>/`        |
| Composants liés à une fonctionnalité                                  | `features/<feature>/components/` |

Les composants d'une fonctionnalité doivent être organisés dans des sous-dossiers cohérents lorsque leur nombre le justifie : `steps/`, `selectors/`, `summary/`, `dialogs/`, etc.

Un composant utilisé uniquement par une fonctionnalité y reste, même s'il est générique en apparence. Un composant purement graphique et effectivement réutilisable par plusieurs domaines peut être remonté dans `components/`.

Ne pas créer un fichier par fragment JSX insignifiant. Extraire un composant lorsqu'il représente une unité de présentation, d'interaction ou de réutilisation identifiable. Ne pas imposer une séparation systématique entre composant de présentation et conteneur.

### 6.3. Serveur et navigateur

- Privilégier les Server Components par défaut.
- Déclarer `"use client"` au niveau de la frontière interactive nécessaire, sans convertir inutilement les pages et layouts.
- Les composants client reçoivent des propriétés sérialisables et utilisent des API ou Server Actions destinées au navigateur.
- Les composants, hooks et stores ne doivent pas importer le client Prisma d'exécution, des secrets ou des modules serveur.
- Marquer les modules d'accès à la DB et aux secrets comme server-only lorsque pertinent.
- Utiliser les primitives shadcn/ui, les styles Tailwind et les tokens de thème existants ; ne pas recopier des variantes de composants sans nécessité.

La logique d'affichage, les événements utilisateur et les états de chargement appartiennent aux composants ou hooks. Les formules et décisions de jeu appartiennent au moteur de règles.

## 7. Accès aux données et opérations serveur

L'organisation suivante est disponible dans chaque fonctionnalité, seulement lorsque nécessaire :

| Fichier        | Responsabilité                                                                      |
| -------------- | ----------------------------------------------------------------------------------- |
| `queries.ts`   | Lecture et projection des données via Prisma                                        |
| `mutations.ts` | Écriture et persistance, transactions si nécessaires                                |
| `actions.ts`   | Server Actions : authentification, autorisation, validation et appel des opérations |
| `service.ts`   | Orchestration de plusieurs opérations ou étapes métier                              |
| `schemas.ts`   | Validation des entrées, DTO et structures spécifiques                               |
| `types.ts`     | Contrats de la fonctionnalité                                                       |
| `dto.ts`       | Transformation en données transférables, si nécessaire                              |

Flux de lecture :

```text
Page serveur → Query → Prisma → PostgreSQL
                    → projection/DTO → composants
```

Flux de sauvegarde :

```text
Composant client
  → Server Action
      → authentification + autorisation + validation
      → service (si nécessaire)
          → rules-engine : validation des choix
          → mutation : persistance via Prisma
      → résultat + revalidation/invalidation utile
```

Une Server Action simple peut appeler directement une mutation ou une fonction serveur responsable de l'opération. Ne pas introduire un service qui ne fait que transférer les arguments à la couche suivante.

Une query ou une mutation peut utiliser Prisma directement. Ne pas ajouter de BaseRepository, de repository générique ou d'interface de persistance systématique.

Les Route Handlers sont réservés aux besoins HTTP réels : intégrations, endpoints nécessaires au chargement client, webhooks ou API publique future. Une page serveur ne doit pas effectuer un appel HTTP à sa propre application lorsqu'elle peut appeler la fonction serveur directement.

Les entrées serveur doivent valider les données provenant du client et retourner des erreurs métier compréhensibles, sans exposer de détails internes, de secrets ou d'erreurs SQL.

## 8. Modèle de données et référentiel

### 8.1. Stockage

PostgreSQL constitue la source de vérité des données publiées et des personnages sauvegardés. Prisma représente le schéma de persistance.

Privilégier :

- les colonnes pour les propriétés stables et communes à une entité ;
- les relations pour les liens entre entités ;
- les enums pour les ensembles fermés et identifiés ;
- les champs JSON pour les structures mécaniques dont la forme varie réellement.

Le modèle de référence envisagé distingue notamment :

- `Affiliation`, `Family`, `FamilyProfile` ;
- `School`, `SchoolAffiliation`, `SchoolFamilyProfile`, `Technique` ;
- `Sourcebook`, puis les compétences, avantages, désavantages, sorts, katas, kihos et équipements.

Le rattachement institutionnel ou historique d'une école ne définit pas à lui seul ses conditions d'accès. Les profils familiaux peuvent varier selon l'affiliation et la période. Les personnages indépendants ne doivent pas se voir imposer une relation artificielle lorsque les règles prises en charge ne l'exigent pas.

Conserver des identifiants stables, des contraintes d'intégrité relationnelle et des références bibliographiques. Les périodes, pages et sources doivent être cohérentes avec l'édition concernée. Les modèles et relations exacts restent ceux du schéma Prisma validé ; ce document ne prescrit pas de migration immédiate.

### 8.2. JSON métier et types

Les prérequis, effets, choix de compétences, d'équipement ou de sorts peuvent être représentés en JSON déclaratif, interprété par le moteur.

- Définir les structures avec des unions discriminées et des schémas Zod.
- Valider les données lors de leur import, de leur publication et à la frontière de lecture pertinente.
- Préférer les références stables aux noms d'affichage.
- Vérifier l'existence des références contenues dans un JSON : une référence dans JSONB n'est pas protégée automatiquement par une clé étrangère SQL.
- Ne pas stocker du code JavaScript à exécuter, des expressions arbitraires ou des chaînes de règles qui devraient être interprétées automatiquement.
- Ne pas chercher à représenter toutes les exceptions de L5R avant d'avoir plusieurs cas vérifiés.

Un effet réellement atypique peut être traité par une fonction métier explicite et testée. Une règle non automatisée doit être identifiée comme telle.

Utiliser les types générés par Prisma pour la persistance et les projections (`GetPayload` lorsque nécessaire). Ne pas les recopier à l'identique. Les contrats du moteur et les DTO publics peuvent être indépendants lorsque leur sémantique ou leur représentation diffère.

### 8.3. Seeds et migrations

Les données de référence initiales peuvent être maintenues dans `prisma/data/` au format JSON versionné dans Git puis importées en base par des seeds validés.

Les seeds doivent être reproductibles et, lorsque possible, idempotents. Ils ne doivent pas écraser les personnages ou les modifications utilisateur. Les droits de diffusion des contenus officiels doivent être vérifiés avant publication.

Toute modification du schéma doit répondre à un besoin identifié. Prévoir la migration et l'impact sur les données existantes. Ne jamais exécuter de reset, de suppression massive ou de commande destructive sur une base partagée ou de production sans autorisation explicite.

Respecter la configuration Prisma 7 existante, notamment la connexion définie côté serveur et le générateur. Ne pas gérer les secrets dans les fichiers de données.

## 9. Chargement du catalogue

### 9.1. Principe

Au démarrage du builder, récupérer les affiliations, profils familiaux, formations initiales et conditions d’accès nécessaires au choix d’origine. Charger ensuite, pour une origine valide, les compétences, techniques, avantages, désavantages et autres options de création pertinentes. Utiliser des projections explicites pour limiter les données transmises.

Le catalogue mécanique doit contenir l'ensemble des dépendances nécessaires pour les calculs qu'il permet. Une donnée absente ne doit pas être interprétée comme une option interdite.

Les catalogues spécialisés (sorts, katas, kihos, équipement détaillé) peuvent être chargés séparément lorsque le besoin est établi. Une restriction de chargement ne constitue jamais une règle d'éligibilité.

### 9.2. Réactivité et cache

Les changements de traits, famille, école, XP ou autres choix ne doivent pas déclencher systématiquement des requêtes serveur. Le moteur filtre et recalcule localement à partir des données déjà disponibles.

- Préférer le chargement initial dans un Server Component lorsque possible.
- Pour le chargement après le choix d’origine, ignorer toute réponse qui ne correspond plus à la sélection courante. Envisager TanStack Query si les besoins de cache et de déduplication le justifient.
- Conserver le catalogue en cache selon sa fréquence de modification, avec une clé adaptée à sa version et, si nécessaire, au contexte de campagne, à la langue et aux sources autorisées.
- Invalider les ressources pertinentes lors d'une publication ou d'une modification.
- Séparer la consultation des textes longs et illustrations du calcul des options si leur poids le justifie.

Ne pas introduire immédiatement de CDN, d'export statique, de pagination ou de système complexe d'invalidation sans avoir mesuré le poids et les performances réels du catalogue. Un catalogue compact chargé en une fois est acceptable.

### 9.3. Frontière de sérialisation

Les données envoyées au navigateur doivent être explicitement sérialisables. Transformer notamment les valeurs Prisma `Decimal` et les dates en représentations adaptées au contrat client. Pour les valeurs décimales de jeu, définir une représentation et une précision stables ; éviter les arrondis implicites.

Ne jamais transmettre des données privées ou des champs internes sous prétexte qu'ils appartiennent à un modèle Prisma. Les DTO peuvent être dérivés de projections existantes sans multiplier les copies de types.

## 10. Moteur de règles

### 10.1. Responsabilités

Le moteur de règles est la composante métier centrale. Il prend en charge :

- la création et la validation du personnage ;
- les prérequis et conditions d'accès ;
- les bonus, effets permanents et choix accordés ;
- les coûts et le bilan d'expérience ;
- les statistiques dérivées ;
- ultérieurement, les mécanismes de progression.

Il est écrit en TypeScript pur. Il ne dépend pas de React, Next.js, Zustand, TanStack Query, Better Auth, Prisma Client d'exécution, du réseau ou de la base de données.

Utiliser des fonctions pures et déterministes, recevant toutes leurs données en paramètres. Les enums et types générés utilisables sans runtime serveur peuvent être utilisés si cela évite une duplication injustifiée.

### 10.2. Contrats et résultats

Exemple de frontière logique, à adapter aux types réellement implémentés :

```ts
export function evaluateCharacter(
  state: TCharacterState,
  catalog: TRulesCatalog,
  context: TRulesContext,
): TCharacterEvaluation {
  // Évaluer les choix, les bonus, le budget et les statistiques.
  // Retourner également les problèmes détectés et leur origine.
}
```

`TRulesContext` représente uniquement le contexte nécessaire aux règles (sources autorisées, phase de création ou progression, éventuelles dérogations explicitement prises en charge). Il ne doit pas contenir une session HTTP ou un objet Prisma.

Le moteur doit pouvoir expliquer ses résultats : identifiant de la règle ou de l'option, origine d'un bonus, coût appliqué, motif d'incompatibilité et choix manquant. Les composants peuvent transformer ces résultats en messages localisés.

Distinguer au minimum :

- prérequis satisfaits ;
- prérequis non satisfaits ;
- prérequis nécessitant une vérification manuelle ;
- données absentes ou règle non prise en charge : ne jamais les considérer comme satisfaites.

La composition des conditions (ET, OU, NON) doit conserver correctement l'incertitude d'une vérification manuelle. En particulier, nier une condition inconnue ne suffit pas à la déclarer vraie.

### 10.3. Recalcul et validation

Le moteur doit reconstruire les valeurs effectives à partir des choix, du catalogue et du contexte. Il ne doit pas accumuler des modifications incrémentales sur les statistiques précédemment calculées.

Un changement d'école ou de famille doit retirer les anciens bonus et réévaluer les conséquences, y compris les choix devenus incompatibles. Les éléments invalides doivent être signalés et ne pas accorder de bénéfices indus.

La proposition produit est de conserver ces choix invalidés temporairement plutôt que de les effacer silencieusement. La politique détaillée de coût et de résolution doit être vérifiée et documentée avant implémentation.

Prévoir des phases de calcul explicites et tester les dépendances entre prérequis, bonus et coûts. En cas de dépendance circulaire ou ambiguë, signaler le problème ; ne pas adopter silencieusement un résultat arbitraire.

Le navigateur utilise ce moteur pour la prévisualisation instantanée. Le serveur exécute les mêmes règles à partir de données fiables avant toute finalisation.

Ne jamais inventer une formule, une limite, un budget, une exception ou mélanger plusieurs éditions. Les sources vérifiées et leurs cas de test relèvent de `GAME-RULES.md`.

## 11. État de l'application et persistance du personnage

| Nature de l'état                                 | Responsable                                          |
| ------------------------------------------------ | ---------------------------------------------------- |
| État local d'un composant                        | React                                                |
| Formulaire autonome                              | React ou React Hook Form                             |
| Choix du personnage en cours de création         | React Hook Form, partagé par les sections du builder |
| Catalogue et ressources distantes                | Données serveur, TanStack Query si nécessaire        |
| Paramètres de navigation et filtres partageables | URL lorsque pertinent                                |
| Personnage enregistré                            | PostgreSQL                                           |
| Statistiques et coûts dérivés                    | Rules Engine                                         |

Le formulaire conserve les décisions de l'utilisateur : identifiants sélectionnés, achats, choix libres, informations narratives et état d'interaction utile. Les choix multiples doivent conserver leur identité et leur contexte lorsqu'ils sont nécessaires à la validation.

Ne pas stocker séparément les anneaux, les bonus effectifs, le total d'XP et les autres valeurs dérivées si celles-ci peuvent être recalculées. Utiliser des sélecteurs et une mémorisation uniquement lorsque cela apporte un bénéfice réel.

Initialiser le formulaire à partir du brouillon ou d’une nouvelle création. Recréer son état lors d’un changement de personnage. Envisager un store Zustand si plusieurs écrans indépendants doivent accéder au même brouillon en mémoire.

Autoriser la sauvegarde d'un brouillon incomplet, sous réserve de données structurellement valides et des droits d'accès. Une incohérence métier peut rester dans un brouillon ; elle ne doit pas permettre une finalisation conforme.

La sauvegarde doit enregistrer les choix nécessaires à la reconstruction de la fiche. Le serveur recalculera les valeurs dérivées plutôt que de faire confiance au bilan fourni par le navigateur.

Les modifications du référentiel ne doivent pas modifier silencieusement un personnage finalisé. Prévoir une stratégie de compatibilité (révision de catalogue et, si nécessaire, snapshot ou maintien des anciennes versions). La décision de persistance détaillée devra être prise avant publication ; ne pas supposer qu'un simple identifiant de version suffit si les anciennes données ne sont plus disponibles.

Les données de progression et l'historique seront définis lorsque la fonctionnalité sera développée. Ne pas construire dès le MVP un système d'event sourcing ou de journal universel.

## 12. Frontières de dépendances

```text
app
 ├── features
 │    ├── components (transversaux)
 │    ├── rules-engine
 │    └── lib (uniquement depuis le code serveur approprié)
 └── components

rules-engine → types et données pures
lib → infrastructure et configuration
```

- `app/` peut importer les fonctionnalités et les composants transversaux.
- Les fonctionnalités peuvent importer leurs propres modules, les composants transversaux et le moteur de règles.
- Les modules serveur d'une fonctionnalité peuvent utiliser les intégrations de `lib/`.
- Les composants UI et les utilitaires génériques ne doivent pas dépendre d'une fonctionnalité métier.
- Le moteur ne doit pas dépendre des fonctionnalités, de leurs stores ou de l'infrastructure.
- Éviter les dépendances circulaires entre fonctionnalités.
- Utiliser les types partagés uniquement lorsqu'ils sont réellement communs.

Préférer les imports directs avec l'alias `@/` lorsque celui-ci est configuré. Ne pas imposer des barrel files `index.ts` systématiques ; ne jamais mélanger exports serveur et navigateur dans un point d'entrée susceptible d'être importé côté client.

## 13. Sécurité et cohérence

Better Auth gère l'authentification et les sessions. Les autorisations métier restent une responsabilité de l'application.

Pour chaque lecture ou modification d'un personnage privé :

1. Identifier l'utilisateur depuis une session vérifiée côté serveur.
2. Vérifier ses droits sur le personnage visé (par défaut, son propriétaire).
3. Valider les données et le contexte transmis.
4. Évaluer les règles métier pertinentes à partir du référentiel fiable.
5. Persister de façon atomique lorsque plusieurs écritures doivent rester cohérentes.

Ne pas accepter un identifiant utilisateur déclaré par le client comme preuve d'identité. Conserver les restrictions d'accès dans les opérations réellement exécutées côté serveur, indépendamment de la visibilité des boutons.

Les brouillons et personnages d'utilisateurs différents doivent rester isolés. Les caches privés ou contextualisés ne doivent pas exposer de données entre utilisateurs. Ne pas intégrer les futures permissions de campagne tant qu'elles ne sont pas définies.

Ne jamais exposer les variables d'environnement privées, journaliser des secrets ou inclure des informations sensibles dans les réponses d'erreur.

## 14. Conventions de développement

| Élément                                         | Convention                                      | Exemple                |
| ----------------------------------------------- | ----------------------------------------------- | ---------------------- |
| Fichiers et dossiers                            | kebab-case                                      | `school-selector.tsx`  |
| Composants React                                | PascalCase                                      | `SchoolSelector`       |
| Fonctions et variables                          | camelCase                                       | `calculateExperience`  |
| Hooks                                           | Préfixe `use`                                   | `useAvailableSchools`  |
| Types et interfaces métier définis manuellement | Préfixe `T`                                     | `TRequirement`         |
| Schémas Zod                                     | camelCase, suffixe `Schema`                     | `requirementSchema`    |
| Constantes globales stables                     | UPPER_SNAKE_CASE                                | `CATALOG_VERSION`      |
| Modèles et enums Prisma                         | PascalCase ; valeurs d'enum en UPPER_SNAKE_CASE | `SchoolCategory.BASIC` |
| Tests unitaires                                 | suffixe `.test.ts` ou `.test.tsx`               | `evaluate.test.ts`     |

- Activer le mode strict TypeScript ; éviter `any`, les assertions arbitraires et les contournements du typage.
- Privilégier les exports nommés, sauf conventions imposées par Next.js ou une bibliothèque.
- Utiliser `import type` pour les imports exclusivement typés.
- Dériver les types des schémas Zod avec `z.infer` lorsque possible, et les types de persistance des projections Prisma.
- Les types générés et ceux de bibliothèques ne sont pas renommés uniquement pour appliquer le préfixe `T`.
- Nommer les fonctions par leur intention, éviter les helpers génériques sans responsabilité identifiable.
- Documenter les décisions inhabituelles, les exceptions vérifiées et les raisons des contraintes. Ne pas commenter des instructions évidentes.
- Respecter le formateur, le linter et les conventions déjà en place.

## 15. Stratégie de tests

Les tests prioritaires portent sur les règles métier et la sécurité, pas sur les détails d'implémentation.

### Tests unitaires

Utiliser Vitest si aucun outil équivalent n'est déjà configuré. Placer les tests à proximité du code testé, notamment dans `rules-engine/`.

Couvrir les prérequis combinés, bonus familiaux et d'école, choix accordés, coûts, statistiques dérivées, limites et exceptions vérifiées.

Tester notamment :

- une évaluation répétée donne le même résultat ;
- changer une famille ou une école retire ses anciens bonus ;
- revenir à un choix précédent ne double ni bonus ni dépenses ;
- les choix gratuits ne sont pas facturés sans règle contraire ;
- une option invalide ou une règle non prise en charge ne passe pas silencieusement ;
- les changements de prérequis produisent un résultat explicable.

### Tests d'intégration

Tester la validation des imports et JSON, les contraintes Prisma, la cohérence des transactions, les opérations de lecture et sauvegarde, les brouillons, les permissions et l'isolation des utilisateurs.

Utiliser une base de test isolée. Aucun test destructif ne doit cibler la base de production.

### Tests de bout en bout

Utiliser Playwright si nécessaire pour les parcours essentiels : création d'un personnage avec les options prises en charge, changement d'école, budget, sauvegarde et reprise d'un brouillon, refus de finalisation invalide, consultation de la fiche.

Les composants shadcn/ui n'ont pas besoin d'être systématiquement retestés. Tester les interactions propres au produit, y compris les états d'erreur et l'accessibilité des parcours essentiels.

### Vérifications avant livraison

Exécuter les scripts existants de lint, vérification TypeScript, tests pertinents et build lorsque la modification le justifie. Après une modification du schéma Prisma, vérifier également la validité du schéma et la génération client.

Exemples selon les scripts configurés :

```bash
pnpm lint
pnpm exec tsc --noEmit
pnpm test
pnpm build
pnpm exec prisma validate
pnpm exec prisma generate
```

Ne pas prétendre avoir exécuté un test qui n'a pas été lancé. Rapporter les échecs, les limitations et les hypothèses restantes.

## 16. Garde-fous contre la sur-ingénierie

L'agent doit :

- privilégier le changement le plus simple qui satisfait le besoin ;
- conserver le fonctionnement et l'organisation existants, sauf justification ;
- ajouter une abstraction lorsqu'il existe une responsabilité distincte ou une duplication significative ;
- traiter les véritables exceptions de L5R progressivement, à partir de sources vérifiées ;
- limiter ses modifications au périmètre demandé.

L'agent ne doit pas :

- créer de dossiers vides, d'interfaces génériques, de services relais ou de repositories systématiques ;
- placer les règles de jeu dans les composants, stores, pages ou actions serveur ;
- dupliquer une formule entre le navigateur et le serveur ;
- stocker plusieurs sources de vérité pour une même statistique ;
- déclencher un fetch pour chaque changement de choix lorsque les données sont déjà disponibles ;
- convertir des composants serveur en composants client sans raison ;
- ajouter une bibliothèque, une migration ou une API REST interne sans nécessité ;
- réorganiser toute l'application pour résoudre une tâche locale ;
- implémenter des fonctionnalités hors MVP sans demande ;
- inventer des règles de jeu, des droits ou des comportements produit non décidés.

## 17. Décisions restant ouvertes

Les points suivants ne sont pas figés par ce document :

- Modèle final des personnages, des achats et des choix conditionnels.
- Liste des écoles et exceptions réellement prises en charge au lancement.
- Stratégie exacte de versionnement du référentiel et conservation des personnages finalisés.
- Politique détaillée des choix invalidés, des dérogations et de leur validation.
- Contexte historique, traduction et références par édition linguistique.
- Format d'export PDF et organisation de la progression.
- Configuration effective des outils facultatifs de test, de formulaire et de cache.

Ne pas trancher ces questions silencieusement lors d'une implémentation sans rapport. Documenter les décisions lorsqu'elles seront prises et mettre à jour le document concerné.

## 18. Checklist de conformité pour une nouvelle fonctionnalité

- [ ] Le comportement attendu est conforme au PRODUCT-DESIGN et au périmètre demandé.
- [ ] Les règles de jeu sont vérifiées dans les sources de quatrième édition.
- [ ] Les fichiers sont placés dans la fonctionnalité responsable.
- [ ] La page assemble les composants et reste lisible.
- [ ] Les calculs métier sont indépendants de React et partagés avec le serveur.
- [ ] Les données distantes, les choix et les valeurs dérivées sont distingués.
- [ ] Les entrées serveur sont validées et les autorisations sont vérifiées.
- [ ] Les lectures, écritures et opérations complexes sont séparées sans couches inutiles.
- [ ] Les tests couvrent les règles et les régressions significatives.
- [ ] Les changements de schéma, dépendances et écarts d'architecture sont justifiés.
- [ ] Les vérifications pertinentes sont exécutées et leur résultat est rapporté.

L'architecture reste un moyen de produire un character builder fiable et agréable, pas une fin en soi.
