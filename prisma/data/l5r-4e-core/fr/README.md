# Catalogue français du livre de base L5R 4e

Les quatorze fichiers localisent les entrées du [catalogue VO](../README.md). Les identifiants, slugs, types, liens, valeurs structurées et références suivent la VO de 2010. Les pages sont celles imprimées dans l’ouvrage anglais. Dans `sourcebooks.json`, le nom affiché est localisé et les métadonnées identifient l’édition anglaise.

Le catalogue comprend 216 sorts, 44 [kiho](kihos.md), 20 [tatouages](tattoos.md), 17 katas, 33 liens entre katas et écoles et 131 avantages ou désavantages. Les écoles utilisent les mêmes slugs de sorts et identifiants de groupes de choix dans les deux langues. Les 33 liens n’ont aucun champ d’affichage à traduire.

Les nouveaux intitulés français sont des propositions de travail fondées sur la VO et le glossaire. Les descriptions de sorts, d’avantages et de désavantages ont été traduites avec l’aide d’un modèle local. Les passages techniques incertains doivent être vérifiés à la page imprimée citée, notamment lorsqu’ils proviennent de l’OCR.

## Ordre tatoué Togashi

Les techniques des rangs 1, 3 et 5 matérialisent les dons de deux tatouages (VO, p. 114–115). Les fiches séparées suivent la pagination imprimée (13 p. 115 et 7 p. 116). « Rang de maîtrise » désigne le rang d’école Togashi. La VO ne précise pas l’unité de déplacement du Mille-pattes. L’épuisement s’applique à toute fin de l’effet.

La Mante reste active en permanence. L’Océan remplace le tatouage ordinaire actif. Par convention, le Phénix se déclenche sans l’interrompre, point non précisé p. 116. Le seuil « Épuisé » reprend le libellé de la feuille pour _Down_. Les délais sont suivis manuellement en temps de jeu. Aucun tarif ordinaire en XP n’est indiqué.

## Terminologie

Le [glossaire L5R 4e](../../../../.agents/skills/l5r-translation/references/GLOSSARY.md) sert de référence, notamment pour le rang de maîtrise, le rang de Réputation, le ND d’armure, les Augmentations et les emplacements de sorts. Les formes françaises des intitulés propres au catalogue restent des propositions lorsqu’elles ne sont pas attestées par la VF officielle de la 4e édition.

| Terme VO                        | Forme proposée                                | Provenance                                                                                                                                        |
| ------------------------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sense, Commune, Summon          | Sensation, Communion, Invocation              | Propositions corroborées par l’aide communautaire [Écoles L5R 4e](https://fr.scribd.com/document/697271251/L5R-EcolesV4). Exemple VO à la p. 220. |
| Battle                          | Art de la guerre                              | Proposition pour la compétence. Exemple VO à la p. 119.                                                                                           |
| Spellcraft                      | Art de la magie                               | Proposition pour la compétence. Exemple VO à la p. 220.                                                                                           |
| Assessment Roll, Focus Roll     | jet d’évaluation, jet de concentration        | Propositions pour les étapes du duel d’iaijutsu. Exemple VO à la p. 248.                                                                          |
| Dazed, Stunned                  | Hébété, Étourdi                               | Propositions pour deux états distincts cités à la p. 107 de la VO.                                                                                |
| Great Carpenter Wall, Kaiu Wall | Grande Muraille des Bâtisseurs, Muraille Kaiu | Propositions pour les deux appellations de la VO, aux p. 56 et 217.                                                                               |

## Vérifications de la VO

- Les deux occurrences d’« Armor IN » ont été relues dans le livre de base VO. La technique Suzume « La Pureté du chi » (p. 225) et la voie « Garde de l’Impératrice » (p. 252) portent toutes deux « Armor TN » sur la page imprimée. Leur traduction emploie « ND d’armure ».
- La VO imprimée donne « Iuchiban » dans le passage sur le Lièvre (p. 220) et « Jiujutsu » dans les compétences de l’école Usagi (p. 221). Les graphies imprimées sont reprises dans les champs d’affichage français.
- Le bonus des Kitsune reste celui de chaque profil source. Le profil de la Mante donne Intuition (p. 120) et celui du Renard donne Volonté (p. 219). La p. 217 présente pourtant le second comme une reprise du premier.

## Corrections des actions de combat

Les descriptions de Grande taille (p. 151), Rayon infernal (p. 186), Toucher le néant (p. 194) et Nul souffle pur (p. 273) ont été révisées à partir des entrées anglaises. Les dés sont affichés en notation française `g`. Pour Grande taille et Nul souffle pur, les [interprétations validées pour la table](../../../../docs/EXTRACTION-ACTIONS-COMBAT.md#interprétations-validées-pour-cette-table) précisent les passages ambigus.

Sur une base déjà initialisée, le seed général actualise uniquement les champs qui correspondent encore à la transcription d’origine. Pour appliquer ces seules corrections sur Docker local, exécuter `sh scripts/with-local-db.sh node --import tsx prisma/seed.ts --combat-texts`.
