# Plan d’intégration des tatouages Togashi — L5R 4e

**Statut** — Implémenté et testé sur PostgreSQL local. Le déploiement nécessite la migration `9_zzzz_tattoos` et le [peuplement du catalogue](../prisma/data/README.md#tatouages).

Permettre aux joueurs de créer un moine tatoué Togashi, de choisir ses tatouages au fil de sa progression et de consulter leurs effets sur sa feuille.

## Périmètre

- Vérifier les 20 tatouages déjà recensés dans les données de l’école contre le livre de base `sources/sourcebooks/L5r4-core.pdf`, p. 115–116.
- Préparer les Markdown et JSON en anglais et en français avec les références imprimées et la validation Zod.
- Prévoir le schéma Prisma, une migration non destructive et un script de peuplement réexécutable.
- Débloquer la création des Togashi, intégrer les choix de rang, le rattrapage et les ajouts libres sur le modèle des kiho.
- Ajouter un bloc Tatouages sur la feuille et tester les parcours, y compris la coexistence avec les kiho.

## Progression de l’Ordre tatoué Togashi

**Techniques et tatouages (livre de base, p. 114–116).** Afficher les cinq techniques sur la feuille à mesure de leur acquisition. Attribuer automatiquement Le Sang des kami au rang d’école 1, La Bénédiction des kami au rang 3 et Le Toucher des kami au rang 5. Chaque attribution ouvre deux choix gratuits et différables, soit six au total. Calculer les droits à partir du parcours dans l’école Togashi et reconnaître les anciennes sélections sans les compter deux fois.

**Rangs pairs.** Un corps de pierre (rang 2) et Une volonté de pierre (rang 4) suivent le parcours habituel des techniques. Un Togashi qui a appris la technique du rang 2 et choisi un seul tatouage au rang 3 peut apprendre celle du rang 4. Le choix du rang 3 reste disponible après sauvegarde et réouverture.

**Ajouts libres.** Le livre ne donne aucun tarif d’achat ordinaire en XP. Les ajouts libres restent distincts des dons d’école et ne consomment aucun choix gratuit.

**Un seul exemplaire par personnage.** Un tatouage déjà acquis ou sélectionné ne peut plus être choisi, y compris par ajout libre. Vérifier cette règle dans le sélecteur, à la sauvegarde et en base. Un tatouage conservé après une perte de rang reste soumis à cette règle.

**Perte de rang.** Comme pour les techniques, proposer au joueur de conserver ou de retirer les tatouages enregistrés au titre des rangs perdus. Les ajouts libres ne sont pas concernés. Au retour du rang, déduire les tatouages conservés des choix disponibles. Par exemple, si les deux tatouages du rang 3 sont conservés, retrouver ce rang ne donne aucun choix supplémentaire. S’ils ont été retirés, les deux choix redeviennent disponibles.

## Suivi en partie

**Le joueur gère manuellement les activations.** La feuille affiche les effets et la durée indicative et permet de suivre les utilisations limitées. Les bonus aux jets et aux caractéristiques restent à appliquer par le joueur.
Le tatouage doit être découvert. La règle générale prévoit une action gratuite, un seul tatouage actif et une durée en rounds égale à deux fois le rang d’école. La Mante reste active en parallèle. Respecter les durées particulières de la Grue, du Loup et du Mille-pattes. L’Océan s’utilise une fois tous les trois jours et le Phénix se déclenche sous conditions au maximum une fois par semaine (p. 115–116).

**Disponibilité de l’Océan et du Phénix.** Le bouton « Utilisé » enregistre l’usage sur la fiche. Chaque tatouage reste indisponible jusqu’à sa réinitialisation individuelle par le joueur. La feuille rappelle le délai en jeu et conserve l’état après réouverture. Le temps réel et la réinitialisation des sorts n’ont aucun effet sur ces deux suivis.

**Phénix (p. 116).** Son effet instantané laisse l’autre tatouage actif. C’est la convention retenue pour le cas que le livre ne précise pas. Le joueur marque le Phénix « Utilisé » et applique lui-même la dépense de tous ses points de Vide et les soins de 10 Blessures par rang d’école. Une alerte est proposée si le Phénix est disponible, que le personnage atteint le niveau Épuisé ou pire et qu’il lui reste au moins un point de Vide.

## Architecture retenue

**Séparer les 20 fiches des règles d’école.** Reprendre les textes de `additionalOptions.tattoos.options` dans `tattoos.json` et `fr/tattoos.json` avec des identifiants stables communs. Conserver les règles générales et les attributions par rang dans les données Togashi. La table `Tattoo` porte les fiches et les références. La relation `CharacterTattoo` conserve l’origine, le rang éventuel, la dépense éventuelle et le suivi manuel. La paire personnage et tatouage est unique.
**Reprise des données.** Le seed actuel ignore les écoles existantes. Prévoir une mise à jour ciblée des seules options Togashi après validation des 20 fiches importées. Préserver les autres données et signaler toute divergence avant de remplacer les anciennes entrées.

**Fichiers et import.** Dans `prisma/data/l5r-4e-core/` et `fr/`, créer `tattoos.md` et `tattoos.json`. Intégrer le catalogue au seed français et proposer `pnpm db:seed:tattoos` pour un import ciblé.

## Étapes techniques et tests d’acceptation

### 1. Vérifier les 20 fiches et séparer le catalogue

Comparer les deux versions de `schools.json` aux pages imprimées 114 à 116 du livre de base. Réviser les textes selon le glossaire du projet. Conserver les règles et les gains de l’école dans `additionalOptions.tattoos`. Déplacer les descriptions dans le catalogue bilingue et documenter les arbitrages dans les README.

Dans les chargeurs `catalog.ts`, valider avec Zod les identifiants, les textes, les références et les conditions d’utilisation. Distinguer les durées, les déclenchements et les limites d’usage. Ne pas attribuer de niveau de maîtrise aux tatouages.

**Tests.** Attendre 13 fiches p. 115 et 7 p. 116. Comparer les identifiants, références et données de règles entre VO et VF. Refuser un doublon, une source absente ou une durée incohérente. Vérifier les deux Markdown contre les JSON.

### 2. Migrer et importer sans perdre les anciennes données

Ajouter `Tattoo` et `CharacterTattoo` dans `prisma/schema.prisma`. Relier la fiche au livre et chaque acquisition au personnage, à son origine, à son éventuel rang d’école et à la dépense éventuelle. Distinguer la disponibilité d’un tatouage de son activation. Imposer l’unicité en base.

Étendre `prisma/seed.ts` et `package.json`. Tester sur une base isolée avec une école Togashi déjà présente puis sur un catalogue neuf. Contrôler la cible, les migrations en attente, la dérive du schéma et le SQL avant application. Utiliser `prisma7.config.ts` pour valider, générer le client et appliquer la migration. Ne jamais réinitialiser la base.

**Tests.** Relancer `pnpm db:seed:tattoos` et vérifier 20 fiches identiques, zéro insertion supplémentaire et aucun changement des personnages ou soldes d’XP. Simuler une divergence du texte existant et vérifier que la reprise ciblée préserve les anciennes options. Tester aussi le seed complet.

### 3. Calculer les droits et la progression

Créer un module TypeScript indépendant de React dans `src/rules-engine/`. Partager le calcul entre client et serveur. Utiliser les étapes d’école enregistrées et les rangs Togashi, y compris si le personnage change d’école. Signaler un historique insuffisant. Adapter `progression/techniques.ts` et `progression/sheet-draft.ts` pour reconnaître les trois techniques automatiques et déduire les choix consommés.

**Tests unitaires.** Attendre 2, 2, 4, 4 puis 6 droits cumulés aux rangs 1 à 5. Vérifier qu’un autre moine et un membre du Dragon hors école n’en obtiennent aucun. Vérifier qu’un ancien don de rang 3 ne compte qu’une fois et qu’un choix différé laisse la technique du rang 4 accessible après celle du rang 2.

**Baisse de rang.** Tester les deux décisions au passage de 3 à 2 puis au retour à 3. Deux tatouages conservés donnent zéro nouveau choix, deux retirés redonnent deux choix. Vérifier aussi un seul choix consommé, l’annulation du brouillon et le maintien des ajouts libres.

### 4. Débloquer la création et le rattrapage

Dans `character-builder/catalog-service.ts`, reconnaître les options de tatouages validées et conserver le contrôle des autres options inconnues. Adapter les schémas de création, `character-form.tsx` et `character-service.ts`. Proposer deux choix gratuits à la création et permettre de les reporter. Lire les anciennes fiches sans imposer de nouveaux champs à leurs données enregistrées.

**Scénario de validation.** Créer un Togashi avec un seul tatouage, enregistrer puis rouvrir. Attendre un choix restant, zéro XP dépensé et la technique de rang 1 visible. Sur une ancienne fiche de rang 3 sans tatouage, proposer quatre choix. Vérifier qu’activer ou désactiver les kiho optionnels ne modifie aucun droit aux tatouages.

### 5. Afficher les tatouages et suivre leurs utilisations

Ajouter le bloc dans `character-sheet.tsx`, avec sélecteur alphabétique, origine, description, page, durée et choix restants par rang. Intégrer le brouillon à `sheet-editor.tsx` et les ajouts libres à `free-picker.tsx` et `free-catalog.ts`. Réserver le coût personnalisé, y compris 0 XP, aux ajouts libres autorisés. Enregistrer ensemble l’acquisition et son éventuelle dépense.

Pour le suivi en jeu, réutiliser les contrôles de propriétaire et de mise à jour concurrente de `sheet-service.ts`. Afficher la condition de tatouage découvert et les effets à appliquer manuellement. Indiquer quel tatouage ordinaire sera désactivé lors d’un changement. Conserver l’état après réouverture. Pour un ajout libre sans rang Togashi connu, afficher la formule de durée sans inventer de rang.

**Tests d’activation.** Au rang 3, afficher six rounds par défaut, une heure pour la Grue et trois heures pour le Loup. Rappeler la perte des dés inutilisés de la Grue lors de son remplacement et les conditions d’arrêt du Mille-pattes. Vérifier la coexistence de la Mante avec un autre tatouage et le maintien du tatouage actif lors du déclenchement du Phénix.

**Tests de disponibilité.** Marquer l’Océan et le Phénix utilisés, recharger puis réinitialiser uniquement l’Océan. Le Phénix reste indisponible. Vérifier les rappels de trois jours et d’une semaine. Si l’alerte du Phénix est affichée, tester le seuil de blessure, la disponibilité et la présence d’un point de Vide. Aucun soin ou débit de Vide automatique.

**Tests serveur.** Refuser un doublon entre deux parcours, un rang falsifié, un ajout libre interdit, un coût négatif, un solde insuffisant et la modification d’une fiche appartenant à autrui. Simuler deux sauvegardes concurrentes et une erreur en cours de transaction. Vérifier qu’aucun débit isolé ou état incompatible ne subsiste.

### 6. Vérifier le parcours complet

Exécuter les deux chargeurs de catalogue, les tests `node --import tsx --test` du moteur et des fonctionnalités concernées, `pnpm typecheck`, `pnpm lint` et `git diff --check`. Vérifier dans le navigateur sur ordinateur et mobile la création, la progression jusqu’au rang 5, le report des choix, la baisse de rang, les activations et la réouverture.

**Critères de livraison.** Un Togashi peut obtenir ses six tatouages et ses cinq techniques, sans double attribution. Un personnage hors école peut recevoir un ajout libre autorisé sans gagner de droits d’école. Contrôler aussi les sorts, les katas, les kiho, les techniques des autres écoles et la lisibilité à l’impression. Rendre compte de la migration, des imports, des tests exécutés et des limites restantes.
