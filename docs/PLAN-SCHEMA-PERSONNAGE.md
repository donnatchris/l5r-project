# Schéma de données du personnage L5R 4e

Proposer un modèle qui permet à un utilisateur de retrouver ses personnages, de reconstruire une fiche complète et de comprendre chaque dépense ou gain d’expérience.

## Périmètre

- Propriétaire, identité, affiliation, profil familial, école et choix de création.
- Traits, compétences, spécialisations, avantages, désavantages, techniques, sorts, katas et autres options prises en charge. La fiche inclut aussi l’équipement, les ressources et les valeurs de jeu.
- Création et progression en campagne dès le premier schéma. Suivre le budget initial, les gains et achats datés, le solde d’XP et l’évolution dans les écoles.
- Annulation des augmentations de caractéristique achat par achat, y compris après finalisation pour les achats de création et de campagne. Retirer chaque effet de la fiche et restituer exactement les XP payés au solde disponible.

## Schéma proposé

Le [schéma Prisma](../prisma/schema.prisma) relie les personnages à leur propriétaire et aux catalogues d’options existants, avec leurs références aux ouvrages et aux pages. `FamilyProfile` identifie une famille dans une affiliation et un contexte donnés. Le personnage peut donc sélectionner son affiliation en premier, puis choisir un profil familial compatible.

```mermaid
erDiagram
    User ||--o{ Character : possede
    Affiliation o|--o{ Character : affiliation
    FamilyProfile o|--o{ Character : profil_familial
    School o|--o{ Character : ecole_initiale
    Character ||--o{ CharacterAttributePurchase : ameliore
    Character ||--o{ CharacterSkill : developpe
    Skill ||--o{ CharacterSkill : reference
    CharacterSkill ||--o{ CharacterSkillEmphasis : specialise
    Character ||--o{ CharacterTraitSelection : selectionne
    CharacterTrait ||--o{ CharacterTraitSelection : reference
    Character ||--o{ CharacterCreationChoice : choisit
    Character ||--o{ CharacterSpell : apprend
    Character ||--o{ CharacterKata : apprend
    Character ||--o{ CharacterEquipment : transporte
    Character ||--o{ CharacterSchoolStep : suit
    Character ||--o{ CharacterExperienceEntry : comptabilise
    Character ||--o| CharacterRulesSnapshot : conserve
    CharacterAttributePurchase o|--o| CharacterExperienceEntry : debit
    CharacterExperienceEntry o|--o| CharacterExperienceEntry : remboursement_de
```

| Partie                         | Données enregistrées ou reconstruites                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Character`                    | `ownerId` obligatoire vers `User`, identifiant, nom, portrait, âge, description, histoire, motivations et notes. État de création, dates, contexte historique si retenu, affiliation, profil familial et école initiale. Ces choix peuvent être incomplets en brouillon.                                                                                                                             |
| Traits et Vide                 | Améliorations choisies pour les caractéristiques de l’enum `Attribute`, avec le Vide. Le moteur combine les valeurs de départ, les bonus accordés et les achats. Les anneaux et les valeurs effectives sont calculés.                                                                                                                                                                                |
| Compétences et spécialisations | Une entrée par personnage et compétence canonique pour les choix persistés. Enregistrer les augmentations achetées et les spécialisations choisies. Relier une spécialisation de catalogue à la bonne compétence. Les spécialisations libres suivent les paramètres autorisés du catalogue. Le moteur reconstruit les rangs effectifs et les capacités de maîtrise.                                  |
| Avantages et désavantages      | Une sélection vers `CharacterTrait`, avec les paramètres propres à l’option. Une sélection a son propre identifiant pour représenter plusieurs occurrences quand les règles le permettent.                                                                                                                                                                                                           |
| Choix accordés                 | Résolution des choix de famille ou d’école, avec leur origine et le groupe qui les a accordés. Utiliser une relation quand la cible est stable, et du JSON typé validé par Zod pour les paramètres variables. Les octrois automatiques sont reconstruits à partir du catalogue.                                                                                                                      |
| Formation et options           | École initiale, sorts et katas reliés à leurs catalogues. Techniques et capacités accordées automatiquement déduites de la formation. Les choix explicites sont conservés. Les étapes de formation représentent les rangs, écoles avancées et voies alternatives tout en conservant l’école initiale. Une fiche qui couvre les kihos dépend d’un référentiel et de règles vérifiés pour ces options. |
| État de jeu                    | Honneur, gloire, statut, blessures et Vide courant lorsque leur suivi est prévu. Distinguer une valeur courante saisie d’une valeur initiale ou dérivée. L’initiative, le ND d’armure et la réduction sont calculés dans la mesure des règles prises en charge.                                                                                                                                      |
| Équipement et ressources       | Entrées d’inventaire décrivant objet, quantité et état équipé le cas échéant. Les ressources et la monnaie courantes sont saisies selon les besoins de la fiche. Les choix de dotation initiale conservent leur origine.                                                                                                                                                                             |

### Expérience

- **Brouillon de création.** Calculer le budget, les crédits de désavantages et les dépenses à partir des choix en cours. Retirer une augmentation du brouillon recalcule ce bilan. Un changement d’école ou de famille relance aussi la validation des choix.
- **Fiche finalisée et campagne.** Le registre XP contient le budget initial, les crédits validés, les achats de création, les gains de campagne, les achats ultérieurs et leurs éventuels remboursements. Chaque écriture conserve le personnage, la phase, la date, le motif et un montant signé. La somme des écritures donne le solde disponible.
- **Une ligne par augmentation.** Une augmentation enregistrée conserve la caractéristique et le passage de rang, par exemple de 2 à 3. Elle référence son débit dans le registre. Le montant de ce débit établit le prix payé, y compris si le catalogue évolue ensuite.
- **Annulation achat par achat.** Pour une même caractéristique, annuler d’abord la dernière augmentation active, quelle que soit sa phase d’achat. Une annulation après finalisation conserve la phase et le coût de l’achat initial dans l’historique. Si un autre choix perd un prérequis, indiquer ce choix pour que le joueur le résolve avant l’annulation.
- **Remboursement proposé.** Ajouter un remboursement lié au débit d’origine, unique pour cet achat et du même montant avec le signe inverse. Dans la même transaction, écarter l’augmentation des achats actifs et recalculer la fiche à partir des choix restants. Une nouvelle tentative retrouve le remboursement existant.

| Action illustrative            | Écriture XP | Solde disponible | Valeur de la caractéristique |
| ------------------------------ | ----------: | ---------------: | ---------------------------: |
| Solde de départ de l’exemple   |             |               30 |                            2 |
| Achat du passage de 2 à 3      |          −8 |               22 |                            3 |
| Achat du passage de 3 à 4      |         −12 |               10 |                            4 |
| Annulation du passage de 3 à 4 |         +12 |               22 |                            3 |
| Annulation du passage de 2 à 3 |          +8 |               30 |                            2 |

Les montants de l’exemple illustrent la comptabilité. Un nouvel achat après annulation reçoit son propre débit au coût alors applicable.

Le moteur actuel sait déjà [évaluer certains coûts d’avantages et de désavantages](../src/rules-engine/creation/catalog-rules.ts#L207) et [calculer les maîtrises de compétence](../src/rules-engine/creation/skill-rules.ts#L46). Il reste à assembler ces règles dans une évaluation globale de la fiche.

### Référentiel d’une fiche finalisée

Chaque fiche conserve une copie des seules données de référence utilisées pour sa validation et ses calculs. Cette copie inclut les identifiants d’origine, les références d’ouvrage et de page, et les paramètres nécessaires au moteur. Une correction du catalogue laisse les données de la fiche intactes.

Le modèle proposé, `CharacterRulesSnapshot`, est rattaché à la fiche et contient des données versionnées validées par Zod. À la finalisation, il capture les données utilisées pour l’origine, la formation et les options acquises. En campagne, une nouvelle acquisition qui dépend d’une option absente de la copie y ajoute les données nécessaires après validation. Les coûts effectivement payés restent dans le registre XP.

### Cohérence de la fiche

- Vérifier le propriétaire depuis la session côté serveur. Un utilisateur peut posséder plusieurs fiches privées.
- Contrôler que le profil familial appartient à l’affiliation choisie, idéalement avec la paire déjà unique dans le catalogue. Évaluer l’accès à l’école selon ses règles propres, y compris les cas d’école extérieure à l’affiliation.
- Conserver les choix de brouillon devenus incompatibles pour correction. Finaliser après vérification serveur des choix obligatoires, des prérequis, de la prise en charge des règles et du budget.
- Vérifier les formules, coûts, limites et exceptions de la 4e édition dans les sources avant de les implémenter. Le [document produit](./PRODUCT-DESIGN.md#12-périmètre-du-mvp) et [l’architecture](./ARCHITECTURE.md#11-état-de-lapplication-et-persistance-du-personnage) distinguent déjà création, calculs et progression.

## Vérification du modèle

- Reprendre un brouillon incomplet et retrouver les choix d’origine, les achats et le solde de création.
- Finaliser un personnage, enregistrer un gain en campagne et vérifier que le solde correspond au détail du registre.
- Annuler successivement un achat de campagne puis un achat de création sur la même caractéristique. Vérifier la baisse d’un rang et le remboursement exact pour chaque annulation, y compris si une demande est répétée.
- Modifier une donnée du catalogue utilisée par un personnage finalisé et vérifier que l’effet déjà validé reste calculable à partir de la copie de cette fiche.
- Refuser l’accès à une fiche privée depuis la session d’un autre utilisateur.

Le [schéma Prisma et sa migration](../prisma/migrations/4_character_model/migration.sql) fournissent les structures et contraintes de persistance. PostgreSQL vérifie l’appartenance du remboursement au même personnage, le montant de l’achat initial et l’unicité du remboursement. Le service applicatif devra vérifier l’ordre des annulations et les prérequis, valider les données JSON et recalculer la fiche.
