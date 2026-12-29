---
name: l5r-translation
description: Traduit et révise en français les contenus anglais du jeu de rôle Legend of the Five Rings, 4e édition (AEG), notamment le référentiel d'options, les données structurées et les libellés de l'interface.
---

# Traduire L5R 4e

1. Identifier le type de contenu, son usage et l’ouvrage de quatrième édition. Préserver les références de la VO et relever celles de la VF séparément. Écarter les autres éditions comme sources terminologiques et mécaniques.
2. Consulter les rubriques utiles du [glossaire](references/GLOSSARY.md) et les [termes à préserver](references/DO-NOT-TRANSLATE.md). **Les termes japonais présents dans la VO restent en japonais dans la VF**, y compris dans un intitulé dont le reste est en anglais. Reprendre leur graphie source, sauf graphie japonaise différente attestée dans la VF officielle de la 4e édition.
3. Vérifier les équivalents dans la VF officielle de la 4e édition lorsqu’une source autorisée est accessible. Appliquer le libellé officiel correspondant au même concept et au même contexte. Documenter les sources divergentes. En l’absence d’attestation, utiliser une proposition cohérente et la signaler comme telle.
4. Traduire puis comparer le résultat à la source en suivant le [guide stylistique](references/STYLE-GUIDE.md). Conserver le sens, les ambiguïtés et les données de règle. Pour le JSON, TypeScript ou Markdown, limiter les changements aux contenus destinés à la lecture et préserver les contrats de données.
5. Signaler les termes nouveaux, ambigus ou non vérifiés qui affectent le livrable, ainsi que les incohérences du texte source. Proposer les enrichissements du glossaire avec leur statut et les références disponibles. Toute modification d’une traduction validée demande une justification et l’accord du mainteneur avant application.

Les [exemples](references/EXAMPLES.md) servent à vérifier la conservation des termes japonais, des mécaniques et des valeurs techniques.
