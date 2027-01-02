# Déployer sur Dokploy

Sélectionner la branche contenant les changements à déployer. Utiliser le type de
construction `Dockerfile`, le fichier `Dockerfile` à la racine et le contexte `.`.
Associer le domaine HTTPS au port interne `3000`. Laisser la commande de
démarrage par défaut. La route `/` permet de vérifier que le serveur répond.

## Variables

Définir ces variables dans l’environnement d’exécution de l’application.

| Variable             | Valeur                                                   |
| -------------------- | -------------------------------------------------------- |
| `DATABASE_URL`       | URL PostgreSQL existante, accessible depuis le conteneur |
| `BETTER_AUTH_URL`    | Origine publique HTTPS de l’application                  |
| `BETTER_AUTH_SECRET` | Secret stable de l’application                           |
| `RESEND_API_KEY`     | Clé API Resend                                           |
| `EMAIL_FROM`         | Adresse d’expédition vérifiée dans Resend                |

Seul `NEXT_PUBLIC_APP_NAME` est un argument de construction facultatif
(`L5R` par défaut). Sa modification nécessite une reconstruction.
Ne pas transmettre les secrets en arguments de construction. Le build télécharge
les dépendances et les polices Google. Il fonctionne sans accès à PostgreSQL.

## Base partagée

L’environnement de développement utilise la base de production. La construction
et le démarrage du conteneur ne lancent ni migration ni seed.
Avant de publier une version qui change le schéma, vérifier depuis le dépôt
configuré pour la base cible avec `pnpm exec prisma migrate status`.
Si des migrations sont en attente, examiner leur SQL et prévoir une sauvegarde
avant d’appliquer les migrations validées avec `pnpm db:deploy`.
L’image d’exécution ne contient pas la CLI Prisma.

## Construction locale

Depuis la racine, `bash prepare-dokploy.sh` construit l’image
`l5r-project:local`. Le script ne réécrit aucun fichier de configuration.
