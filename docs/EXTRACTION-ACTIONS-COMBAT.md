# Extraire les actions de combat d’un ouvrage

## Préparer le relevé

1. Vérifier le titre, l’édition **L5R 4e** et la pagination imprimée. Ne jamais emprunter une règle à une autre édition. Sur un PDF, distinguer la page du lecteur et le numéro imprimé.
2. Partir de la liste complète des entrées du catalogue de l’ouvrage, y compris les voies alternatives, les choix d’avantages et les attaques conditionnelles. Lire la description, les encadrés et les conditions. La recherche de « dégâts », « Blessures », « VD », « DR », « Wounds », « strike » ou d’une notation en dés ne suffit pas.
3. Relever pour chaque effet l’identifiant stable complet, le livre, la page de début et, le cas échéant, la page de fin. Vérifier la concordance VO/VF. Garder la référence de la règle de catégorie et celle de l’arme ou de la munition. Les noms traduits et positions dans les listes ne sont pas des clés.
4. Si un chiffre, un arrondi, une condition ou une référence manque, consigner le passage à vérifier, sa page et la conséquence dans le bilan. Laisser la partie incertaine inactive. Ne pas déduire une valeur d’un exemple d’une autre édition.

## Classer avant de coder

| Classe          | Décision                                                                                                             | Exemple du Livre de base                                                                                                                                    |
| --------------- | -------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Attaque directe | L’effet inflige des dégâts, même si une condition, un contact ou un jet adverse les déclenche. Créer une ligne.      | Tempête d’Air, p. 167, `l5r-4e-core-spell-tempest-of-air` donne une incantation et 1g1 dégâts. L’opposition Terre contre Air reste dans le texte.           |
| Variante        | L’action emploie une attaque existante selon une modalité particulière. La proposer sur les seuls modes compatibles. | Coup dévastateur, p. 106, `l5r-4e-core-hida-bushi-school-devastating-blow` ignore 4 de Réduction avec une arme lourde, 1 fois par rencontre.                |
| Modificateur    | Ajuster le jet ou son résultat sur place. Distinguer effet permanent, choix et activation.                           | Mains de pierre, p. 150, `l5r-4e-core-trait-hands-of-stone` ajoute 0g1 aux dégâts à mains nues.                                                             |
| Hors tableau    | Aucun dégât direct ni changement de l’attaque compatible. Garder la fiche de la capacité.                            | Comme les déferlantes, p. 265, `l5r-4e-core-kiho-as-the-breakers` retire une action simple. La frappe atemi ne suffit pas à en faire une attaque de dégâts. |

Autre contre-exemple, Rage inextinguible (p. 185, `everburning-rage`) simule un niveau de blessure sans infliger de Blessures. Les soins, la perte d’Anneaux et les changements de durée d’action seuls restent hors tableau. Une arme élémentaire utilisable par le lanceur donne accès à son attaque après l’incantation. Un esprit doté de ses propres caractéristiques agit pour son compte.

## Raccorder le livre

- Conserver les profils physiques sous `equipmentSchema` et leurs calculs dans `weaponRolls`. Ne pas recopier une arme pour y mettre une technique. Pour une arme créée par un sort, vérifier sa VD propre et les conditions de remplacement de la compétence.
- Utiliser comme modèle `prisma/data/l5r-4e-core/combat-actions.json`, `src/rules-engine/core-combat.ts` et `combat-actions.ts`. Créer le registre du supplément avec son propre identifiant de livre. Valider chaque profil par `combatActionSchema`, puis contrôler l’existence de l’entrée, sa nature, son texte, sa page et l’unicité des identifiants. Valider également les données du catalogue par Zod. Ne jamais exécuter une formule textuelle.
- Associer les profils aux seules acquisitions enregistrées, filtrer les avantages remboursés et vérifier les choix de variante. Transmettre à la fiche uniquement les profils retenus. Pour un effet conditionnel, préciser la cible, la posture, le mode de l’arme, les traits ou Anneaux, le rang d’école concerné et les exclusions de cumul. Tester le changement de mode. Ajouter les bonus avant le plafond de dés (p. 77).
- Écrire la limite dans `frequency`, avec la période, la cible et le rang éventuels. Par exemple, « 1 fois par mois dans une même zone » (p. 173). L’afficher en dehors des détails. Le joueur suit les usages. Ne pas ajouter de compteur, verrou ou dépense automatique de Vide.
- Réutiliser `spellCasting` et `CastButton` pour **toute** incantation. Un seul appel à `spendSpellCastAction` au lancement avec la réserve choisie, élément ou Vide (p. 163). Les dégâts, les attaques suivantes d’une même invocation et la consultation des règles ne dépensent rien. Signaler les dépenses facultatives séparément.
- Afficher les conditions et le texte complet avec la source dans les détails. Garder les conséquences secondaires, jets de résistance, soins, renversements et autres arbitrages dans ce texte. Ne jamais activer une option en ouvrant les détails.

## Vérifications

Écrire des tests positifs et négatifs avec les identifiants réels, la page, les dés avant et après modification, l’absence d’effet pour une cible incompatible, les conditions, fréquences et cumuls. Vérifier une fiche sans profil, les ressources épuisées, puis une incantation avec et sans Vide. Contrôler que les deux sections reflètent le même solde, que déplier une règle ne lance rien et que chaque limite reste visible sur petit écran.

Le dépôt fournit `Dockerfile.postgres-test` et `scripts/with-local-db.sh`. Utiliser le conteneur local initialisé avec son catalogue. Les tests de Combat et d’Équipement annulent leurs écritures dans une transaction.

```sh
npm run db:deploy:local
sh scripts/with-local-db.sh env TEST_COMBAT=1 TEST_EQUIPMENT=1 node --import tsx --test 'src/**/*.test.ts'
npm run typecheck
npm run lint
```

## Bilan du Livre de base

Périmètre du relevé initial, catalogues VO et VF de `prisma/data/l5r-4e-core`. Compter une source une fois, même si elle possède plusieurs modes ou effets. Les 63 désavantages ne sont pas compris dans les 68 avantages. Les règles générales de posture et les maîtrises restent dans leurs modules existants.

| Catalogue                        | Examinées | Intégrées | Exclues | En attente |
| -------------------------------- | --------: | --------: | ------: | ---------: |
| Équipement, mains nues comprises |       137 |        47 |      90 |          0 |
| Sorts                            |       216 |        39 |     177 |          0 |
| Kihos                            |        44 |         9 |      35 |          0 |
| Techniques                       |       270 |        79 |     191 |          0 |
| Avantages                        |        68 |         7 |      61 |          0 |
| Katas                            |        17 |         7 |      10 |          0 |
| Tatouages                        |        20 |         4 |      16 |          0 |
| **Total**                        |   **772** |   **192** | **580** |      **0** |

Les 47 entrées physiques comprennent 42 profils d’attaque et 5 munitions (p. 199). Les 145 autres profils comprennent les variantes et les modificateurs. Une intégration peut se limiter à une règle appliquée à la table, par exemple le choix des dés à modifier après un jet. Les attaques des esprits de Lève-toi, Air, Terre et Eau (p. 173, 180 et 192) sont exclues car elles utilisent les caractéristiques des esprits.

### Interprétations validées pour cette table

En l’absence d’une règle d’arrondi explicite, arrondir au plus proche. À mi-chemin, retenir l’entier supérieur. Conserver les arrondis explicitement prescrits par une règle.

- **Grande taille**, p. 151, `large`. Lire « 1 KO » comme +1g0 aux dégâts, uniquement en mêlée avec une arme de taille Grande, indépendamment de la compétence.
- **Défendre jusqu’à la mort**, p. 252, `empress-guard-to-defend-unto-death`. Ajouter la moitié du rang d’Honneur aux jets d’attaque et de Perception. Un rang de 5 donne +3.
- **Frapper depuis les ténèbres**, p. 129, `shosuro-infiltrator-school-strike-from-darkness`. Choisir entre le rang d’école entier en embuscade et le demi-rang contre une cible affectée par un état. Les deux bonus ne se cumulent pas.
- **Nul souffle pur**, p. 273, `no-pure-breaths`. Lancer et garder autant de dés que l’Air de la victime. Ajouter +1g0 par Augmentation de dégâts. Le malus au ND reste dans la description.

### Limites des profils intégrés

- Rayon infernal (p. 186) utilise 10g10, confirmé par « 10k 10 » en VO. La transcription française initiale affichait « 10 000 10 ». Toucher le néant (p. 194) inflige bien 1g1 en VO.
- Les armes élémentaires (p. 168, 175, 181 et 187) utilisent leur forme de base. Les formes alternatives, les Augmentations, les bonus liés à des conditions externes non renseignées et les dépenses facultatives restent à arbitrer à la table. Le dialogue de jet permet de corriger les dés.
- Les effets après le jet, dont La Victoire du Lion (p. 119) et Le Dernier Silence (p. 129), se résolvent manuellement. La Force de Suitengu (p. 249) n’impute pas automatiquement les emplacements facultatifs. Les limites de fréquence ne modifient aucune réserve.

Pour chaque supplément, ajouter le même bilan, les références des exclusions litigieuses et la liste des points à vérifier avant activation.
