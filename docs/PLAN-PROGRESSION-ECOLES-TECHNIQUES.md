# Progression par école et choix des techniques

**Mise en œuvre reportée.** Reprendre ce plan uniquement sur demande explicite. Les choix fonctionnels sont consignés ci-dessous. Les propositions techniques restent à valider avant toute modification du schéma ou des fiches.

Copie du [plan de référence](https://chatgpt.com/space/page_83b9326fcbc881919ad1e6f2f80e97bf). Vérifier les éventuelles évolutions du plan et du code à la reprise.

Le joueur suit un rang par école et choisit ses capacités à chaque montée de rang. En mode libre, il peut aussi attribuer des rangs indépendamment de la Réputation.

**Conclusion de l’étude.** Le modèle actuel conserve l’historique des écoles et certains choix de techniques. La contrainte d’unicité du catalogue empêche plusieurs techniques au même rang d’une école. Une migration ciblée suffit pour lever cette contrainte. Le moteur de progression, la sauvegarde et la fiche doivent aussi évoluer.

## Périmètre

- **Rangs par école.** Afficher une ligne par école, son rang et l’école active. Distinguer ces rangs du rang de Réputation global.
- **Règles officielles par défaut.** Après un changement via Écoles multiples, la progression dans l’ancienne école s’arrête (livre de base VO, p. 151–152).
- **Confirmation en mode officiel.** À chaque montée de rang, le joueur doit confirmer l’acquisition de chaque nouvelle technique, même si une seule est accessible. En présence de plusieurs techniques ou voies alternatives admissibles, il sélectionne celle qu’il souhaite puis confirme.
- **Alternatives indisponibles.** En mode officiel, afficher les techniques alternatives correspondant à l’école et au rang concernés. Griser celles dont les conditions ne sont pas remplies et préciser chaque prérequis manquant. Leur description reste consultable, mais le joueur ne peut pas les sélectionner. En mode libre, ces prérequis ne bloquent pas la sélection.
- **Enregistrement et rappel permanent.** La sauvegarde valide le rang et les dépenses d’XP même si le joueur reporte ses choix. La fiche signale les techniques et capacités encore à choisir dès son ouverture, y compris après reconnexion. Le rappel disparaît une fois tous les choix concernés validés.
- **Libre choix par personnage.** Quand l’option est activée, le joueur peut reprendre une ancienne école, ajouter n’importe quelle école ou choisir n’importe quelle technique sans les prérequis habituels. Le mode officiel reste le réglage par défaut.
- **Rangs libres indépendants.** Le joueur peut ajouter une école directement au rang de son choix sans modifier sa Réputation ni ses autres écoles. Par exemple, un personnage de rang de Réputation 3 peut avoir Hida au rang 3 et ajouter Kakita au rang 4. La somme des rangs d’école peut dépasser le rang de Réputation.
- Prévoir plusieurs techniques au même rang d’une même école et mémoriser le choix du joueur.
- **Techniques lors d’un ajout libre.** Pour une école ajoutée au rang 4, présenter les techniques des rangs 1 à 4, regroupées par rang. Présélectionner chaque technique qui est la seule proposée à son rang. Si plusieurs techniques sont proposées, laisser le joueur choisir. Il peut modifier librement la sélection avant validation.
- **Autres capacités lors d’un ajout libre.** Proposer également les sorts, kiho, tatouages et toute autre capacité prévue par l’école pour chacun des rangs atteints. Le joueur peut modifier la sélection avant de valider.
- **École de création fixe.** Conserver son identité, son bonus de Trait, ses compétences initiales et son équipement. La revalidation de ses capacités de rang 1 ne doit pas appliquer une seconde fois les bénéfices de création.
- **Fiches existantes.** Demander au joueur de revalider la progression de ses écoles, leurs rangs et les éventuels changements d’école. Réinitialiser les choix de techniques, sorts, kiho et tatouages accordés par les écoles, y compris au rang 1.
- **Éléments conservés.** Préserver les caractéristiques, les XP, les achats en XP et les ajouts libres. Déterminer le traitement de chaque capacité selon son origine, même si elle figure aussi dans une école à revalider.

## Faisabilité et évolution proposée

**Catalogue.** Une migration est nécessaire pour proposer plusieurs techniques au même rang numérique d’une école. Dans `prisma/schema.prisma`, remplacer l’unicité de `Technique` sur `(schoolId, rank)` par un index et adapter le contrôle de `prisma/data/l5r-4e-core/catalog.ts`. Conserver les identifiants, les prérequis et les références.

### Voies alternatives communes à plusieurs écoles

**Exemple du catalogue.** La Garde de l’Impératrice propose « Défendre jusqu’à la mort » à la place de la technique de bushi Kakita au rang 3 ou des Guerriers de Fer Daidoji au rang 4. Prérequis commun : Perception 3 (livre de base VO, p. 252). Le rang de l’école suivie est acquis dans les deux cas.

**Limite actuelle.** Les correspondances sont codées dans `alternatePaths` de `src/rules-engine/progression/techniques.ts`. Le chargement dans `src/features/character-sheet/technique-catalog.ts` limite ces voies au livre de base. Lever l’unicité des techniques natives ne suffit pas à définir ces correspondances.

**Extension proposée.** Ajouter une relation `TechniqueReplacement(techniqueId, targetSchoolId, targetRank)` unique sur les trois champs. Chaque ligne désigne un remplacement possible. Une technique peut viser plusieurs couples école/rang et plusieurs alternatives peuvent viser le même couple. Conserver la voie d’origine, les références et les conditions propres à chaque cible. À la confirmation, mémoriser le couple choisi et la technique reçue, sans attribuer automatiquement la technique ordinaire ni modifier les autres écoles.

**Évaluation des prérequis.** Identifier d’abord les techniques qui ciblent l’école et le rang. Pour chacune, retourner les conditions non remplies, y compris les restrictions d’affiliation, au lieu de l’écarter du catalogue. Rendre le motif lisible sans dépendre de la couleur ou du survol. Revérifier les conditions côté serveur à la confirmation.

### Rangs et acquisitions

**Paramètres proposés.** Étendre le réglage existant `Character.allowFreeAdditions` aux écoles et au choix du rang. Il autorise déjà les techniques, sorts, katas, tatouages et kiho sans prérequis, avec un coût ajustable. Les personnages qui ont déjà activé cette option bénéficieraient de son extension.

**Rangs libres et progression.** Le calcul actuel de `schoolRankAt` déduit la progression du temps passé dans une école, en rangs de Réputation. Pour conserver Hida 3 et Kakita 4 simultanément, enregistrer explicitement le rang libre de chaque école. Une simple nouvelle étape de formation changerait l’école active et attribuerait des techniques de départ.

**Stockage proposé.** Une table `CharacterFreeSchoolRank` avec une clé composée du personnage et de l’école conserverait le rang choisi sans modifier l’historique officiel. Un champ JSON validé par Zod dans `CharacterRulesSnapshot.data` permettrait aussi de stocker ces rangs, mais le serveur devrait vérifier lui-même les références aux écoles.

**Attribution des capacités.** Les tatouages suivent les rangs d’école tandis que les sorts et les kiho utilisent les étapes de Réputation. Pour une école libre, calculer les propositions à partir des rangs d’école choisis, sans créer de rangs de Réputation fictifs. Distinguer les choix par école, rang et type de capacité pour éviter qu’un choix consomme celui d’une autre école. Utiliser les règles et les sources du catalogue et signaler les données manquantes.

**Exemple de vérification proposé.** Ajouter une école au rang 4 à un personnage de rang de Réputation 3. Afficher les capacités prévues aux rangs 1 à 4, y compris aux rangs sans technique. Après sauvegarde et réouverture, retrouver les choix effectués sans doublon et vérifier que la Réputation et les autres écoles sont inchangées.

**Historique et rang affiché.** Garder `CharacterSchoolStep` pour le parcours officiel. Lors d’une montée en mode libre, affecter le rang à l’école choisie une seule fois. Un ajout direct hors progression ne consomme aucun rang de Réputation. Pour une école déjà connue, proposer d’utiliser le rang libre explicite à la place du rang calculé, sans les additionner. Conserver les acquis si le mode libre est désactivé et appliquer les règles officielles aux choix futurs.

**Techniques.** Séparer le gain du rang et le choix de technique. Le catalogue comporte des écoles sans technique à certains rangs. Adapter aussi l’entrée au rang 1, qui accorde actuellement toutes les techniques de départ.

**Suivi proposé.** `planTechniques` ne renvoie aujourd’hui que les options du premier rang en attente. Calculer séparément la liste complète des choix dus à partir des rangs enregistrés et des acquisitions confirmées, par école, rang et type de capacité. Garder l’ordre de résolution exigé par les règles. Un rang sans capacité prévue ne doit pas produire de rappel.

**Vérification proposée.** Enregistrer deux montées de rang sans choisir les techniques, rouvrir la fiche, valider la première puis rouvrir à nouveau. Seul le second choix doit encore apparaître. Sa validation doit effacer le rappel sans dépenser les XP une seconde fois.

**Reprise proposée.** Conserver une copie de l’ancien parcours et marquer la fiche comme à revalider. Présenter les choix précédents à titre de repère. Ne plus attribuer automatiquement les techniques Togashi aux rangs 3 et 5 lors de la lecture ou de la sauvegarde. Enregistrer la nouvelle progression sans facturer à nouveau les XP. La reprise doit pouvoir être interrompue puis relancée sans réinitialiser une fiche déjà validée.

**Origine des capacités.** Les kiho et les tatouages portent une origine explicite. Pour les sorts, croiser les choix de départ, les sorts de rang et les dépenses d’XP. Distinguer les techniques apprises des ajouts libres enregistrés dans `freeTechniqueIds`. Signaler les origines ambiguës au joueur avant toute réattribution.

**Test de reprise proposé.** Sur une fiche comportant un sort d’école, un sort acheté et une technique libre, seul le sort d’école doit être soumis à revalidation. Vérifier les soldes et l’historique des XP, l’absence de doublons et la conservation des acquisitions indépendantes après une seconde ouverture.

**Techniques déjà connues.** Proposer de les signaler comme acquises et de préserver leur origine sans les ajouter ni les facturer à nouveau. Comparer les identifiants du catalogue, y compris pour les acquisitions libres.

## Plan de mise en œuvre proposé

### 1. Vérifier les données avant migration

Inventorier les techniques, les rangs, les sources et les origines des capacités sur des copies de fiches. Préparer des cas de test avec plusieurs écoles, une voie alternative, une technique automatique et des achats indépendants. Vérifier qu’aucune donnée d’origine ambiguë ne sera effacée.

### 2. Faire évoluer le catalogue et le stockage

Adapter la contrainte Prisma, la validation Zod et l’import du catalogue. Conserver les identifiants uniques. Ajouter le stockage des rangs libres et rattacher chaque choix d’école à son école, son rang et son origine. Vérifier que deux techniques distinctes au même rang survivent à deux imports successifs.

Pour l’extension proposée, importer les correspondances des voies existantes et comparer les options obtenues avec celles du moteur avant de retirer la liste codée en dur. Conserver les contrôles d’affiliation et de prérequis. Signaler toute condition non prise en charge.

### 3. Unifier le calcul des choix

Partager le même calcul entre aperçu et serveur. Distinguer les rangs sans technique, à technique unique ou à plusieurs options. Traiter les voies alternatives et les récompenses spécifiques. Tester les sauts de rang, les retours en mode libre, les changements d’école en attente et les baisses de Réputation.

En mode officiel, vérifier « Défendre jusqu’à la mort » à Kakita 3 et Daidoji 4. Avec Perception 2, l’option reste consultable, grisée et non sélectionnable avec la mention « Perception 3 requise · actuelle 2 ». Avec Perception 3, elle devient sélectionnable. Elle ne figure pas à Kakita 4 ou Daidoji 3. En mode libre, vérifier que Perception 2 ne bloque pas l’ajout. Après réouverture, vérifier que le choix est conservé et que le personnage poursuit son école au rang suivant.

### 4. Enregistrer et afficher la progression

Sauvegarder ensemble les XP, les rangs et les choix confirmés. Contrôler les droits et la révision de fiche côté serveur. Afficher les choix en attente sur la fiche et proposer les capacités par rang dans le sélecteur. Vérifier la confirmation explicite, la reprise après reconnexion et l’absence de double attribution.

### 5. Reprendre les anciennes fiches

Préparer une reprise versionnée et réversible. Tester d’abord sur des copies, comparer les caractéristiques, les compétences, l’équipement, les XP et les acquisitions conservées. Vérifier qu’une interruption ou une seconde exécution ne fait perdre aucun choix déjà revalidé.

### 6. Vérifier avant déploiement

Exécuter les tests du moteur et les tests d’intégration de sauvegarde et de migration, puis le lint et le contrôle TypeScript. Vérifier les parcours officiels et libres dans la fiche, y compris sur mobile et à l’impression. Déployer la reprise uniquement après validation des écarts sur les copies.
