import { Popover } from "@base-ui/react/popover";
import { ListChecks, Shield, Swords } from "lucide-react";
import { SheetPopover } from "./sheet-help";
import styles from "./character-sheet.module.css";

const listStyle = "space-y-3 [&_dt]:border-t [&_dt]:pt-2";

const maneuvers = [
  [
    "Garde",
    "0 Augmentation",
    "Par une action simple, sans jet d’attaque, protégez une personne à 5 pieds ou moins. Jusqu’à votre prochain tour, tant qu’elle reste à cette distance, elle gagne +10 au ND d’armure et vous subissez −5 au vôtre. Impossible en Assaut.",
  ],
  [
    "Dégâts accrus",
    "1 Augmentation ou plus",
    "Ajoutez +1g0 aux dégâts par Augmentation. Pour les capacités qui réduisent le coût en Augmentations, celles de cette manœuvre comptent comme un seul effet par round.",
  ],
  [
    "Coup ciblé",
    "1 à 4 Augmentations",
    "Visez un membre (1), une main ou un pied (2), la tête (3), un œil, une oreille ou un doigt (4). Aucun effet supplémentaire n’est automatique. Le MJ décide des conséquences selon les dégâts.",
  ],
  [
    "Feinte",
    "2 Augmentations",
    "Ajoutez aux dégâts la moitié de la marge de réussite au-dessus du ND modifié, avec un maximum de 5 × votre rang de Réputation. Par exemple, contre un ND d’armure de 20, un jet de 38 contre le ND augmenté à 30 ajoute 4 dégâts.",
  ],
  [
    "Renversement",
    "2 ou 4 Augmentations",
    "Comptez 2 Augmentations contre un bipède et 4 contre un quadrupède. Seules ces cibles sont admissibles. Si vous touchez, infligez les dégâts normaux, puis faites un jet de Force en opposition. Si vous gagnez, la cible tombe à terre.",
  ],
  [
    "Désarmement",
    "3 Augmentations",
    "Visez une arme tenue en main. Si vous touchez, infligez 2g1 dégâts sans ajouter votre Force. Si vous gagnez ensuite un jet de Force en opposition, la cible lâche son arme. La ramasser coûte une action simple. Le MJ peut autoriser une lame d’acier à briser une arme comportant du bois.",
  ],
  [
    "Attaque supplémentaire",
    "5 Augmentations",
    "Annoncez les 5 Augmentations sur votre première attaque. Si elle touche, résolvez ses dégâts, puis effectuez immédiatement une seconde attaque. Une seule fois par tour.",
  ],
] as const;

export function CombatReferences() {
  return (
    <div className={styles.combatReferences}>
      <SheetPopover
        triggerClassName={styles.combatReference}
        title="Postures de combat"
        label={
          <>
            <Shield size={18} aria-hidden="true" />
            <span>
              Postures<span className="sr-only"> de combat</span>
            </span>
          </>
        }
      >
        <Popover.Description>
          Choisissez votre posture juste avant le jet d’Initiative. Aux rounds suivants, vous pouvez
          en changer au début de votre tour, avant toute action.
        </Popover.Description>
        <dl className={listStyle} aria-label="Les cinq postures">
          <div>
            <dt>
              <strong>Attaque</strong> · Eau · <em>Attack</em>
            </dt>
            <dd>Vous pouvez agir sans restriction particulière.</dd>
          </div>
          <div>
            <dt>
              <strong>Assaut</strong> · Feu · <em>Full Attack</em>
            </dt>
            <dd>
              <strong>+2g1 aux jets d’attaque</strong> et <strong>−10 au ND d’armure</strong>.
              Seules les attaques de mêlée sont permises en action simple ou complexe. Déplacez-vous
              uniquement vers l’ennemi, avec 5 pieds de plus sur un déplacement par round, sans
              dépasser la limite du round. En selle, Équitation 3 est nécessaire.
            </dd>
          </div>
          <div>
            <dt>
              <strong>Défense</strong> · Air · <em>Defense</em>
            </dt>
            <dd>
              Ajoutez <strong>Air + rang de Défense</strong> à votre ND d’armure. Vous pouvez agir
              librement, sauf pour attaquer. Au rang 5 de Défense, ajoutez encore 3 au ND dans les
              deux postures défensives.
            </dd>
          </div>
          <div>
            <dt>
              <strong>Esquive</strong> · Terre · <em>Full Defense</em>
            </dt>
            <dd>
              Dès le choix de cette posture, faites un jet de <strong>Défense / Réflexes</strong>.
              Ajoutez la moitié du résultat, arrondie au supérieur, à votre ND d’armure jusqu’à
              votre prochain tour. Ce jet utilise votre action complexe. Seules les actions
              gratuites restent possibles. Dès le rang 3 de Défense, vous pouvez garder le jet
              précédent si vous maintenez la posture. Le rang 7 autorise une action simple hors
              attaque (p. 139).
            </dd>
          </div>
          <div>
            <dt>
              <strong>Centre</strong> · Vide · <em>Center</em>
            </dt>
            <dd>
              Renoncez à toute action, même gratuite. Au round suivant uniquement, gagnez
              <strong> +10 en Initiative</strong> et ajoutez{" "}
              <strong>+1g1 et votre rang de Vide</strong> à un seul jet effectué pendant votre tour.
            </dd>
          </div>
        </dl>

        <p className="mt-3 border-t pt-2 text-xs">Livre de base, 4e édition, p. 81 et 84.</p>
      </SheetPopover>
      <SheetPopover
        triggerClassName={styles.combatReference}
        title="Manœuvres de combat"
        label={
          <>
            <Swords size={18} aria-hidden="true" />
            <span>
              Manœuvres<span className="sr-only"> de combat</span>
            </span>
          </>
        }
      >
        <Popover.Description>
          Avant le jet, annoncez autant d’Augmentations que votre rang de Vide le permet. Chacune
          ajoute 5 au ND. Les Augmentations gratuites ne modifient pas le ND et ne comptent pas dans
          cette limite.
        </Popover.Description>
        <dl className={listStyle} aria-label="Les sept manœuvres">
          {maneuvers.map(([name, cost, effect]) => (
            <div key={name}>
              <dt className="flex flex-wrap items-baseline justify-between gap-x-2">
                <strong>{name}</strong>
                <span className="text-xs">{cost}</span>
              </dt>
              <dd>{effect}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 border-t pt-2 text-xs">Livre de base, 4e édition, p. 79 et 85–87.</p>
      </SheetPopover>
      <SheetPopover
        triggerClassName={styles.combatReference}
        title="Actions de combat"
        label={
          <>
            <ListChecks size={18} aria-hidden="true" />
            <span>
              Actions<span className="sr-only"> de combat</span>
            </span>
          </>
        }
      >
        <Popover.Description>
          À votre tour, choisissez <strong>1 action complexe ou 2 actions simples</strong>. Vous
          pouvez y ajouter des actions gratuites. Votre posture peut limiter ces choix.
        </Popover.Description>
        <dl className={listStyle}>
          <div>
            <dt>
              <strong>Actions gratuites</strong>
            </dt>
            <dd>
              Sauf exception, chaque action gratuite différente est possible une fois par round.
              Vous pouvez dégainer une petite arme, dire jusqu’à cinq mots, sortir un parchemin de
              sort ou lâcher un objet.
            </dd>
          </div>
          <div>
            <dt>
              <strong>Actions simples</strong>
            </dt>
            <dd>
              Activer un kata, dégainer une arme moyenne ou grande, protéger un allié (Garde),
              ramasser un objet, ranger un parchemin, dire plus de cinq mots, descendre de cheval ou
              se relever.
            </dd>
          </div>
          <div>
            <dt>
              <strong>Actions complexes</strong>
            </dt>
            <dd>
              Attaquer en mêlée ou à distance, utiliser une compétence autre qu’une compétence
              d’arme, mettre la corde à un arc ou monter à cheval. Lancer un sort demande
              normalement une action complexe par niveau de maîtrise.
            </dd>
          </div>
          <div>
            <dt>
              <strong>Déplacements</strong>
            </dt>
            <dd>
              <ul className="list-disc pl-5">
                <li>Action gratuite · Eau × 5 pieds</li>
                <li>Action simple · Eau × 10 pieds</li>
                <li>Maximum par round · Eau × 20 pieds, sauf capacité spéciale</li>
              </ul>
              <p>
                Avec <strong>Eau 3</strong>, vous pouvez avancer de 15 pieds par une action gratuite
                puis attaquer par une action complexe.
              </p>
              <p>
                Pour calculer les distances, réduisez votre rang d’Eau de 1 en terrain modérément
                difficile ou de 2 en terrain difficile, avec un minimum de 1.
              </p>
            </dd>
          </div>
        </dl>
        <p className="mt-3 border-t pt-2 text-xs">
          Livre de base, 4e édition, p. 85 (tableau 2.2) et 163.
        </p>
      </SheetPopover>
    </div>
  );
}
