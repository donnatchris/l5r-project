# Cas de vérification

Ces extraits sont fictifs. Pour éprouver le skill, traduire les entrées, puis comparer le résultat aux invariants indiqués.

## Intitulé hybride et récit

- VO — `Kakita Bushi School`
- VF proposée — « École de bushi Kakita »
- VO — `The daimyo greeted the shugenja as she laid her wakizashi on the mat.`
- VF — « Le daimyo salua la shugenja tandis qu’elle posait son wakizashi sur la natte. »

Vérifier que `Kakita`, `bushi`, `daimyo`, `shugenja` et `wakizashi` restent reconnaissables et qu’aucun équivalent français n’est substitué à un terme japonais. Le titre reste une proposition tant que le libellé officiel correspondant n’a pas été vérifié.

## Règle, choix et exception

- VO — `Once per day, if you have at least 3 ranks in Kenjutsu and are wielding a katana or a wakizashi, you may add a bonus equal to +1 per rank in Kenjutsu to your next attack roll instead of gaining an additional die, unless the target is prone.`
- VF — « Une fois par jour, si vous avez au moins 3 rangs en kenjutsu et maniez un katana ou un wakizashi, vous pouvez ajouter à votre prochain jet d’attaque un bonus de +1 par rang en kenjutsu au lieu de gagner un dé supplémentaire, sauf si la cible est à terre. »

Vérifier que le seuil de 3 rangs s’applique dans les deux cas, que l’action est facultative, que le bonus s’applique au prochain jet avec le bon signe et qu’il remplace le dé. L’état de la cible reste une exception. La phrase n’interdit pas explicitement de manier les deux armes à la fois.

## Ambiguïté à signaler

- VO — `Choose one target. Both targets must be within range.`
- VF — « Choisissez une cible. Les deux cibles doivent être à portée. »

Signaler que la source introduit une seule cible avant d’en mentionner deux. Garder les deux indications dans la traduction et demander quelle cible manque ou quel énoncé doit être rectifié avant toute intégration mécanique.

## JSON avec interpolations

Entrée fictive. Dans cet exemple, seuls `nameFr` et `descriptionFr` sont des champs d’affichage à compléter.

```json
{
  "slug": "akodo-bushi",
  "nameEn": "Akodo Bushi School",
  "nameFr": "",
  "descriptionEn": "**Requires** at least {minRank} ranks in Kenjutsu.",
  "descriptionFr": "",
  "requirement": { "kind": "SKILL_RANK", "skillId": "kenjutsu", "minRank": 3 },
  "source": { "bookId": "example-vo", "page": 12 }
}
```

Résultat attendu pour les champs d’affichage

```json
{
  "nameFr": "École de bushi Akodo",
  "descriptionFr": "**Prérequis** : au moins {minRank} rangs en kenjutsu."
}
```

Vérifier l’égalité de tous les autres champs avant et après traduction, y compris les chaînes VO, la valeur d’enum, la référence et les nombres. Garder le placeholder `{minRank}` et les délimiteurs Markdown `**`.
