#!/usr/bin/env bash
set -euo pipefail

if [[ ! -f package.json || ! -f pnpm-lock.yaml || ! -f prisma/schema.prisma ]]; then
  printf '%s\n' 'Exécutez ce script depuis la racine du projet L5R.' >&2
  exit 1
fi

for path in next.config.ts Dockerfile .dockerignore; do
  if [[ -L "$path" || ( -e "$path" && ! -f "$path" ) ]]; then
    printf 'Impossible d’écrire dans %s. Un fichier ordinaire est attendu.\n' "$path" >&2
    exit 1
  fi
done

cat > next.config.ts <<'NEXT_CONFIG'
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
NEXT_CONFIG

cat > Dockerfile <<'DOCKERFILE'
FROM node:24-bookworm AS build
WORKDIR /app

RUN npm install --global pnpm@10.29.3
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm db:generate

# Next.js charge la route d’authentification pendant le build.
# Ces valeurs factices sont limitées à la commande de compilation.
RUN DATABASE_URL=postgresql://build:build@127.0.0.1:5432/build \
    BETTER_AUTH_URL=http://localhost:3000 \
    BETTER_AUTH_SECRET=build-only-placeholder-2k7Jc5t6Xq3M8p4Z \
    RESEND_API_KEY=re_build_placeholder \
    EMAIL_FROM=build@example.invalid \
    pnpm build

FROM node:24-bookworm-slim AS runtime
WORKDIR /app

ENV NODE_ENV=production \
    HOSTNAME=0.0.0.0 \
    PORT=3000

COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public

USER node
EXPOSE 3000
CMD ["node", "server.js"]
DOCKERFILE

cat > .dockerignore <<'DOCKERIGNORE'
.git
.env*
node_modules
.next
out
build
coverage
src/generated/prisma
*.tsbuildinfo
DOCKERIGNORE

printf '%s\n' 'Fichiers écrits à la racine du projet : next.config.ts, Dockerfile et .dockerignore.'
