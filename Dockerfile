FROM node:24-bookworm-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*

FROM base AS build
WORKDIR /app
RUN npm install --global pnpm@10.29.3
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm db:generate

ARG NEXT_PUBLIC_APP_NAME="L5R"
# La compilation importe les modules d'authentification sans contacter PostgreSQL.
RUN DATABASE_URL=postgresql://build:build@127.0.0.1:5432/build \
    BETTER_AUTH_URL=http://localhost:3000 \
    BETTER_AUTH_SECRET=build-only-placeholder-2k7Jc5t6Xq3M8p4Z \
    RESEND_API_KEY=re_build_placeholder \
    EMAIL_FROM=build@example.invalid \
    pnpm build

FROM base AS runtime
WORKDIR /app
ENV NODE_ENV=production PORT=3000

COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build /app/public ./public

COPY docker-entrypoint.sh ./

USER node
EXPOSE 3000
CMD ["sh", "/app/docker-entrypoint.sh"]
