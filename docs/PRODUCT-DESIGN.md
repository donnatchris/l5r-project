# Product Design — L5R Character Builder

> Statut : proposition initiale à valider  
> Périmètre : Legend of the Five Rings, quatrième édition (AEG)

## 1. Vision du produit

Créer une application web de création, de gestion et de progression de personnages pour le jeu de rôle Legend of the Five Rings (L5R), quatrième édition, en français.

L'application doit permettre de créer un personnage conforme aux règles, sans devoir consulter constamment plusieurs ouvrages ni effectuer manuellement tous les calculs. Elle doit également favoriser la découverte des options de jeu et l'immersion dans Rokugan.

Le produit ne doit pas être un simple formulaire numérique ou une reproduction de la fiche papier. Il doit accompagner le joueur, expliquer les conséquences de ses choix et lui permettre d'explorer différentes configurations de personnage.

L'objectif est de devenir un compagnon de jeu utilisable avant, pendant et entre les séances.

## 2. Public cible

- Joueurs débutants découvrant L5R : parcours guidé, explications et prévention des erreurs.
- Joueurs expérimentés : création rapide, accès aux options avancées et optimisation libre.
- Meneurs de jeu : préparation de personnages, contrôle des options autorisées et suivi des campagnes (évolutions futures).

## 3. Principes produit

- Fidélité exclusive à la quatrième édition. Ne jamais mélanger les règles des différentes éditions.
- Fluidité : les conséquences des choix doivent apparaître immédiatement.
- Liberté : le joueur peut revenir sur ses décisions sans recommencer son personnage.
- Transparence : tout coût, bonus, restriction et résultat calculé doit pouvoir être expliqué.
- Immersion : l'interface doit transmettre l'identité de Rokugan sans nuire à la lisibilité.
- Progressivité : présenter les informations au moment où elles deviennent utiles.
- Respect des décisions du MJ : distinguer les règles officielles, les exceptions validées et les règles maison.
- Simplicité : ne pas transformer le produit en simulateur de combat ou en table virtuelle.

## 4. Parcours utilisateur principal

1. Accéder à son espace personnel.
2. Créer un personnage ou reprendre un brouillon.
3. Choisir son affiliation, son profil familial et son école initiale.
4. Résoudre les choix imposés par son origine et sa formation.
5. Personnaliser ses traits, compétences, avantages, désavantages et autres options accessibles.
6. Compléter son identité et son histoire.
7. Vérifier la conformité du personnage et finaliser sa création.
8. Consulter, modifier et exporter sa fiche.
9. Faire évoluer le personnage au fil des séances (phase ultérieure).

L'ordre des étapes est indicatif : le joueur doit pouvoir naviguer librement entre elles lorsque leurs dépendances le permettent.

## 5. Character Builder

### 5.1. Affiliation et origine

Présenter les clans majeurs, clans mineurs, familles impériales, organisations monastiques et autres origines prises en charge. Prévoir les personnages indépendants et rônins sans imposer une famille ou une école lorsqu'une règle applicable ne l'exige pas.

Chaque affiliation présente son identité, un résumé, ses symboles et ses profils familiaux disponibles. Les profils familiaux peuvent varier selon l'affiliation et le contexte historique. Le joueur doit pouvoir identifier les bonus et restrictions associés à chaque choix.

Les options historiques ne doivent pas être présentées comme simultanément accessibles sans tenir compte du contexte retenu.

### 5.2. École initiale

Présenter les écoles accessibles à la création, leurs classifications, leur identité, leurs bonus, leur honneur initial, leurs compétences, leur équipement, leurs techniques et leurs éventuelles particularités.

Les écoles avancées et voies alternatives ne doivent pas être proposées comme écoles initiales par défaut. Les exceptions doivent être documentées.

Distinguer le rattachement institutionnel d'une école de ses véritables conditions d'accès. Une école extérieure à l'affiliation du personnage peut être accessible selon les règles ou une autorisation du MJ.

### 5.3. Choix de formation

Appliquer les éléments imposés par l'origine et l'école. Présenter les choix restants : compétences libres, spécialisations, équipement, sorts et autres options pertinentes.

Indiquer combien de choix restent à effectuer, leurs restrictions et les éléments déjà obtenus. Ne pas facturer en expérience un élément acquis gratuitement, sauf règle explicite contraire.

### 5.4. Personnalisation mécanique

Permettre l'allocation des points d'expérience selon les règles applicables : traits, Vide, compétences, spécialisations, avantages, désavantages et options particulières telles que katas, sorts ou kihos lorsqu'elles sont pertinentes et prises en charge.

Afficher le budget initial, les dépenses, les gains éventuels et le solde restant. Les coûts doivent tenir compte des modificateurs applicables et être explicables.

Ne jamais imposer une valeur de budget, un plafond ou une formule non vérifiée dans les sources de quatrième édition.

### 5.5. Identité narrative

Permettre de renseigner le nom, le portrait, l'âge, la description physique, la personnalité, l'histoire, les motivations et les notes personnelles. Les champs narratifs restent facultatifs sauf exigence fonctionnelle explicitement définie.

### 5.6. Réactivité et modification des choix

Le personnage doit être recalculé lorsque le joueur modifie un choix antérieur. Les bonus issus d'une ancienne famille ou école ne doivent pas subsister après son remplacement.

Proposition UX : conserver temporairement les choix devenus incompatibles, les signaler clairement et demander au joueur de les corriger. Ne pas les supprimer silencieusement. Les éléments invalides ne doivent pas contribuer aux statistiques effectives ni permettre une finalisation conforme.

Le joueur doit pouvoir distinguer les valeurs de base, les bonus, les achats en expérience et les valeurs finales. Revenir sur une décision doit produire un résultat cohérent, sans accumulation de bonus ni double facturation.

### 5.7. Disponibilité des options

Une option peut être disponible, indisponible avec motif, ou nécessiter une validation manuelle. Une règle non implémentée ne doit jamais être présentée comme automatiquement satisfaite.

Les options indisponibles peuvent rester consultables afin que le joueur comprenne comment y accéder. Prévoir des filtres par type, affiliation, source et disponibilité lorsque pertinents.

### 5.8. Validation et brouillons

Autoriser la sauvegarde d'un personnage incomplet. Distinguer brouillon, personnage conforme aux règles prises en charge et personnage nécessitant une validation manuelle.

Avant finalisation, présenter les choix manquants, dépassements de budget, incompatibilités et règles nécessitant une vérification. La validation doit être cohérente entre l'interface et la sauvegarde.

## 6. Fiche de personnage

La fiche constitue un espace de consultation utilisable pendant une partie. Elle présente, selon les règles prises en charge :

- Identité, affiliation, famille, école et progression.
- Traits, anneaux, Vide et statistiques dérivées.
- Compétences, spécialisations et capacités de maîtrise.
- Honneur, gloire et statut.
- Initiative, ND d'armure, réduction et blessures.
- Avantages, désavantages, techniques, katas, sorts et kihos acquis.
- Équipement, ressources et notes.

Les valeurs calculées doivent être distinguées des valeurs saisies ou temporaires. Les effets situationnels non automatisés doivent rester visibles sous forme d'informations utiles au joueur.

Prévoir une présentation responsive et une version imprimable. L'export PDF doit privilégier la lisibilité et l'usage à table ; il peut être livré après le premier MVP fonctionnel.

## 7. Gestion des personnages

L'utilisateur peut créer plusieurs personnages, consulter ses brouillons, reprendre une création, renommer, dupliquer et supprimer ses personnages. Une suppression définitive nécessite confirmation.

Les personnages sont privés par défaut. Le partage avec d'autres utilisateurs et les droits du MJ seront définis dans une phase ultérieure.

## 8. Progression (après le MVP)

Permettre d'enregistrer les gains et dépenses d'expérience, de développer les traits et compétences, d'acquérir de nouvelles options et de gérer les rangs d'école, écoles avancées et voies alternatives selon les règles applicables.

Conserver un historique intelligible des évolutions. Distinguer les choix de création des achats réalisés pendant la campagne. Une progression ne doit pas réécrire silencieusement l'origine du personnage.

## 9. Référentiel et sources

Chaque option doit être identifiable et, lorsque disponible, associée à un ouvrage, une édition linguistique et une référence de page. Les références françaises et anglaises peuvent différer.

Le référentiel doit pouvoir s'enrichir progressivement sans rendre inutilisables les personnages existants. Une modification de règle ou de contenu ne doit pas entraîner de changement silencieux d'un personnage finalisé.

Distinguer contenu officiel, errata, contenu personnalisé et règles maison. Les règles ambiguës ou non vérifiées doivent être signalées.

Ne pas présumer que les textes, illustrations ou symboles officiels peuvent être redistribués publiquement. Vérifier les droits applicables avant publication ; privilégier les résumés originaux et les références bibliographiques lorsque nécessaire.

## 10. Campagnes et outils du MJ (évolutions futures)

Le MJ pourra définir les suppléments autorisés, le contexte historique, les options accessibles et les éventuelles règles maison. Il pourra inviter des joueurs, consulter les personnages de sa campagne et valider les exceptions.

Les paramètres d'une campagne ne doivent pas modifier le référentiel officiel global. Le contenu personnalisé doit être clairement identifié.

Ces fonctionnalités ne sont pas nécessaires à la première version du character builder individuel.

## 11. Expérience utilisateur et direction artistique

L'interface doit être moderne, sobre, élégante et inspirée de Rokugan : identité graphique japonaise, motifs discrets, typographie lisible et couleurs d'affiliation utilisées comme accents.

Sur ordinateur, privilégier un espace de création accompagné d'un résumé du personnage et de son budget d'expérience. Sur mobile, adapter ce résumé sans masquer les actions essentielles.

Prévoir une navigation clavier, des contrastes suffisants et des états qui ne reposent pas uniquement sur la couleur. Les animations doivent rester discrètes et respecter la préférence de réduction des mouvements.

Les décisions graphiques précises (palette, typographies, composants, illustrations) restent à valider.

## 12. Périmètre du MVP

Le premier objectif est de permettre la création complète et fiable d'un personnage débutant issu d'un ensemble d'options officiellement vérifiées du livre de base.

Le MVP comprend :

- Espace personnel et gestion des brouillons.
- Affiliations, profils familiaux et écoles initiales prises en charge.
- Application des bonus et résolution des choix initiaux.
- Traits, anneaux, compétences, avantages et désavantages pris en charge.
- Gestion du budget d'expérience et statistiques dérivées.
- Options spécifiques indispensables aux écoles effectivement proposées.
- Validation, sauvegarde et consultation d'une fiche exploitable.

Une école ne doit pas être annoncée comme entièrement prise en charge si ses choix obligatoires ne peuvent pas être résolus. Il est acceptable de commencer par un sous-ensemble clairement identifié, puis d'étendre la couverture.

## 13. Hors périmètre initial

- Couverture exhaustive de tous les suppléments.
- Progression complète, écoles avancées et voies alternatives.
- Campagnes collaboratives et gestion avancée du MJ.
- Éditeur de contenu homebrew.
- Simulation automatisée des combats, jets de dés et table virtuelle.
- Automatisation exhaustive des effets narratifs ou situationnels.
- Application mobile native et monétisation.

## 14. Critères d'acceptation du MVP

| Situation                                | Résultat attendu                                                                          |
| ---------------------------------------- | ----------------------------------------------------------------------------------------- |
| Le joueur sélectionne une famille        | Le bonus applicable apparaît et son origine est identifiable.                             |
| Le joueur change de famille ou d'école   | Les anciens bonus sont retirés, les nouveaux appliqués et les incompatibilités signalées. |
| Une école impose des choix libres        | Le joueur peut les résoudre dans les limites prévues.                                     |
| Une dépense est modifiée ou annulée      | Le budget et les statistiques sont recalculés sans double comptage.                       |
| Une option est inaccessible              | Le motif est consultable.                                                                 |
| Une règle nécessite le MJ                | Elle est signalée comme non automatiquement validée.                                      |
| Un brouillon est sauvegardé puis rouvert | Les choix et l'état de création sont restaurés.                                           |
| Un personnage comporte des erreurs       | Il peut rester en brouillon mais ne peut pas être présenté comme conforme.                |
| Un personnage valide est finalisé        | Sa fiche présente les données acquises et les statistiques cohérentes.                    |
| Le joueur consulte sa fiche sur mobile   | Les informations essentielles restent lisibles et accessibles.                            |

## 15. Décisions restant à valider

- Nom commercial et identité graphique définitive.
- Langue initiale de l'interface et stratégie de traduction.
- Liste exacte des écoles et options couvertes au lancement.
- Politique définitive de gestion des choix invalidés et des dérogations du MJ.
- Contexte historique par défaut et gestion des périodes.
- Comportement des personnages finalisés lors d'une mise à jour du référentiel.
- Format de la fiche imprimable et de l'export PDF.
- Conditions de publication, licences et droits d'utilisation des contenus L5R.
- Modèle économique éventuel.

## 16. Documents complémentaires

- `AGENTS.md` : instructions de travail et conventions pour les agents.
- `docs/ARCHITECTURE.md` : décisions techniques et organisation du système.
- `docs/GAME-RULES.md` : règles vérifiées, formules, exceptions et sources.
- `docs/ROADMAP.md` : ordre de réalisation et jalons.

Ce document décrit les comportements attendus du produit. Il ne constitue pas une source de règles officielles. Toute règle mécanique précise doit être vérifiée et documentée avant implémentation.
