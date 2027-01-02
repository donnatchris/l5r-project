import { Popover } from "@base-ui/react/popover";
import type { ReactNode } from "react";
import { cinzel } from "@/app/fonts";
import styles from "./character-sheet.module.css";

const ringAndTraitTopics = {
  AIR: {
    title: "Air",
    description:
      "L’Air représente la finesse, la rapidité, la subtilité et la perception des autres.",
    traits: "Réflexes (physique) et Intuition (mental)",
  },
  EARTH: {
    title: "Terre",
    description:
      "La Terre représente la résistance physique, la stabilité mentale et la détermination.",
    traits: "Constitution (physique) et Volonté (mental)",
  },
  FIRE: {
    title: "Feu",
    description:
      "Le Feu représente l’énergie, la créativité, l’intelligence et la coordination physique.",
    traits: "Agilité (physique) et Intelligence (mental)",
  },
  WATER: {
    title: "Eau",
    description:
      "L’Eau représente la puissance physique, la perception de l’environnement et l’adaptabilité.",
    traits: "Force (physique) et Perception (mental)",
  },
  VOID: {
    title: "Vide",
    description:
      "Le Vide représente l’harmonie intérieure, l’équilibre spirituel et la capacité à dépasser ses propres limites.",
  },
  REFLEXES: {
    title: "Réflexes (Reflexes)",
    description:
      "Les Réflexes mesurent la rapidité de réaction et la capacité à éviter les dangers.",
  },
  AWARENESS: {
    title: "Intuition (Awareness)",
    description:
      "L’Intuition mesure la compréhension des autres, la sensibilité sociale et la capacité à percevoir leurs intentions.",
  },
  STAMINA: {
    title: "Constitution (Stamina)",
    description:
      "La Constitution mesure l’endurance physique, la robustesse et la résistance aux agressions physiques.",
  },
  WILLPOWER: {
    title: "Volonté (Willpower)",
    description:
      "La Volonté mesure la détermination, la discipline mentale et la résistance aux pressions psychologiques.",
  },
  AGILITY: {
    title: "Agilité (Agility)",
    description: "L’Agilité mesure la coordination physique, la précision et la dextérité.",
  },
  INTELLIGENCE: {
    title: "Intelligence (Intelligence)",
    description:
      "L’Intelligence mesure les capacités de raisonnement, de mémorisation, d’apprentissage et de compréhension.",
  },
  STRENGTH: {
    title: "Force (Strength)",
    description:
      "La Force mesure la puissance musculaire et la capacité à exercer un effort physique.",
  },
  PERCEPTION: {
    title: "Perception (Perception)",
    description:
      "La Perception mesure l’acuité sensorielle et la capacité à observer et à détecter les éléments de l’environnement.",
  },
};

const topics = {
  ...ringAndTraitTopics,
  HIGH: {
    title: "Compétences nobles (High)",
    description:
      "La société rokugani valorise ces compétences intellectuelles, artistiques et sociales. Leur usage ne procure aucun gain automatique d’Honneur.",
  },
  BUGEI: {
    title: "Compétences de Bugei",
    description:
      "Ces compétences martiales, militaires et physiques relèvent du devoir du samouraï. Leur usage ne procure aucun gain automatique d’Honneur.",
  },
  MERCHANT: {
    title: "Compétences de marchand (Merchant)",
    description:
      "La société rokugani juge ces activités commerciales, artisanales et techniques indignes d’un samouraï. Leur pratique peut coûter de la Gloire, sans entraîner systématiquement de perte d’Honneur.",
  },
  LOW: {
    title: "Compétences dégradantes (Low)",
    description:
      "Utiliser une compétence dégradante va généralement à l’encontre du bushido. La connaître ne coûte rien en Honneur. L’utiliser entraîne normalement une perte qui dépend du rang d’Honneur actuel.",
  },
  spentXp: {
    title: "XP dépensés",
    description:
      "Ce total additionne les points d’expérience investis à la création et en cours de campagne, puis déduit les remboursements.",
  },
  remainingXp: {
    title: "XP restants",
    description:
      "C’est le solde de points d’expérience disponibles pour vos prochains achats. Il tient compte des XP de départ, des gains, des ajustements, des achats et des remboursements.",
  },
  voidPoints: {
    title: "Points de Vide (Void Points)",
    description:
      "Les points de Vide permettent au personnage de puiser dans ses ressources intérieures pour dépasser ses limites.",
  },
  rings: {
    title: "Anneaux et Traits",
    description:
      "L’Air, la Terre, le Feu et l’Eau associent chacun un Trait physique et un Trait mental. Le rang de chaque Anneau est égal au plus faible des deux rangs de Trait.",
  },
  skills: {
    title: "Compétences",
    description:
      "Une compétence mesure votre entraînement dans un domaine, du rang 1 au rang 10. La fiche indique le Trait habituel, mais le MJ peut en choisir un autre selon la situation.",
  },
  money: {
    title: "Argent",
    description:
      "Dans L5R 4e édition, les trois unités monétaires sont le koku, le bu et le zeni. La richesse d’un samouraï dépend aussi de son rang social et des ressources que son seigneur met à sa disposition.",
  },
  equipment: {
    title: "Équipement et ressources",
    description:
      "Le daimyō fournit généralement au samouraï ce dont il a besoin pour son service, des armes à l’armure en passant par le nécessaire de voyage. Il lui verse aussi une allocation pour ses achats personnels.",
  },
  armorTn: {
    title: "ND d’armure",
    description:
      "Le nombre de difficulté (ND) d’armure est le seuil à atteindre pour vous toucher. Si le jet d’attaque adverse égale ou dépasse ce nombre, l’attaque touche.",
  },
  reduction: {
    title: "Réduction",
    description:
      "Lorsqu’une attaque vous touche, soustrayez votre Réduction aux dégâts avant de compter vos blessures.",
  },
  combat: {
    title: "Combat",
    description:
      "Un round de combat dure de 3 à 10 secondes. Chaque participant joue normalement un tour par round.",
  },
  technique: {
    title: "Techniques d’école",
    description:
      "À la création, vous apprenez la technique de rang 1 de votre école. Dans la plupart des écoles de bushi et de courtisans, chaque nouveau rang d’école donne accès à une nouvelle technique.",
  },
  advantage: {
    title: "Avantages",
    description:
      "Un avantage représente un atout de votre personnage, comme un talent, un allié ou une possession. À la création, vous le payez avec vos XP.",
  },
  disadvantage: {
    title: "Désavantages",
    description:
      "Un désavantage impose une contrainte à votre personnage. À la création, il vous rapporte des XP supplémentaires à dépenser.",
  },
  spell: {
    title: "Sorts de shugenja",
    description:
      "Votre école détermine vos sorts de départ. À chaque nouveau rang d’école de shugenja, vous apprenez normalement 3 sorts gratuits que vous pouvez lancer à ce rang.",
  },
  kata: {
    title: "Katas",
    description:
      "Un kata est un enchaînement de postures et de mouvements de combat. Un bushi peut l’apprendre si son école y a accès et si son Anneau atteint le niveau de maîtrise requis.",
  },
  tattoo: {
    title: "Tatouages Togashi",
    description:
      "Les tatouages mystiques de l’Ordre Togashi confèrent chacun un pouvoir. Aux rangs d’école 1, 3 et 5, le moine choisit deux nouveaux tatouages.",
  },
  kiho: {
    title: "Kihō",
    description:
      "Au rang d’école 1, un moine de la Confrérie choisit 3 kihō gratuits et peut en acheter 1 de plus avec ses XP.",
  },
  honor: {
    title: "Honneur (Honor)",
    description:
      "L’Honneur mesure de 0 à 10 la fidélité du personnage aux principes du bushido. Ses actes et ses décisions le font évoluer, même sans témoins.",
  },
  taint: {
    title: "Souillure (Shadowlands Taint)",
    description:
      "La Souillure de l’Outremonde corrompt le corps et l’esprit. Les jets de Terre permettent de résister à sa progression. Sous le rang 1, elle est indétectable. Dès le rang 1, le jade brûle la peau. Les jets de compétences sociales subissent −1g0 au rang 3, puis −2g0 au rang 4. Au rang 5, Jigoku prend le contrôle du personnage, sauf si l’un de ses Anneaux atteint au moins 6. Le seuil passe alors à 7. (Livre de base, VO, p. 276–278.)",
  },
  status: {
    title: "Statut (Status)",
    description:
      "Le Statut situe le personnage dans la hiérarchie sociale et politique de Rokugan, sur une échelle de 0 à 10. Il détermine son autorité, ses privilèges et les marques de respect qui lui sont dues.",
  },
  glory: {
    title: "Gloire (Glory)",
    description:
      "La Gloire mesure de 0 à 10 la renommée publique du personnage. Elle évolue à mesure que ses actes et ses exploits se font connaître.",
  },
  infamy: {
    title: "Infamie (Infamy)",
    description: "Des actes criminels ou déshonorants peuvent valoir au personnage de l’Infamie.",
  },
  insight: {
    title: "Réputation (Insight)",
    description:
      "Les Anneaux et les compétences du personnage déterminent ses points de Réputation. Ces points fixent son rang de Réputation et lui permettent de progresser dans son école. Ses actes et sa renommée publique, mesurée par la Gloire, n’entrent pas dans ce calcul.",
  },
  insightRank: {
    title: "Rang de Réputation (Insight Rank)",
    description:
      "Ce rang dépend des points de Réputation et conditionne notamment l’accès aux nouvelles techniques d’école. Au rang 1, le samouraï débute. Au rang 10, ses capacités sont légendaires. Son rang d’école peut être différent, notamment s’il change d’école ou rejoint une école avancée.",
  },
  schoolRank: {
    title: "Rang d’école (School Rank)",
    description:
      "Ce rang mesure la maîtrise des enseignements d’une école. Chaque rang donne accès à une technique ou à des capacités spécifiques. Le rang 1 correspond aux premiers enseignements et le rang 5 à la maîtrise complète d’une école de base standard. Ce rang peut différer du rang de Réputation, notamment après un changement d’école ou l’entrée dans une école avancée.",
  },
};

export function SheetHelp({
  topic,
  children,
}: {
  topic: keyof typeof topics;
  children: ReactNode;
}) {
  const help = topics[topic];
  const { title, description } = help;
  return (
    <SheetPopover label={<span className={styles.helpLabel}>{children}</span>} title={title}>
      <Popover.Description>{description}</Popover.Description>
      {(topic === "glory" || topic === "infamy") && (
        <>
          <p>
            Pour reconnaître un personnage que l’on n’a jamais rencontré, il faut effectuer un jet
            de <strong>Connaissance : Héraldique / Intelligence</strong>.
          </p>
          <p>
            Le <strong>ND de base est de 50</strong>. Réduisez-le de 5 par rang de Gloire et de 5
            par rang d’Infamie du personnage à reconnaître.
          </p>
          <p>Les deux facilitent la reconnaissance, mais les réactions varient.</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <strong>Gloire</strong> — admiration, respect, fascination.
            </li>
            <li>
              <strong>Infamie</strong> — peur, méfiance, répulsion.
            </li>
            <li>
              <strong>Gloire et Infamie élevées</strong> — le personnage est célèbre, mais sa
              réputation est controversée.
            </li>
          </ul>
          <p className="mt-3 border-t pt-2 text-xs">Livre de base, 4e édition, VO, p. 93–94.</p>
        </>
      )}
      {"traits" in help && (
        <p>
          <strong>Traits associés.</strong> {help.traits}. Le rang de l’Anneau est égal au plus
          faible des deux rangs de Trait.
        </p>
      )}
      {topic === "money" && (
        <>
          <strong>1. Les monnaies</strong>
          <table className={styles.honorLoss}>
            <thead>
              <tr>
                <th>Monnaie</th>
                <th>Métal</th>
                <th>Équivalence</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Koku</th>
                <td>Or</td>
                <td>5 bu ou 50 zeni</td>
              </tr>
              <tr>
                <th scope="row">Bu</th>
                <td>Argent</td>
                <td>10 zeni</td>
              </tr>
              <tr>
                <th scope="row">Zeni</th>
                <td>Cuivre</td>
                <td>Plus petite unité</td>
              </tr>
            </tbody>
          </table>
          <p>
            Un koku représente traditionnellement la quantité de riz nécessaire pour nourrir une
            personne pendant un an.
          </p>
          <p>
            Les taux de conversion sont fixes dans les règles, mais le prix des marchandises peut
            varier selon les régions et les récoltes.
          </p>
          <strong>2. Argent et société</strong>
          <p>
            Un samouraï n’est normalement pas censé se préoccuper d’argent. Son seigneur doit lui
            fournir les ressources nécessaires à l’accomplissement de son devoir.
          </p>
          <p>
            Négocier les prix, marchander ou rechercher le profit personnel est généralement
            considéré comme indigne de sa condition. Certaines familles, comme les Yasuki et les
            Ide, sont néanmoins spécialisées dans le commerce.
          </p>
        </>
      )}
      {topic === "equipment" && (
        <>
          <p>
            Mieux vaut acheter une arme ou une armure supplémentaire avec discrétion. Certains
            seigneurs pourraient y voir un reproche sur la qualité de leur équipement.
          </p>
          <p className="mt-3 border-t pt-2 text-xs">Livre de base, 4e édition, p. 198.</p>
        </>
      )}
      {topic === "VOID" && (
        <p>
          Le Vide progresse directement, sans Trait associé. Son rang détermine la{" "}
          <strong>réserve maximale de points de Vide</strong>.
        </p>
      )}
      {topic in ringAndTraitTopics && (
        <>
          <p>
            Avant les bonus de création, les Traits et les Anneaux commencent au{" "}
            <strong>rang 2</strong>.
            {topic === "VOID" &&
              " Les moines de la Confrérie commencent avec un Vide de 3 (Livre de base, p. 231)."}
          </p>
          <h3 className="mt-3 border-t pt-2 font-semibold">Repères de rang</h3>
          <ul>
            <li>
              <strong>1</strong> · Capacités faibles
            </li>
            <li>
              <strong>2</strong> · Capacités humaines moyennes
            </li>
            <li>
              <strong>5</strong> · Capacités humaines exceptionnelles
            </li>
            <li>
              <strong>10</strong> · Capacités légendaires ou surnaturelles
            </li>
          </ul>
        </>
      )}
      {topic === "spentXp" && (
        <p>
          Un achat de <strong>3 XP</strong> augmente ce total de 3 et réduit vos XP restants
          d’autant. Un remboursement produit l’effet inverse.
        </p>
      )}
      {topic === "remainingXp" && (
        <p>
          En mode édition, saisissez <strong>+5</strong> pour ajouter 5 XP ou <strong>−2</strong>{" "}
          pour en retirer 2. Cet ajustement ne modifie pas les XP dépensés. Un solde négatif indique
          que les dépenses dépassent le budget disponible.
        </p>
      )}
      {topic === "voidPoints" && (
        <>
          <p>
            La réserve ne peut jamais dépasser le <strong>rang de l’Anneau du Vide</strong>.
            Dépenser un point ne réduit pas ce rang.
          </p>
          <h3 className="mt-3 border-t pt-2 font-semibold">Utilisation</h3>
          <p>
            Sauf capacité spéciale, vous pouvez dépenser <strong>1 point de Vide par round</strong>{" "}
            pour obtenir l’un des effets suivants.
          </p>
          <ul className="list-disc space-y-2 pl-5">
            <li>
              <strong>Avant le jet</strong>, ajoutez <strong>+1g1</strong> à un jet de compétence,
              de Trait, d’Anneau ou de lancement de sort. Ce bonus ne s’applique pas aux jets de
              dégâts.
            </li>
            <li>
              Faites passer une compétence du <strong>rang 0 au rang 1</strong> pour un jet afin
              d’éviter les pénalités d’absence de maîtrise.
            </li>
            <li>
              <strong>Dès l’annonce des dégâts</strong>, réduisez de 10 les blessures reçues d’une
              même source.
            </li>
            <li>
              <strong>Au début du round</strong>, augmentez votre ND d’armure de 10 pour ce round.
            </li>
            <li>
              <strong>Au début du round</strong>, augmentez votre Initiative de 10 pour le reste du
              combat.
            </li>
            <li>
              <strong>Au début du round</strong>, échangez votre Initiative avec celle d’un
              personnage consentant pour le reste du combat.
            </li>
            <li>
              Effectuez une action gratuite au niveau de blessure <strong>Épuisé (Down)</strong>.
            </li>
            <li>
              Activez une technique d’école, un kihō, un sort ou une autre capacité spéciale qui
              prévoit cette dépense.
            </li>
          </ul>
          <h3 className="mt-3 border-t pt-2 font-semibold">Récupération</h3>
          <p>
            <strong>Repos.</strong> Une nuit de repos suffisante reconstitue toute la réserve.
          </p>
          <p>
            <strong>Méditation.</strong> Après 30 minutes, réussissez un jet de Méditation / Vide
            (ND 20). Le nombre de points récupérés dépend de votre rang de Méditation.
          </p>
          <ul className="list-disc pl-5">
            <li>Rangs 1 à 2 · 1 point</li>
            <li>Rangs 3 à 6 · 2 points</li>
            <li>Rang 7 et plus · 3 points</li>
          </ul>
          <p>
            <strong>Cérémonie du thé.</strong> La cérémonie dure 30 minutes et réunit jusqu’à 5
            participants. Réussissez un jet de Cérémonie du thé / Vide (ND 15, +5 par participant
            au-delà du deuxième). Chaque participant récupère 1 point, ou 2 points à partir du rang
            5 en Cérémonie du thé.
          </p>
          <p>
            <strong>Capacités spéciales.</strong> Certaines techniques, certains sorts et certains
            avantages permettent aussi de récupérer des points de Vide.
          </p>
        </>
      )}
      {topic === "rings" && (
        <>
          <h3 className="mt-3 border-t pt-2 font-semibold">Les cinq Anneaux</h3>
          <ul className="space-y-1">
            {(["AIR", "EARTH", "FIRE", "WATER"] as const).map((key) => (
              <li key={key}>
                <strong>{topics[key].title}</strong> · {topics[key].traits}
              </li>
            ))}
            <li>
              <strong>Vide</strong> · Sans Trait associé, il détermine votre réserve maximale de
              points de Vide.
            </li>
          </ul>
          <h3 className="mt-3 border-t pt-2 font-semibold">Comment augmenter un Anneau ?</h3>
          <p>
            Avec <strong>Réflexes 3 et Intuition 2</strong>, votre Air vaut 2. Augmenter vos
            Réflexes seuls ne change rien à votre Air. En passant votre Intuition à 3, vous faites
            aussi passer votre Air à 3, sans coût supplémentaire.
          </p>
          <p>
            <strong>Trait.</strong> Le coût normal est de 4 × le nouveau rang en XP. Dans cet
            exemple, passer de 2 à 3 en Intuition coûte <strong>12 XP</strong>.
          </p>
          <p>
            <strong>Vide.</strong> Il augmente directement pour 6 × le nouveau rang en XP. Passer de
            2 à 3 coûte donc <strong>18 XP</strong>.
          </p>
          <p className="mt-3 border-t pt-2 text-xs">Livre de base, 4e édition, p. 76–78 et 103.</p>
        </>
      )}
      {topic === "skills" && (
        <>
          <h3 className="mt-3 border-t pt-2 font-semibold">Lire un jet de compétence</h3>
          <p>
            Lancez autant de dés que la somme des rangs de la compétence et du Trait. Gardez autant
            de dés que le rang du Trait. Leur total doit atteindre ou dépasser le niveau de
            difficulté (ND).
          </p>
          <p>
            Avec <strong>Kenjutsu 3 et Agilité 2</strong>, votre jet est de <strong>5g2</strong>.
            Lancez 5 dés et gardez-en 2.
          </p>
          <p>
            <strong>Sans formation</strong>, si le jet est permis, utilisez le Trait seul. Les 10
            n’explosent pas et aucune Augmentation, même gratuite, ne s’applique.
          </p>
          <h3 className="mt-3 border-t pt-2 font-semibold">Progression et spécialisations</h3>
          <p>
            Chaque rang coûte normalement autant d’XP que le rang atteint. Passer du rang 2 au rang
            3 coûte donc <strong>3 XP</strong>.
          </p>
          <p>
            Une spécialisation coûte <strong>2 XP</strong>. Si elle s’applique, vous pouvez relancer
            une fois les dés qui affichent 1. Par exemple, la spécialisation Katana s’applique aux
            jets de Kenjutsu effectués avec cette arme.
          </p>
          <p>
            Les capacités de maîtrise se débloquent le plus souvent aux rangs 3, 5 et 7. Survolez le
            nom de la compétence ou ouvrez-le pour consulter tous les rangs. Au rang 10, chaque jet
            de cette compétence bénéficie d’une Augmentation gratuite. Dans le lanceur, vous pouvez
            la consacrer à un effet ou réduire le ND de 5.
          </p>
          <p className="mt-3 border-t pt-2 text-xs">
            Livre de base, 4e édition, p. 79–80, 104 et 133.
          </p>
        </>
      )}
      {topic === "armorTn" && (
        <p>
          Votre ND de base vaut <strong>5 + 5 × Réflexes</strong>. Ajoutez le bonus de votre armure
          et les autres modificateurs applicables. Avec 3 en Réflexes et une armure qui donne +5,
          votre ND est de <strong>25</strong>.
        </p>
      )}
      {topic === "reduction" && (
        <p>
          Par exemple, si vous subissez 12 points de dégâts et que votre Réduction est de 3, vous
          encaissez <strong>9 blessures</strong>.
        </p>
      )}
      {(topic === "armorTn" || topic === "reduction") && (
        <p className="mt-3 border-t pt-2 text-xs">Livre de base, 4e édition, p. 81–85 et 198.</p>
      )}
      {topic === "combat" && (
        <>
          <h3 className="mt-3 border-t pt-2 font-semibold">Déroulement du round</h3>
          <p>
            <strong>Posture.</strong> Choisissez votre posture juste avant le jet d’Initiative. À
            chaque round suivant, vous pouvez en changer au début de votre tour, avant toute action.
          </p>
          <p>
            <strong>Initiative.</strong> À votre entrée en combat, lancez autant de dés que vos
            Réflexes + votre rang de Réputation et gardez autant de dés que vos Réflexes. Conservez
            ce score pour les rounds suivants, sauf modificateur.
          </p>
          <p>
            <strong>Tours.</strong> Agissez par Initiative décroissante. À votre tour, vous disposez
            normalement de <strong>1 action complexe ou 2 actions simples</strong>, plus les actions
            gratuites. Une attaque coûte normalement une action complexe.
          </p>
          <p>
            <strong>Réactions.</strong> Après le dernier tour, résolvez simultanément les effets de
            fin de round.
          </p>
          <h3 className="mt-3 border-t pt-2 font-semibold">Attaque et dégâts</h3>
          <p>
            Vous touchez si votre jet d’attaque atteint ou dépasse le ND d’armure adverse. Le{" "}
            <strong>ND d’armure de base vaut 5 + 5 × Réflexes</strong>. Appliquez ensuite les
            modificateurs applicables, notamment ceux de votre armure.
          </p>
          <p>
            En mêlée, ajoutez votre Force au nombre de dés lancés pour les dégâts de l’arme. Par
            exemple, avec une Force de 3 et un katana à 3g2, lancez <strong>6g2</strong>. Soustrayez
            la Réduction de la cible avant de compter ses blessures.
          </p>
          <p className="mt-3 border-t pt-2 text-xs">Livre de base, 4e édition, p. 81–85 et 198.</p>
        </>
      )}
      {topic === "technique" && (
        <>
          <h3 className="mt-3 border-t pt-2 font-semibold">Quand apprendre la suivante ?</h3>
          <p>
            Votre <strong>rang de Réputation</strong> mesure votre progression générale. Votre{" "}
            <strong>rang d’école</strong> mesure votre progression dans une école précise. Ces rangs
            peuvent différer si vous changez d’école.
          </p>
          <p>
            Par exemple, à <strong>150 points de Réputation</strong>, vous passez au rang 2. Si vous
            poursuivez votre formation dans la même école de bushi, vous pouvez alors apprendre sa
            technique de rang 2.
          </p>
          <h3 className="mt-3 border-t pt-2 font-semibold">Voies alternatives</h3>
          <p>
            Si vous remplissez les prérequis d’une voie, sa technique <strong>remplace</strong>{" "}
            celle du rang indiqué. Au rang suivant, vous reprenez la progression de votre école en
            sautant la technique remplacée.
          </p>
          <h3 className="mt-3 border-t pt-2 font-semibold">Shugenja et moines de la Confrérie</h3>
          <p>
            Ces écoles enseignent généralement une seule technique à la création. Aux rangs
            suivants, les shugenja apprennent normalement 3 sorts et les moines de la Confrérie 2
            kihō. Leur première voie alternative ne leur accorde qu’un sort ou un kihō en plus de sa
            technique. Les voies suivantes n’en accordent aucun.
          </p>
          <p className="mt-3 border-t pt-2 text-xs">
            Livre de base, 4e édition, p. 104–105, 231 et 245–246.
          </p>
        </>
      )}
      {topic === "advantage" && (
        <>
          <h3 className="mt-3 border-t pt-2 font-semibold">Coût en XP</h3>
          <p>
            Chaque avantage indique son coût et ses conditions. Le prix peut varier selon le rang
            choisi, votre clan ou votre école.
          </p>
          <p>
            Par exemple, <strong>Vertueux</strong> coûte <strong>3 XP</strong> et augmente votre
            Honneur de départ d’un rang au-delà de celui accordé par votre école.
          </p>
          <h3 className="mt-3 border-t pt-2 font-semibold">En campagne</h3>
          <p>
            L’acquisition dépend de la nature de l’avantage et de l’accord du MJ. Pour obtenir
            <strong> Alliés</strong>, par exemple, votre personnage doit avoir noué les relations
            correspondantes en jeu.
          </p>
          <p className="mt-3 border-t pt-2 text-xs">
            Livre de base, 4e édition, p. 145–146 et 155.
          </p>
        </>
      )}
      {topic === "disadvantage" && (
        <>
          <h3 className="mt-3 border-t pt-2 font-semibold">Plafond à la création</h3>
          <p>
            Le livre de base limite le gain total à <strong>10 XP</strong>. Votre campagne peut
            fixer un autre plafond. Vous pouvez choisir des désavantages au-delà de cette limite et
            leurs effets s’appliquent tous.
          </p>
          <p>
            Par exemple, avec le plafond de base, si vos désavantages valent déjà 8 XP et que vous
            en ajoutez un de 4 XP, vous gagnez encore <strong>2 XP</strong>, pour un total de{" "}
            <strong>10 XP</strong>.
          </p>
          <h3 className="mt-3 border-t pt-2 font-semibold">En campagne</h3>
          <p>
            Un événement en jeu peut entraîner un nouveau désavantage. Avec l’accord du MJ,
            ajoutez-le à la fiche et précisez les circonstances. Cet ajout ne rapporte aucun XP.
          </p>
          <p className="mt-3 border-t pt-2 text-xs">
            Livre de base, 4e édition, p. 145–146 et 156.
          </p>
        </>
      )}
      {topic === "spell" && (
        <>
          <h3 className="mt-3 border-t pt-2 font-semibold">Maîtrise maximale</h3>
          <p>
            Votre rang d’école fixe la maîtrise maximale des sorts que vous pouvez lancer. Appliquez{" "}
            <strong>+1 en cas d’affinité</strong> ou <strong>−1 en cas de faiblesse</strong> dans
            l’élément du sort. Au rang 1, vous pouvez donc atteindre la maîtrise 2 dans votre
            élément d’affinité. Un rang effectif de 0 empêche tout lancer dans cet élément.
          </p>
          <h3 className="mt-3 border-t pt-2 font-semibold">Lancer un sort</h3>
          <p>
            Lancez autant de dés que la somme de votre Anneau et de votre rang d’école effectif.
            Gardez autant de dés que votre Anneau. Le <strong>ND vaut 5 + 5 × la maîtrise</strong>.
          </p>
          <p>
            Avec Feu 3 et un rang d’école effectif de 2, lancez{" "}
            <strong>5g3 contre un ND de 15</strong> pour un sort de Feu de maîtrise 2. Il demande
            normalement 2 actions complexes, une par niveau de maîtrise.
          </p>
          <h3 className="mt-3 border-t pt-2 font-semibold">Emplacements quotidiens</h3>
          <p>
            Chaque Anneau donne autant d’emplacements que son rang dans son élément. Le Vide fournit
            une réserve utilisable pour tous les éléments. Un jet raté consomme un emplacement. Une
            interruption après un jet réussi le préserve.
          </p>
          <p className="mt-3 border-t pt-2 text-xs">
            Livre de base, 4e édition, p. 105 et 163–164.
          </p>
        </>
      )}
      {topic === "kata" && (
        <>
          <h3 className="mt-3 border-t pt-2 font-semibold">École et coût en XP</h3>
          <p>
            Le coût en XP est égal au <strong>niveau de maîtrise</strong>. Pour un kata d’Air de
            maîtrise 3 ouvert à toutes les écoles de bushi ou à la vôtre, il faut au moins
            <strong> 3 en Air et 3 XP</strong>.
          </p>
          <p>
            Si votre école de bushi appartient au même clan qu’une école indiquée sans être
            elle-même citée, votre Anneau compte pour un rang de moins. Dans cet exemple, il vous
            faut alors <strong>4 en Air</strong>. Le prix reste de 3 XP.
          </p>
          <h3 className="mt-3 border-t pt-2 font-semibold">En combat</h3>
          <p>
            Activez un kata par une <strong>action simple</strong>. Son effet dure jusqu’à
            l’expiration de la durée indiquée ou jusqu’à ce que vous y mettiez fin par une action
            gratuite. Vous ne pouvez maintenir qu’un seul kata actif à la fois.
          </p>
          <p className="mt-3 border-t pt-2 text-xs">Livre de base, 4e édition, p. 259.</p>
        </>
      )}
      {topic === "tattoo" && (
        <>
          <h3 className="mt-3 border-t pt-2 font-semibold">Activation et durée</h3>
          <p>
            Le tatouage doit être à découvert. Sauf indication contraire, son activation est une
            action gratuite et ses effets durent deux fois votre rang de maîtrise en rounds. Un seul
            tatouage peut être actif à la fois, sauf exception.
          </p>
          <p>
            Par exemple, tant que le <strong>Crabe</strong> est actif, vous gagnez une Réduction
            égale à votre Anneau de Terre.
          </p>
          <p className="mt-3 border-t pt-2 text-xs">Livre de base, 4e édition, p. 114–116.</p>
        </>
      )}
      {topic === "kiho" && (
        <>
          <h3 className="mt-3 border-t pt-2 font-semibold">Quels kihō choisir ?</h3>
          <p>
            Pour un choix gratuit comme pour un achat, la maîtrise du kihō ne peut pas dépasser la
            somme de <strong>l’Anneau associé et du rang d’école</strong>.
          </p>
          <p>
            Au rang 1, avec un Air de 2, vous pouvez apprendre des kihō d’Air de maîtrise 3 au
            maximum. Avec votre Vide initial de 3, vous pouvez atteindre la maîtrise 4 en Vide.
          </p>
          <h3 className="mt-3 border-t pt-2 font-semibold">Achats et progression</h3>
          <p>
            Un kihō de maîtrise 3 coûte <strong>3 XP</strong>. Le coût en XP est égal au niveau de
            maîtrise. Le nombre total de kihō achetés est limité à la somme de vos rangs dans les
            écoles de moines.
          </p>
          <p>
            Chaque nouveau rang d’école dans la Confrérie accorde <strong>2 kihō gratuits</strong>.
            Les kihō gratuits ne comptent jamais dans la limite d’achat.
          </p>
          <h3 className="mt-3 border-t pt-2 font-semibold">Exceptions d’école</h3>
          <p>
            <strong>Temples des Mille Fortunes.</strong> Vous commencez avec 4 kihō gratuits et
            pouvez toujours en acheter un cinquième.
          </p>
          <p>
            <strong>Sanctuaire des Sept Tonnerres.</strong> Vos 3 kihō de départ doivent relever du
            même élément. Votre maîtrise maximale augmente de 1 pour cet élément.
          </p>
          <h3 className="mt-3 border-t pt-2 font-semibold">Activation</h3>
          <p>Sauf pour les atemi ou indication contraire, choisissez une méthode.</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>Action gratuite en dépensant 1 point de Vide.</li>
            <li>Action complexe avec un jet de Méditation / Vide au ND 15.</li>
            <li>Action simple avec un jet de Méditation / Vide au ND 30.</li>
          </ul>
          <h3 className="mt-3 border-t pt-2 font-semibold">Hors Confrérie (règle optionnelle)</h3>
          <p>
            Avec l’accord du MJ, les autres moines peuvent acheter des kihō à 1,5 fois le coût
            normal. Les shugenja et les ninjas mystiques paient le double. Pour la maîtrise, les
            shugenja utilisent leur Anneau seul et les ninjas leur rang d’école seul.
          </p>
          <p className="mt-3 border-t pt-2 text-xs">
            Livre de base, 4e édition, p. 231–233, 261 et 266.
          </p>
        </>
      )}
      {topic === "honor" && (
        <>
          <p>
            Le <strong>rang d’Honneur</strong> correspond toujours à la partie entière de l’Honneur.
            Avec 6,7 en Honneur, le personnage est de rang 6.
          </p>
          <h3 className="mt-3 border-t pt-2 font-semibold">Gains et pertes d’Honneur</h3>
          <p>
            Respecter les sept vertus du bushido peut faire gagner de l’Honneur. Les enfreindre peut
            en faire perdre, même sans témoin. Ces vertus sont la Droiture, le Courage, la
            Compassion, la Courtoisie, la Sincérité, l’Honneur et la vertu de Devoir et Loyauté.
          </p>
          <p>
            <strong>10 points valent 1 rang.</strong> Le barème dépend de l’acte et du rang actuel
            (0, 1–2, 3–4, 5–6, 7–8 ou 9–10). En général, plus le rang est élevé, plus les gains
            diminuent et plus les pertes augmentent. Le MJ juge des circonstances et des exceptions.
          </p>
          <p>
            Par exemple, au rang 3, secourir un ennemi blessé rapporte 6 points et accepter un
            pot-de-vin en fait perdre 3 (Livre de base, tableau 2.1, p. 91).
          </p>
          <h3 className="mt-3 border-t pt-2 font-semibold">Effets de l’Honneur</h3>
          <p>
            <strong>Résistance.</strong> Ajoutez ce rang au résultat des jets pour résister à
            l’Intimidation, à la Tentation et à la Peur. Les autres jets sociaux ne bénéficient
            d’aucun bonus général. Certaines capacités spéciales utilisent aussi ce rang.
          </p>
          <p>
            Pour connaître le rang d’Honneur d’un autre samouraï, réussissez un jet de{" "}
            <strong>Connaissance : bushido / Intuition (ND 30)</strong>.
          </p>
          <h3 className="mt-3 border-t pt-2 font-semibold">Jet d’Honneur (règle optionnelle)</h3>
          <p>
            <strong>Une fois par séance</strong>, après avoir raté un jet de compétence, de Trait,
            d’Anneau ou de sort, vous pouvez tenter un jet d’Honneur contre le même ND. Lancez et
            gardez autant de dés que votre rang d’Honneur. Si ce nouveau jet échoue, vous perdez{" "}
            <strong>10 points d’Honneur (1 rang)</strong>.
          </p>
        </>
      )}
      {topic === "LOW" && (
        <>
          <table className={styles.honorLoss}>
            <thead>
              <tr>
                <th scope="col">Rang d’Honneur</th>
                <th scope="col">Perte d’Honneur</th>
              </tr>
            </thead>
            <tbody>
              {[
                ["0", "Aucune"],
                ["1–2", "−0,1"],
                ["3–4", "−0,2"],
                ["5–6", "−0,3"],
                ["7–8", "−0,6"],
                ["9–10", "−0,9"],
              ].map(([rank, loss]) => (
                <tr key={rank}>
                  <th scope="row">{rank}</th>
                  <td>{loss}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>Le MJ peut annuler la perte si des circonstances honorables justifient cet usage.</p>
        </>
      )}
    </SheetPopover>
  );
}

export function SheetPopover({
  triggerClassName = styles.skillTrigger,
  popupClassName = "",
  modal = false,
  label,
  title,
  children,
}: {
  triggerClassName?: string;
  popupClassName?: string;
  modal?: boolean;
  label: ReactNode;
  title: string;
  children: ReactNode;
}) {
  return (
    <Popover.Root modal={modal}>
      <Popover.Trigger
        className={triggerClassName}
        openOnHover={!modal}
        delay={180}
        closeDelay={120}
      >
        {label}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner
          className={styles.skillPositioner}
          side="top"
          align="start"
          sideOffset={8}
          collisionPadding={12}
        >
          <Popover.Popup className={`${styles.skillPopup} ${popupClassName}`}>
            <Popover.Title className={cinzel.className}>{title}</Popover.Title>
            {children}
            {modal && <Popover.Close className="sr-only focus:not-sr-only">Fermer</Popover.Close>}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
