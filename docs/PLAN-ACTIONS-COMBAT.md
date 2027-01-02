# Attaques de toutes les sources dans la fiche L5R

Permettre au joueur de retrouver dans Combat les attaques que lui donnent ses armes et les capacités de son personnage.

## Périmètre

- Examiner tout le Livre de base de L5R 4e dès la première version. Couvrir armes, sorts, kihos, techniques, avantages, katas et tatouages à l’aide du même modèle. Intégrer tous les profils pertinents et signaler les règles manquantes ou ambiguës avec leur référence.
- Rédiger un guide destiné aux agents chargés d’extraire les capacités des prochains suppléments.
- Réserver les lignes du tableau aux attaques qui infligent directement des dégâts, y compris si elles produisent aussi un autre effet. Les variantes et modificateurs restent rattachés aux attaques compatibles.
- Regrouper les actions dans un tableau unique avec des séparateurs discrets entre les catégories « Armes et mains nues », « Sorts », « Kihos » et « Autres capacités ».
- Proposer les variantes sur les attaques compatibles. Coup dévastateur s’utilise avec une arme lourde (Livre de base, p. 106).
- Appliquer les modificateurs à l’attaque concernée sans la dupliquer. Mains de pierre modifie les dégâts à mains nues (Livre de base, p. 150).
- Lancer une attaque de sort depuis Combat utilise le même jet et les mêmes réserves que dans Sorts. Décompter un seul emplacement par incantation et actualiser les deux sections. Le jet de dégâts ne dépense aucun emplacement supplémentaire.
- Un clic sur le nom déplie les règles complètes, les conditions et la référence de l’action. Ouvrir les détails ne lance aucun jet et ne dépense aucune ressource. La fréquence reste visible quand le joueur replie les détails.
- Proposer les jets principaux d’attaque ou d’incantation et les dégâts. Réserver les effets secondaires à la description dépliable. Pour Tempête d’Air (Livre de base, p. 167), le joueur lance l’incantation et les 1g1 dégâts depuis Combat. Il règle à la table l’opposition qui détermine le renversement.
- Conserver les références aux ouvrages et aux pages pour chaque effet.

## Fréquences dans le bloc d’attaque

Afficher la fréquence en petits caractères lisibles dans le bloc d’attaque, même lorsque les détails sont repliés. Préciser la période et, si nécessaire, la cible ou le rang dont dépend la limite.

Le joueur suit les utilisations lui-même. Aucun compteur, blocage ou décompte automatique pour ces limites. Seuls les sorts consomment automatiquement un emplacement lors de l’incantation. Conserver les commandes existantes de dépense volontaire de Vide.

Exemple de fréquence sous Coup dévastateur (Livre de base, p. 106) : « 1 fois par rencontre ». Comme les déferlantes (p. 265) entrave la cible sans la blesser et reste hors du tableau.

## Modèle proposé

Le type Attack actuel décrit les attaques physiques d’un équipement. Il exige une compétence et un trait. Un profil commun CombatAction associerait une source à une action, une variante ou un modificateur. Le moteur conserverait les calculs propres aux armes et aux sorts.

Associer les profils à l’identifiant stable de chaque source du catalogue et les valider avec Zod. Réutiliser les profils d’armes existants. Vérifier les règles et les références avant d’activer un profil et signaler les cas ambigus. Cette approche permet de commencer sans migration de base de données.

## Guide pour les prochains livres

Emplacement proposé : `docs/EXTRACTION-ACTIONS-COMBAT.md`, référencé dans la section « Reference documents » du fichier `AGENTS.md` à la racine du dépôt.

Le guide expliquera comment vérifier l’édition, relever le livre, la page et l’identifiant stable, puis classer chaque capacité comme attaque directe, variante, modificateur ou capacité hors tableau. Il précisera le traitement des conditions, des fréquences, des emplacements de sorts et des effets secondaires.

Inclure un exemple vérifié de chaque catégorie et un contre-exemple, les contrôles Zod, les tests de règles et la procédure à suivre en cas d’ambiguïté. Prévoir un bilan par livre pour distinguer les entrées examinées, intégrées, exclues et en attente de clarification.

[Document de conception dans Pages](https://chatgpt.com/space/page_a646f1790a9881919df6790f046e9c9e)
