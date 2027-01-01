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
  honor: {
    title: "Honneur (Honor)",
    description:
      "L’Honneur mesure de 0 à 10 la fidélité du personnage aux principes du bushido. Ses actes et ses décisions le font évoluer, même sans témoins.",
  },
  status: {
    title: "Statut (Status)",
    description:
      "Le Statut situe le personnage dans la hiérarchie sociale et politique de Rokugan, sur une échelle de 0 à 10. Il détermine son autorité, ses privilèges et les marques de respect qui lui sont dues.",
  },
  glory: {
    title: "Gloire (Glory)",
    description:
      "La Gloire mesure de 0 à 10 la renommée publique du personnage. Elle évolue à mesure que ses actes et ses exploits se font connaître. L’Infamie représente sa notoriété négative.",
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
      {"traits" in help && (
        <p>
          <strong>Traits associés.</strong> {help.traits}. Le rang de l’Anneau est égal au plus
          faible des deux rangs de Trait.
        </p>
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
          En mode édition, saisissez <strong>+5</strong> pour ajouter 5 XP ou <strong>−2</strong> pour
          en retirer 2. Cet ajustement ne modifie pas les XP dépensés. Un solde négatif indique que
          les dépenses dépassent le budget disponible.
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
  label,
  title,
  children,
}: {
  label: ReactNode;
  title: string;
  children: ReactNode;
}) {
  return (
    <Popover.Root>
      <Popover.Trigger className={styles.skillTrigger} openOnHover delay={180} closeDelay={120}>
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
          <Popover.Popup className={styles.skillPopup}>
            <Popover.Title className={cinzel.className}>{title}</Popover.Title>
            {children}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
