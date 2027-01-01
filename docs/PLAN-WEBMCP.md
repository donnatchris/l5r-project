# Création de personnages L5R 4e avec WebMCP

Plan fonctionnel retenu. L’implémentation est reportée à une prochaine demande. Les choix techniques restent ouverts.

## Objectif

Rendre progressivement le site accessible aux agents IA via WebMCP. Commencer par la création de personnages sous contraintes, puis étendre les outils à la consultation, à la modification des fiches et à la progression. Vérifier la compatibilité des assistants et navigateurs au moment de la reprise.

## Parcours du joueur

1. Le joueur décrit un concept, un rang cible ou un budget d’XP dans un assistant compatible avec la page ouverte.
2. L’IA interprète le concept et choisit les améliorations. Le moteur du site propose les achats compatibles, calcule les coûts et vérifie les rangs selon les règles de L5R 4e. Signaler toute règle manquante ou ambiguë.
3. Le joueur prévisualise la fiche complète avec les achats, les deux rangs, le budget demandé, le budget proposé, leur écart et le solde. Il peut demander une autre proposition ou annuler sans créer de personnage.
4. Seule la confirmation du joueur sur le site enregistre la fiche acceptée, une seule fois.

## Conventions retenues

- **XP.** « Avec 150 XP » fixe le budget de départ à 150 XP avant bonus éventuels. Aucun gain de progression automatique. Un solde est possible.
- **Rang.** « Rang 3 » vise exactement le rang de Réputation 3 et le rang d’école 3. Vérifier chacun séparément.
- **Priorité aux rangs.** Si aucune proposition trouvée ne respecte à la fois le budget et les deux rangs, l’IA peut augmenter le budget de départ. Limiter et signaler le dépassement sans présenter le coût obtenu comme un minimum démontré. Si le parcours empêche d’atteindre les deux rangs, expliquer le blocage.

## Exemple à vérifier à la reprise

> Crée-moi un bushi du Lion de rang 3 avec 150 XP, spécialisé dans le commandement.

Le joueur peut vérifier les deux rangs et tout dépassement des 150 XP avant de confirmer. La fiche enregistrée correspond à l’aperçu accepté. Le principal point à étudier sera la simulation complète avant enregistrement, car le site traite actuellement la création initiale et les achats en deux temps.
