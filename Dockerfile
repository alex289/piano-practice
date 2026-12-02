FROM node:26-trixie-slim AS build
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# Bootstrap the version pinned in package.json.
RUN npm install --global "pnpm@$(node -p 'require("./package.json").packageManager.split("@")[1]')"
# The locked dependencies ship binaries for this platform.
RUN pnpm install --frozen-lockfile --ignore-scripts \
  && node -e "new (require('better-sqlite3'))(':memory:').close()"
COPY . .
# CI runs the checks and tests natively; skipping them here keeps emulated arm64 builds fast.
RUN pnpm build

FROM node:26-trixie-slim
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 DATABASE_PATH=/app/data/practice.sqlite
COPY --from=build --chown=node:node /app/.output ./.output
COPY --from=build --chown=node:node /app/drizzle ./drizzle
RUN install -d -o node -g node /app/data
USER node
EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]
