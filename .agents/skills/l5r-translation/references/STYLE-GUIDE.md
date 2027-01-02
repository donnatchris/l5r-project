# Guide stylistique

## Conventions rédactionnelles

- **Descriptions narratives.** Écrire un français naturel et précis. Respecter le point de vue, le registre, le degré de formalité et le ton de fantasy d’inspiration japonaise du texte source. Garder les images du texte sans leur ajouter de détails historiques ou culturels.
- **Descriptions mécaniques.** Employer des phrases directes et un vocabulaire stable. Garder toutes les conditions au plus près de l’effet auquel elles s’appliquent. Employer la même traduction pour le même concept dans les titres, le corps du texte et l’interface, sauf exception documentée.
- **Titres et noms d’options.** Employer la casse française et garder les majuscules des noms propres et des appellations consacrées. Pour un intitulé hybride, conserver les mots japonais et traduire les éléments anglais selon le contexte et les attestations.
- **Interface.** Privilégier des libellés courts et explicites. Garder visibles les unités et les distinctions utiles au joueur, notamment entre rang, niveau et valeur temporaire. Employer les abréviations déjà documentées pour l’interface.
- **Typographie.** Dans le texte visible, employer les accents, les guillemets français et les espaces insécables adaptées avant la ponctuation haute quand le format le permet. Accentuer les capitales. Appliquer les pluriels français ordinaires, conserver la cohérence des graphies japonaises et suivre les conventions des [termes à préserver](DO-NOT-TRANSLATE.md).

## Vérification des règles

Comparer chaque effet, coût et prérequis avec la source et vérifier les valeurs, le signe, les unités, les bonus et malus, les plafonds, les durées, le nombre d’utilisations, le déclencheur, les restrictions, les exceptions et les cibles. Préserver la portée et le groupement de ET, OU et NON, y compris à l’intérieur des exceptions. Conserver la notation des dés et les formules lorsqu’elles ont une fonction technique.

| Formulation VO       | Point à vérifier                                                                                      |
| -------------------- | ----------------------------------------------------------------------------------------------------- |
| `may` / `must`       | Possibilité ou permission (« peut ») / obligation (« doit »).                                         |
| `instead`            | L’effet se substitue à celui qu’indique la phrase.                                                    |
| `unless`             | L’exception porte sur la même condition ou conséquence que dans la source.                            |
| `at least` / `up to` | Borne minimale / maximale, avec le même caractère inclusif.                                           |
| `once per day`       | Une fois par jour. Conserver le repère temporel même si l’interface emploie d’autres unités de suivi. |
| `per rank`           | Par rang. Garder l’entité à laquelle le rang appartient.                                              |
| `additional`         | Supplément par rapport à la valeur de départ.                                                         |
| `equal to`           | Égalité avec la valeur et l’entité indiquées.                                                         |

Signaler une ambiguïté ou une incohérence avec le passage, sa référence et les lectures possibles. Si une décision change le comportement de la règle, demander une clarification avant de l’appliquer. Documenter tout erratum applicable avec sa propre référence et signaler la différence. Les exemples de ce skill sont des tests de traduction et ne constituent pas des règles de jeu.

## Données structurées et Markdown

- Identifier les champs d’affichage à partir du format réel et de ses consommateurs. Traduire uniquement les valeurs lisibles par l’utilisateur, en conservant la VO dans les champs dédiés quand ils existent.
- Conserver les clés, types, slugs, identifiants, valeurs d’enum, références d’entités, métadonnées bibliographiques, structures d’effets et de prérequis et toutes leurs valeurs techniques. Le fait qu’une valeur soit une chaîne ne suffit pas pour autoriser sa traduction.
- Préserver variables, interpolations, placeholders, séquences d’échappement, balises et syntaxe. En Markdown, traduire le texte visible en conservant les destinations des liens et en contrôlant les ancres liées aux titres traduits. Préserver les identifiants d’ancre existants selon le mécanisme pris en charge.
- Comparer le diff aux seuls champs ou fragments d’affichage ciblés. Vérifier la syntaxe et appliquer les validations existantes, notamment Zod et les contraintes du modèle Prisma, selon le format. Si aucun champ localisable n’existe, signaler le cas sans modifier le schéma.
